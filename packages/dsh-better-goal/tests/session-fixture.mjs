/**
 * Real-session fixtures for the goal tests.
 *
 * DSH 0.3.0 split the session store from `@deepseek-ai/dsh-session`: the
 * concrete `Session`/`SessionStore` classes live in `dsh-session-store`, and
 * every Session is constructed over data bound to a `sessionData` service.
 * These helpers mount the smallest in-memory provider and create a stored
 * session the way the host's store does (prepare → enter → announce).
 */

import { ArraySessionData, SessionDataService } from '@deepseek-ai/dsh-session-data'
import { buildSessionHeader, checkSessionLog } from '@deepseek-ai/dsh-session'

/** In-memory `sessionData` provider: no stored Session exists to open. */
class MemorySessionDataService extends SessionDataService {
  createData(header, options) {
    return Promise.resolve().then(() => {
      const log = checkSessionLog(header.id, header, options.seed, options.inheritedEventCount, 'snapshot')
      return new ArraySessionData(log, this)
    })
  }

  /** Wrap one already-decoded log, optionally seeding registered states. */
  replayDecodedLog(log, options) {
    this.assertLive(log.header.id)
    const data = new ArraySessionData(
      checkSessionLog(log.header.id, log.header, log.events, log.inheritedEventCount, 'snapshot'),
      this,
    )
    if (options?.checkpoint !== undefined) this.states.restoreFromCheckpoint(data, options.checkpoint)
    return data
  }

  open(id) {
    return Promise.resolve().then(() => {
      throw new Error(`no stored session ${id}`)
    })
  }
}

/** Encode every versioned registered state as a stored checkpoint row. */
export function checkpointRowsOf(ctx, subject) {
  const view = 'readonlyView' in subject ? subject.readonlyView() : subject
  const snapshot = view.getStates()
  const rows = {}
  for (const [key, meta] of Object.entries(snapshot.meta)) {
    if (meta.stateVersion === undefined) continue
    rows[key] = { ver: meta.stateVersion, seq: meta.seq, val: structuredClone(snapshot.states[key]) }
  }
  return rows
}

/** Replay a decoded log from checkpoint rows and read the projections. */
export function restoreCheckpoint(ctx, rows, log) {
  const data = ctx.get('sessionData').replayDecodedLog(log, { checkpoint: rows })
  return { snapshot: ctx.sessionProjections.getProjections(data), checkpoint: checkpointRowsOf(ctx, data) }
}

/** Mount the in-memory provider once, before the projection registry loads. */
export function mountMemorySessionData(ctx) {
  if (ctx.get('sessionData') === undefined) new MemorySessionDataService(ctx)
}

/**
 * Create, enter and announce one store-owned Session synchronously.
 * @param ctx - context with the memory provider and SessionStore mounted.
 * @param id - Session identity.
 * @param options - optional seed events plus header metadata.
 * @returns the live Session.
 */
export function createStoredSession(ctx, id, options = {}) {
  mountMemorySessionData(ctx)
  const { seed, meta = {} } = options
  const header = buildSessionHeader(id, seed === undefined ? meta : { ...meta, isSeeded: true })
  const inherited = seed === undefined ? undefined : seed.length
  const log = checkSessionLog(id, header, seed, inherited, 'snapshot')
  const data = new ArraySessionData(log, ctx.sessionData)
  const session = ctx.sessions.prepare(data, { mode: 'create' })
  ctx.sessions.enter(session)
  ctx.sessions.announce(session)
  return session
}
