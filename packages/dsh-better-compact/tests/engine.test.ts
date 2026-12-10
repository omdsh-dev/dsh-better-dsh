import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { rm, readFile } from 'node:fs/promises'
import { Context } from '@deepseek-ai/cordis'
import { agentEvents } from '@deepseek-ai/dsh-agent'
import { BasicCompactionEngine } from '@deepseek-ai/dsh-compaction-basic'
import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { GOAL_SECTIONS, HANDOFF_SECTIONS, HANDOFF_TITLE } from '../src/prompts.ts'
import { SUMMARY_IMAGE_CAPTION } from '../src/shared/contract.ts'
import { prepareCorruptTestHome, prepareEmptyTestHome, prepareTestFontHome } from './helpers/test-font.ts'
import { readConfig } from '../src/config.ts'
import { continuationOutcome, lastBudgetFallback, resetLiveRegistry } from '../src/live.ts'
import { projectLastCompaction } from '../src/inspect.ts'
import Engine from '../src/engine.ts'

/** Replayed-prefix type the engine's public `summarize` hook accepts. */
type SummarizeInput = Parameters<typeof Engine.prototype.summarize>[0]
/** Agent type the engine's public `summarize` hook accepts. */
type SummarizeAgent = Parameters<typeof Engine.prototype.summarize>[1]

/**
 * The engine's own helpers, driven as unbound functions: these suites assert
 * their behaviour with hand-built values instead of a host composition.
 */
interface EngineHooks {
  _estimateRequest(input: unknown, instruction: string): number
  _chooseInstruction(input: unknown, state: unknown, info: unknown, maxTokens: number, sessionId: string): string
  _resolveEffort(info: unknown): string | undefined
  _resolveRoute(agent: unknown): { target: { provider: string; model: string }; policy: unknown }
  _supersededByPreset(agent: unknown): boolean
  _maybeContinue(agent: unknown, result: unknown, signal?: unknown): Promise<void>
}

const hooks = Engine.prototype as unknown as EngineHooks

/** The parts of one captured `ctx.llm.stream()` call these suites read back. */
interface CapturedRequest {
  provider?: string
  model?: string
  purpose?: string
  maxTokens?: number
  reasoningEffort?: string
  tools?: unknown
  toolHistory?: unknown
  messages: { role: string; content: { type: string; text?: string }[] }[]
}

/** Final instruction text of one captured request. */
function lastInstruction(call: CapturedRequest): string {
  return call.messages.at(-1)?.content[0]?.text ?? ''
}

/** Plain text of one summary block; these suites assert text-only summaries. */
function summaryText(blocks: readonly { readonly type: string }[], index = 0): string {
  return (blocks[index] as unknown as { readonly text: string }).text
}

/** Session events these cases hand-build; the projection reads only the set fields. */
const asEvents = (value: object[]): SessionEvent[] => value as unknown as SessionEvent[]

/** Hand-built agent fake: the engine is given the fields each case exercises. */
interface FakeAgent {
  id: string
  status: string
  options: { provider?: string; model?: string }
  inbox: { nextTurn: unknown[]; nextStep: unknown[] }
  session: Record<string, unknown>
  /** Agent-owned model selection: the destination model for the next step. */
  model?: { current(): { provider: string; model: string } | undefined }
  followup?: (message: { source: { kind: string }; content: { text?: string }[] }) => void

}

// The renderer draws with the fixed face, so the engine's requireFontPath()
// resolves a staged copy in a throwaway home instead of the machine's fonts.
const testFontHome = await prepareTestFontHome()
after(async () => {
  await testFontHome.dispose()
})

/** One agent as the engine's hooks see it. */
const asAgent = (value: FakeAgent): SummarizeAgent => value as unknown as SummarizeAgent
/** One replayed prefix as the engine's hooks see it. */
const asInput = (value: object): SummarizeInput => value as SummarizeInput

const text = (value: string): { type: 'text'; text: string }[] => [{ type: 'text', text: value }]

function goalBody(): string {
  return ['# Checkpoint', ...GOAL_SECTIONS.map((heading) => `${heading}\n- fact`)].join('\n')
}

function handoffBody(): string {
  return [HANDOFF_TITLE, ...HANDOFF_SECTIONS.map((heading) => `${heading}\n- fact`)].join('\n')
}

function normalized(partial: Record<string, unknown> = {}): ReturnType<typeof readConfig> {
  return readConfig({
    mode: 'goal',
    headroomTokens: 100,
    thresholdRatio: 0.5,
    retainRatio: 0.1,
    maxTokens: 50,
    ...partial,
  })
}

function streamOf(
  payload: string | object,
  finish: object = { kind: 'stop' },
): () => AsyncGenerator<object> {
  return () => {
    const iterator = (async function* () {
      yield { type: 'block-start', index: 0, blockType: 'text' }
      if (typeof payload === 'string') {
        yield { type: 'block-end', index: 0, block: { type: 'text', text: payload } }
      } else {
        yield payload
      }
      yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 7 } }
      yield { type: 'finish', reason: finish }
    })()
    return iterator
  }
}

/** Optional host services one case supplies; absent ones stay empty objects. */
interface EngineServices {
  llm?: object
  tokenMeter?: object
  sessions?: object
  extra?: Record<string, object>
}

async function makeEngine(
  config: ReturnType<typeof readConfig>,
  services: EngineServices = {},
): Promise<{ ctx: Context; engine: Engine; dispose: () => Promise<void> }> {
  const ctx = new Context()
  ctx.provide('betterCompactConfig', { snapshot: () => config, current: () => config })
  ctx.provide('llm', services.llm ?? {})
  ctx.provide('tokenMeter', services.tokenMeter ?? {})
  ctx.provide('sessions', services.sessions ?? {})
  // The native base registers its answered-route projection in the constructor
  // and reads it from `summarize()`; a case may add its own snapshot on top.
  ctx.provide('sessionProjections', {
    register: () => Promise.resolve({ stateOf: () => undefined }),
    snapshot: () => ({ values: {} }),
    ...(services.extra?.sessionProjections ?? {}),
  })
  for (const [name, value] of Object.entries(services.extra ?? {})) {
    if (name !== 'sessionProjections') ctx.provide(name, value)
  }
  const engine = new Engine(ctx)
  return { ctx, engine, dispose: () => ctx.fiber.dispose() }
}

function fakeAgent(id = 'session-1'): FakeAgent {
  return {
    id,
    status: 'idle',
    options: { provider: 'p', model: 'm' },
    inbox: { nextTurn: [], nextStep: [] },
    session: {
      id,
      requestHeader: () => ({ config: { provider: 'p', model: 'm', maxTokens: 10 }, tools: [] }),
      toolHistory: () => ({ tools: [], updates: [] }),
    },
  }
}

test('the engine reads only the frozen snapshot and keeps the native base config', async () => {
  resetLiveRegistry()
  const config = normalized({ mode: 'native' })
  const { engine, dispose } = await makeEngine(config)
  try {
    assert.equal(engine.activeMode, 'native')
    assert.equal(engine.snapshot, config)
    assert.equal(engine.config.thresholdRatio, 0.5)
    assert.equal(engine.config.retainRatio, 0.1)
    assert.deepEqual(Engine.Config({}), {})
    assert.deepEqual(Engine.inject, ['llm', 'tokenMeter', 'sessions', 'sessionProjections', 'betterCompactConfig'])
  } finally {
    await dispose()
  }
})

test('automatic model switching belongs only to the selected preset engine', async () => {
  const agent = fakeAgent()
  const { ctx, dispose } = await makeEngine(normalized(), {
    extra: { agentPresets: { serviceFor: () => ({}) } },
  })
  const proposed = { provider: 'p', model: 'smaller', maxTokens: 20 }
  try {
    const result = await agentEvents(ctx, asAgent(agent)).waterfall(
      'agent/request',
      { turn: 1, step: 1, signal: new AbortController().signal },
      async () => proposed,
    )
    assert.equal(result, proposed)
  } finally {
    await dispose()
  }
})

test('a missing host companion row fails the engine row with an actionable error', async () => {
  const ctx = new Context()
  ctx.provide('llm', {})
  ctx.provide('tokenMeter', {})
  ctx.provide('sessions', {})
  try {
    assert.throws(() => new Engine(ctx), /host companion row "dsh-better-compact" is not mounted/)
  } finally {
    await ctx.fiber.dispose()
  }
})

test('native mode delegates to the inherited native summarizer', async () => {
  resetLiveRegistry()
  const calls: CapturedRequest[] = []
  const llm = { stream: (options: CapturedRequest) => { calls.push(options); return streamOf('native summary')() } }
  const prototype = BasicCompactionEngine.prototype as unknown as {
    summarize: (this: unknown, ...args: unknown[]) => Promise<unknown>
  }
  const original = prototype.summarize
  let inherited = 0
  prototype.summarize = async function (this: unknown, ...args: unknown[]): Promise<unknown> {
    inherited += 1
    return original.apply(this, args)
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'native' }), { llm })
  try {
    const agent = fakeAgent()
    const result = await engine.summarize(asInput({ messages: [{ role: 'system', content: text('sys') }] }), asAgent(agent))
    assert.equal(inherited, 1, 'native mode must call the inherited summarize implementation')
    assert.equal(calls.length, 1)
    assert.equal(result.llmStreamCall, true)
    assert.equal(summaryText(result.summary), 'native summary')
    assert.equal(result.provider, 'p')
    assert.equal(result.model, 'm')
    assert.equal(calls[0]!.purpose, 'compaction')
    assert.equal(calls[0]!.maxTokens, 50)
    assert.equal('reasoningEffort' in (calls[0] ?? {}), false)
  } finally {
    prototype.summarize = original
    await dispose()
  }
})

test('native attempts mark live summary activity so inspect can report running', async () => {
  resetLiveRegistry()
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const llm = {
    stream: () =>
      (async function* () {
        await gate
        yield { type: 'block-start', index: 0, blockType: 'text' }
        yield { type: 'block-end', index: 0, block: { type: 'text', text: 'native summary' } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'native' }), { llm })
  try {
    const agent = fakeAgent()
    const start = {
      type: 'compaction/start',
      seq: 0,
      time: 1,
      data: { compactionId: 'native-open', turn: 1 },
    }
    agent.session = {
      id: agent.id,
      seq: 1,
      eventAt: () => start,
      requestHeader: () => ({ config: { provider: 'p', model: 'm', maxTokens: 10 }, tools: [] }),
      toolHistory: () => ({ tools: [], updates: [] }),
    }
    const pending = engine.summarize(asInput({ messages: [{ role: 'system', content: text('sys') }] }), asAgent(agent))
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(engine.activeSummaryFor(agent.id), 'native')
    assert.equal(projectLastCompaction(asEvents([start]), agent.id)?.status, 'running')
    release()
    await pending
    assert.equal(engine.activeSummaryFor(agent.id), null)
    assert.equal(projectLastCompaction(asEvents([start]), agent.id)?.status, 'failed')
  } finally {
    await dispose()
  }
})

test('goal mode injects live authoritative state and passes effort/cache controls', async () => {
  resetLiveRegistry()
  const calls: CapturedRequest[] = []
  const llm = {
    resolveModelInfo: async () => ({
      provider: 'p',
      id: 'm',
      name: 'm',
      context: { contextWindow: 2000 },
      defaultMaxTokens: 10,
      reasoning: { efforts: [{ id: 'high', name: 'High' }] },
    }),
    stream: (options: CapturedRequest) => {
      calls.push(options)
      return streamOf(goalBody())()
    },
  }
  const goal = {
    id: 'g1',
    revision: 1,
    objective: 'Ship S2',
    phase: 'active',
    roundsStarted: 2,
    maxGoalRounds: 8,
  }
  const { engine, dispose } = await makeEngine(
    normalized({ mode: 'goal', reasoningEffort: 'high' }),
    {
      llm,
      extra: {
        goals: { get: () => goal },
        sessionProjections: {
          snapshot: () => ({ values: { todos: [{ content: 'Run smoke', status: 'in_progress' }] } }),
        },
        jobs: { list: () => [] },
        agents: { list: () => [] },
      },
    },
  )
  try {
    const agent = fakeAgent()
    const result = await engine.summarize(asInput({ messages: [{ role: 'system', content: text('sys') }] }), asAgent(agent))
    assert.equal(calls.length, 1)
    assert.equal(calls[0]!.reasoningEffort, 'high')
    assert.ok(lastInstruction(calls[0]!).includes('Ship S2'))
    assert.ok(lastInstruction(calls[0]!).includes('[in_progress] Run smoke'))
    assert.equal(calls[0]!.tools, undefined)
    assert.deepEqual(calls[0]!.toolHistory, { tools: [], updates: [] })
    assert.equal(summaryText(result.summary), goalBody())
    assert.equal(result.usage!.cacheReadTokens, 7)
  } finally {
    await dispose()
  }
})

test('cachePriority=false builds a leaner request without tool declarations', async () => {
  resetLiveRegistry()
  const calls: CapturedRequest[] = []
  const llm = {
    resolveModelInfo: async () => ({ provider: 'p', id: 'm', name: 'm', context: { contextWindow: 2000 } }),
    stream: (options: CapturedRequest) => {
      calls.push(options)
      return streamOf(goalBody())()
    },
  }
  const { engine, dispose } = await makeEngine(
    normalized({ mode: 'goal', cachePriority: false }),
    { llm, extra: { agents: { list: () => [] } } },
  )
  try {
    const agent = fakeAgent()
    await engine.summarize(
      asInput({
        messages: [{ role: 'system', content: text('sys') }],
        tools: [{ name: 'x', description: 'x', parameters: {} }],
      }),
      asAgent(agent),
    )
    assert.equal(calls[0]!.tools, undefined)
    assert.equal(calls[0]!.toolHistory, undefined)
  } finally {
    await dispose()
  }
})

test('unsupported effort rejects before the provider call (never substituted)', async () => {
  resetLiveRegistry()
  let streamed = 0
  const llm = {
    resolveModelInfo: async () => ({ provider: 'p', id: 'm', name: 'm', context: { contextWindow: 2000 } }),
    stream: () => {
      streamed += 1
      return streamOf(goalBody())()
    },
  }
  const { engine, dispose } = await makeEngine(
    normalized({ mode: 'goal', reasoningEffort: 'max' }),
    { llm, extra: { agents: { list: () => [] } } },
  )
  try {
    await assert.rejects(
      () => engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      (error: unknown) => (error as { code?: string }).code === 'UNSUPPORTED_REASONING_EFFORT',
    )
    assert.equal(streamed, 0)
  } finally {
    await dispose()
  }
})

test('truncated and malformed enhanced output is rejected, not installed', async () => {
  resetLiveRegistry()
  const llmFor = (body: string, finish?: object) => ({
    resolveModelInfo: async () => ({ provider: 'p', id: 'm', name: 'm', context: { contextWindow: 2000 } }),
    stream: () => (finish === undefined ? streamOf(body)() : streamOf(body, finish)()),
  })
  const first = await makeEngine(normalized({ mode: 'goal' }), {
    llm: llmFor(goalBody(), { kind: 'max-tokens' }),
    extra: { agents: { list: () => [] } },
  })
  try {
    await assert.rejects(
      () => first.engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      /truncated/,
    )
  } finally {
    await first.dispose()
  }
  const second = await makeEngine(normalized({ mode: 'goal' }), {
    llm: llmFor('a degenerate summary with no sections'),
    extra: { agents: { list: () => [] } },
  })
  try {
    await assert.rejects(
      () => second.engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      (error: unknown) => (error as { code?: string }).code === 'BETTER_COMPACT_STRUCTURE',
    )
  } finally {
    await second.dispose()
  }
})

test('handoff mode writes the exact document to an owner-only temp file and embeds it', async () => {
  resetLiveRegistry()
  const directories: string[] = []
  const secret = 'sk-abcdefghijklmnopqrstuvwx123456'
  const llm = {
    resolveModelInfo: async () => ({ provider: 'p', id: 'm', name: 'm', context: { contextWindow: 4000 } }),
    stream: () => streamOf(`${handoffBody()}\n- leaked key: ${secret}`)(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'handoff' }), {
    llm,
    extra: { agents: { list: () => [] } },
  })
  try {
    const agent = fakeAgent()
    const result = await engine.summarize(asInput({ messages: [] }), asAgent(agent))
    const document = summaryText(result.summary)
    assert.equal(document.startsWith(HANDOFF_TITLE), true)
    assert.equal(document.includes(secret), false, 'summary must not leak the secret')
    assert.equal(JSON.stringify(result.rawOutput).includes(secret), false, 'rawOutput must not leak the secret')
    const path = /Handoff file: (.+)/.exec(document)?.[1]?.trim()
    assert.ok(path, 'document must name the actual file')
    directories.push(path.replace(/\/[^/]+$/, ''))
    assert.equal(await readFile(path, 'utf8'), document)
    assert.equal((await readFile(path, 'utf8')).includes(secret), false)
  } finally {
    for (const directory of directories) await rm(directory, { recursive: true, force: true })
    await dispose()
  }
})

/** The engine instance shape the budget helpers need as their `this`. */
interface BudgetEngineLike {
  mode: string
  snapshot: { cachePriority: boolean }
  _estimateRequest: EngineHooks['_estimateRequest']
  ctx: { logger: { warn: () => void } }
}

function budgetEngineLike(): BudgetEngineLike {
  return {
    mode: 'goal',
    snapshot: { cachePriority: false },
    _estimateRequest: hooks._estimateRequest,
    ctx: { logger: { warn: () => undefined } },
  }
}

test('_chooseInstruction drops todos first, discloses it, and keeps pending work', () => {
  resetLiveRegistry()
  const engineLike = budgetEngineLike()
  const input = { messages: [{ role: 'system', content: text('x'.repeat(400)) }] }
  const state = {
    goal: { objective: 'goal', phase: 'active', roundsStarted: 1, maxGoalRounds: 2 },
    todos: Array.from({ length: 40 }, (_, index) => ({ content: 't'.repeat(200), status: 'pending' })),
    questions: [{ callId: 'q-1', state: 'continued', questions: [{ id: 'q', question: 'Which provider?' }] }],
    jobs: [{ id: 'job-1', kind: 'bash', label: 'still running', status: 'running' }],
    children: [{ id: 'child-1', depth: 1 }],
  }
  const info = { provider: 'p', id: 'm', name: 'm', context: { contextWindow: 1100 } }
  const chosen = hooks._chooseInstruction.call(
    engineLike,
    input,
    state,
    info,
    100,
    'budget-fallback-session',
  )
  assert.match(chosen, /## Current Goal and Unresolved Requests/)
  assert.equal(chosen.includes('Todos (authoritative'), false)
  assert.match(
    chosen,
    /Budget note: only the goal, pending questions, running jobs, running child agents were included; todos were omitted to fit/,
  )
  assert.match(chosen, /Which provider\?/)
  assert.match(chosen, /job-1/)
  assert.match(chosen, /child-1/)
  assert.deepEqual(lastBudgetFallback('budget-fallback-session')?.omitted, ['todos'])

  // When pending facts also do not fit, the instruction says everything that
  // was dropped instead of silently losing them.
  const bigState = {
    ...state,
    questions: [{
      callId: 'q-2',
      state: 'continued',
      questions: [{ id: 'q', question: 'q'.repeat(4000) }],
    }],
  }
  const goalOnly = hooks._chooseInstruction.call(
    engineLike,
    input,
    bigState,
    { ...info, context: { contextWindow: 1000 } },
    100,
    'budget-fallback-session',
  )
  assert.match(goalOnly, /only the goal was included; todos, pending questions, running jobs, running child agents were omitted/)
  assert.deepEqual(lastBudgetFallback('budget-fallback-session')?.omitted, [
    'todos',
    'pending questions',
    'running jobs',
    'running child agents',
  ])

  assert.throws(
    () =>
      hooks._chooseInstruction.call(
        engineLike,
        input,
        state,
        { ...info, context: { contextWindow: 200 } },
        100,
        'budget-fallback-session',
      ),
    (error: unknown) => (error as { code?: string }).code === 'BETTER_COMPACT_BUDGET',
  )
})

/** The snapshot fields `_resolveEffort` and `_resolveRoute` read. */
interface SnapshotLike {
  summarizationProvider: string
  summarizationModel: string
  reasoningEffort: string
  maxTokens: number
  modelPolicies: unknown[]
  thresholdRatio: number
  headroomTokens: number
  retainRatio: number
  retainTokens: number | null
  compactionRetries: number
  maxOverflowRetries: number
}

function snapshotLike(): SnapshotLike {
  return {
    summarizationProvider: '',
    summarizationModel: '',
    reasoningEffort: '',
    maxTokens: 10,
    modelPolicies: [],
    thresholdRatio: 0.8,
    headroomTokens: 100,
    retainRatio: 0.1,
    retainTokens: null,
    compactionRetries: 1,
    maxOverflowRetries: 1,
  }
}

test('_resolveEffort and _resolveRoute validate the exact route', () => {
  const engineLike: { snapshot: SnapshotLike } = { snapshot: snapshotLike() }
  assert.equal(hooks._resolveEffort.call(engineLike, { provider: 'p', id: 'm', reasoning: { efforts: [] } }), undefined)
  engineLike.snapshot.reasoningEffort = 'high'
  assert.equal(
    hooks._resolveEffort.call(engineLike, { provider: 'p', id: 'm', reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } }),
    'high',
  )
  assert.throws(
    () => hooks._resolveEffort.call(engineLike, { provider: 'p', id: 'm' }),
    (error: unknown) => (error as { code?: string }).code === 'UNSUPPORTED_REASONING_EFFORT',
  )

  const agent = fakeAgent()
  assert.deepEqual(hooks._resolveRoute.call(engineLike, agent), {
    target: { provider: 'p', model: 'm' },
    policy: {
      target: { provider: 'p', model: 'm' },
      thresholdRatio: 0.8,
      headroomTokens: 100,
      retainRatio: 0.1,
      summarizationProvider: '',
      summarizationModel: '',
      maxTokens: 10,
      compactionRetries: 1,
      maxOverflowRetries: 1,
    },
  })
  engineLike.snapshot.summarizationProvider = 'sum'
  engineLike.snapshot.summarizationModel = 'sum-model'
  assert.deepEqual(hooks._resolveRoute.call(engineLike, agent).target, {
    provider: 'sum',
    model: 'sum-model',
  })
  const noTarget: { snapshot: SnapshotLike } = { snapshot: snapshotLike() }
  assert.throws(
    () =>
      hooks._resolveRoute.call(noTarget, {
        ...fakeAgent(),
        options: {},
        session: { requestHeader: () => undefined },
      }),
    (error: unknown) => (error as { code?: string }).code === 'BETTER_COMPACT_ROUTE',
  )
})

test('_supersededByPreset keeps the host engine out of a preset-owned realm', () => {
  const agent = fakeAgent()
  const privateEngine = { private: true }
  const host = { ctx: { get: () => ({ serviceFor: () => privateEngine }) } }
  assert.equal(hooks._supersededByPreset.call(host, agent), true)
  const own = { ctx: { get: () => ({ serviceFor: () => own }) } }
  assert.equal(hooks._supersededByPreset.call(own, agent), false)
  const none = { ctx: { get: () => undefined } }
  assert.equal(hooks._supersededByPreset.call(none, agent), false)
})

test('_maybeContinue schedules exactly one ordinary follow-up and respects blockers', async () => {
  resetLiveRegistry()
  const followups: { source: { kind: string }; content: { text: string }[] }[] = []
  const agent = fakeAgent()
  const flushes: unknown[] = []
  const sessions = { flush: async (session: unknown) => { flushes.push(session) } }
  const ctx = {
    sessions,
    get: (name: string) => (name === 'agents' ? { get: () => agent, list: () => [agent] } : undefined),
    logger: { info: () => undefined, warn: () => undefined },
  }
  agent.followup = (message) => followups.push({
    source: message.source,
    content: message.content.map((block) => ({ text: block.text ?? '' })),
  })
  const engineLike = { ctx }
  const result = { compactionId: 'c1', shadowedSeqs: [1, 2] }
  await hooks._maybeContinue.call(engineLike, agent, result, undefined)
  assert.equal(followups.length, 1)
  assert.equal(followups[0]!.source.kind, 'user')
  assert.equal(continuationOutcome(agent.id)?.status, 'scheduled')
  assert.deepEqual(continuationOutcome(agent.id)?.blockers, [])
  assert.match(followups[0]!.content[0]!.text, /Continue the same task in this session/)
  assert.equal(flushes.length, 1)
  // Replay/second attempt with the same id cannot schedule twice.
  await hooks._maybeContinue.call(engineLike, agent, result, undefined)
  assert.equal(followups.length, 1)
  // Cancellation stops the continuation.
  await hooks._maybeContinue.call(engineLike, agent, { compactionId: 'c2', shadowedSeqs: [] }, {
    aborted: true,
  })
  assert.equal(followups.length, 1)
  // A paused goal stops the continuation without touching the goal.
  agent.status = 'idle'
  const pausedCtx = {
    ...ctx,
    get: (name: string) => {
      if (name === 'goals') return { get: () => ({ objective: 'x', phase: 'paused', roundsStarted: 1, maxGoalRounds: 2 }) }
      return ctx.get(name)
    },
    sessions,
  }
  await hooks._maybeContinue.call({ ctx: pausedCtx }, agent, { compactionId: 'c3', shadowedSeqs: [] }, undefined)
  assert.equal(followups.length, 1)
  assert.equal(continuationOutcome(agent.id)?.status, 'skipped')
  assert.match(continuationOutcome(agent.id)?.blockers.join('; ') ?? '', /goal is paused/)
})

/** One durable image reference, as the summary content blocks carry it. */
type ImageAttachmentRef = Extract<ContentBlock, { type: 'image' }>['attachment']

/** One page handed to the fake attachment store. */
interface SavedImage {
  readonly data: Uint8Array
  readonly mediaType: string
  readonly name?: string
}

/** The reference the fake attachment store hands back for one page. */
function fakeImageRef(id: string): ImageAttachmentRef {
  return {
    attachmentId: id,
    mediaType: 'image/png',
    bytes: 8,
    width: 1240,
    height: 230,
    name: 'compaction-summary-' + id + '.png',
  } as unknown as ImageAttachmentRef
}

/** Fake attachment store: records every page it is asked to commit. */
function fakeAttachments(): { saved: SavedImage[][]; service: object } {
  const saved: SavedImage[][] = []
  return {
    saved,
    service: {
      saveImages: async (inputs: readonly SavedImage[]) => {
        saved.push(inputs.map((input) => ({ ...input })))
        return inputs.map((_, index) => fakeImageRef('att-' + String(index + 1)))
      },
    },
  }
}

/** The image blocks of one summary, in order. */
function imageBlocks(blocks: readonly ContentBlock[]): Extract<ContentBlock, { type: 'image' }>[] {
  return blocks.filter((block): block is Extract<ContentBlock, { type: 'image' }> => block.type === 'image')
}

test('summaryImage off keeps the plain text checkpoint and never touches attachments', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const llm = {
    resolveModelInfo: async () => ({
      provider: 'p',
      id: 'm',
      name: 'm',
      context: { contextWindow: 2000 },
      inputModalities: ['text', 'image'],
    }),
    stream: () => streamOf(goalBody())(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: false }), {
    llm,
    extra: { agents: { list: () => [] }, attachments: attachments.service },
  })
  try {
    const result = await engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent()))
    assert.deepEqual(result.summary, [{ type: 'text', text: goalBody() }])
    assert.equal(attachments.saved.length, 0, 'a text checkpoint must not store images')
  } finally {
    await dispose()
  }
})

test('summaryImage with the conversation model text-only fails closed before rendering', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const llm = {
    resolveModelInfo: async () => ({
      provider: 'p',
      id: 'm',
      name: 'm',
      context: { contextWindow: 2000 },
      inputModalities: ['text'],
    }),
    stream: () => streamOf(goalBody())(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
    llm,
    extra: { agents: { list: () => [] }, attachments: attachments.service },
  })
  try {
    await assert.rejects(
      () => engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      (error: unknown) => {
        const failure = error as { code?: string; message?: string }
        assert.equal(failure.code, 'BETTER_COMPACT_IMAGE')
        assert.match(failure.message ?? '', /does not accept image input/)
        return true
      },
    )
    assert.equal(attachments.saved.length, 0, 'a text-only model must not store rendered pages')
  } finally {
    await dispose()
  }
})

test('summaryImage without an attachments service fails closed', async () => {
  resetLiveRegistry()
  const llm = {
    resolveModelInfo: async () => ({
      provider: 'p',
      id: 'm',
      name: 'm',
      context: { contextWindow: 2000 },
      inputModalities: ['text', 'image'],
    }),
    stream: () => streamOf(goalBody())(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
    llm,
    extra: { agents: { list: () => [] } },
  })
  try {
    await assert.rejects(
      () => engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      (error: unknown) => {
        const failure = error as { code?: string; message?: string }
        assert.equal(failure.code, 'BETTER_COMPACT_IMAGE')
        assert.match(failure.message ?? '', /attachments service is unavailable/)
        return true
      },
    )
  } finally {
    await dispose()
  }
})

test('summaryImage replaces the text checkpoint with the caption plus one block per page', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  // An undisclosed modality list stays fail-open: the checkpoint is attempted.
  const llm = {
    resolveModelInfo: async () => ({ provider: 'p', id: 'm', name: 'm', context: { contextWindow: 2000 } }),
    stream: () => streamOf(goalBody())(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
    llm,
    extra: { agents: { list: () => [] }, attachments: attachments.service },
  })
  try {
    const result = await engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent()))
    const saved = attachments.saved[0]
    assert.ok(saved !== undefined, 'the rendered pages must be committed to the attachment store')
    assert.equal(saved.length, result.summary.length - 1)
    assert.equal(saved[0]?.mediaType, 'image/png')
    assert.deepEqual(result.summary[0], { type: 'text', text: SUMMARY_IMAGE_CAPTION })
    const images = imageBlocks(result.summary)
    assert.equal(images.length, saved.length)
    for (const [index, image] of images.entries()) {
      assert.equal(image.attachment.attachmentId, 'att-' + String(index + 1))
    }
    // The provider output stays exactly what the model produced: the image is
    // only the visible checkpoint, never the recorded raw output.
    assert.deepEqual(result.rawOutput, [{ type: 'text', text: goalBody() }])
  } finally {
    await dispose()
  }
})

test('summaryImage repeats exact strings beside the caption before the pages', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const hash = 'faa6c9df652116dde789d351359f3d7e5d2285a2b2a1f04a2d7244df706d5ea9'
  const body = goalBody() + '\n- artifacts: packages/dsh-better-compact/src/summary-image.ts pinned at sha256 ' + hash
  const llm = {
    resolveModelInfo: async () => ({ provider: 'p', id: 'm', name: 'm', context: { contextWindow: 2000 } }),
    stream: () => streamOf(body)(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
    llm,
    extra: { agents: { list: () => [] }, attachments: attachments.service },
  })
  try {
    const result = await engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent()))
    assert.deepEqual(result.summary[0], { type: 'text', text: SUMMARY_IMAGE_CAPTION })
    assert.equal(result.summary[1]?.type, 'text')
    const list = result.summary[1] as Extract<ContentBlock, { type: 'text' }>
    assert.match(list.text, /^Exact strings repeated from the checkpoint/)
    assert.ok(list.text.includes('packages/dsh-better-compact/src/summary-image.ts'))
    assert.ok(list.text.includes(hash))
    const images = imageBlocks(result.summary)
    assert.equal(images.length, attachments.saved[0]?.length)
    assert.equal(result.summary.length, 2 + images.length)
  } finally {
    await dispose()
  }
})

test('summaryImage is not applied to handoff checkpoints', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const llm = {
    resolveModelInfo: async () => ({
      provider: 'p',
      id: 'm',
      name: 'm',
      context: { contextWindow: 4000 },
      inputModalities: ['text', 'image'],
    }),
    stream: () => streamOf(handoffBody())(),
  }
  const { engine, dispose } = await makeEngine(normalized({ mode: 'handoff', summaryImage: true }), {
    llm,
    extra: { agents: { list: () => [] }, attachments: attachments.service },
  })
  const directories: string[] = []
  try {
    const result = await engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent()))
    const document = summaryText(result.summary)
    assert.equal(document.startsWith(HANDOFF_TITLE), true)
    assert.equal(imageBlocks(result.summary).length, 0, 'handoff checkpoints stay verbatim text')
    assert.equal(attachments.saved.length, 0)
    const path = /Handoff file: (.+)/.exec(document)?.[1]?.trim()
    assert.ok(path, 'document must name the actual file')
    directories.push(path.replace(/\/[^/]+$/, ''))
  } finally {
    for (const directory of directories) await rm(directory, { recursive: true, force: true })
    await dispose()
  }
})

/** Image-capable model stub for the fail-closed cases. */
function imageLlm(): object {
  return {
    resolveModelInfo: async () => ({
      provider: 'p',
      id: 'm',
      name: 'm',
      context: { contextWindow: 2000 },
      inputModalities: ['text', 'image'],
    }),
    stream: () => streamOf(goalBody())(),
  }
}

/** A fake agent whose previous request used a different model. */
function agentSwitchingFrom(previousModel: string, next: { provider: string; model: string }): FakeAgent {
  const agent = fakeAgent()
  return {
    ...agent,
    session: {
      ...agent.session,
      requestHeader: () => ({
        config: { provider: 'p', model: previousModel, maxTokens: 10 },
        tools: [],
      }),
    },
    model: { current: () => next },
  }
}

test('summaryImage validates the next step model, not the model being switched away from', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const resolved: string[] = []
  const llm = {
    resolveModelInfo: async (_provider: string, model: string) => {
      resolved.push(model)
      return {
        provider: 'p',
        id: model,
        name: model,
        context: { contextWindow: 2000 },
        inputModalities: model === 'old-vision' ? ['text', 'image'] : ['text'],
      }
    },
    stream: () => streamOf(goalBody())(),
  }
  const switched = agentSwitchingFrom('old-vision', { provider: 'p', model: 'new-text-only' })
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
    llm,
    extra: { agents: { list: () => [] }, attachments: attachments.service },
  })
  try {
    await assert.rejects(
      () => engine.summarize(asInput({ messages: [] }), asAgent(switched)),
      (error: unknown) => {
        const failure = error as { code?: string; message?: string }
        assert.equal(failure.code, 'BETTER_COMPACT_IMAGE')
        assert.match(failure.message ?? '', /new-text-only/)
        return true
      },
    )
    // The summary route still resolves the previous/current route; the
    // capability check must add the destination model, not the old one.
    assert.equal(resolved.at(-1), 'new-text-only', 'the capability check must resolve the destination model')
    assert.equal(attachments.saved.length, 0, 'a text-only destination must not store rendered pages')
  } finally {
    await dispose()
  }
})

test('summaryImage accepts a switch to a vision model even though the last request was text-only', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const resolved: string[] = []
  const llm = {
    resolveModelInfo: async (_provider: string, model: string) => {
      resolved.push(model)
      return {
        provider: 'p',
        id: model,
        name: model,
        context: { contextWindow: 2000 },
        inputModalities: model === 'new-vision' ? ['text', 'image'] : ['text'],
      }
    },
    stream: () => streamOf(goalBody())(),
  }
  const switched = agentSwitchingFrom('old-text', { provider: 'p', model: 'new-vision' })
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
    llm,
    extra: { agents: { list: () => [] }, attachments: attachments.service },
  })
  try {
    const result = await engine.summarize(asInput({ messages: [] }), asAgent(switched))
    assert.equal(resolved.at(-1), 'new-vision', 'the capability check must resolve the destination model')
    assert.equal(attachments.saved.length, 1, 'the destination model can read the rendered pages')
    assert.equal(imageBlocks(result.summary).length, 1)
  } finally {
    await dispose()
  }
})

test('summaryImage fails closed and names the download when the fixed font is not installed', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const empty = await prepareEmptyTestHome()
  let dispose: (() => Promise<void>) | undefined
  try {
    const made = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
      llm: imageLlm(),
      extra: { agents: { list: () => [] }, attachments: attachments.service },
    })
    dispose = made.dispose
    await assert.rejects(
      () => made.engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      (error: unknown) => {
        const failure = error as { code?: string; message?: string }
        assert.equal(failure.code, 'BETTER_COMPACT_IMAGE')
        assert.match(failure.message ?? '', /Download font|font:fetch/)
        return true
      },
    )
    assert.equal(attachments.saved.length, 0)
  } finally {
    await dispose?.()
    await empty.dispose()
  }
})

test('summaryImage fails closed when the cached font is unusable', async () => {
  resetLiveRegistry()
  const attachments = fakeAttachments()
  const corrupt = await prepareCorruptTestHome()
  let dispose: (() => Promise<void>) | undefined
  try {
    const made = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
      llm: imageLlm(),
      extra: { agents: { list: () => [] }, attachments: attachments.service },
    })
    dispose = made.dispose
    await assert.rejects(
      () => made.engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      (error: unknown) => {
        const failure = error as { code?: string; message?: string }
        assert.equal(failure.code, 'BETTER_COMPACT_IMAGE')
        assert.match(failure.message ?? '', /fixed checkpoint font/)
        return true
      },
    )
    assert.equal(attachments.saved.length, 0)
  } finally {
    await dispose?.()
    await corrupt.dispose()
  }
})

test('summaryImage fails closed when the attachment store rejects the pages', async () => {
  resetLiveRegistry()
  const llm = imageLlm()
  const { engine, dispose } = await makeEngine(normalized({ mode: 'goal', summaryImage: true }), {
    llm,
    extra: {
      agents: { list: () => [] },
      attachments: {
        saveImages: async () => {
          throw new Error('attachment store is full')
        },
      },
    },
  })
  try {
    await assert.rejects(
      () => engine.summarize(asInput({ messages: [] }), asAgent(fakeAgent())),
      (error: unknown) => {
        const failure = error as { code?: string; message?: string }
        assert.equal(failure.code, 'BETTER_COMPACT_IMAGE')
        assert.match(failure.message ?? '', /could not store/)
        return true
      },
    )
  } finally {
    await dispose()
  }
})

