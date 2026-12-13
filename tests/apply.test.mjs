/**
 * apply 冒烟测试：以临时 DSH_HOME 调用宿主插件 apply，验证它只装配最小行
 * 设置与旧配置迁移，且不再向 DSH_HOME 写任何 `.agent-presets` 副本
 * （0.1.7 起预设经 bundle patch 交付，sync-on-boot 已删除）。
 *
 * 捆绑技能已移除：apply 不再注册技能 provider；CLI 路由、wait 工具、
 * 能力路由与子代理提示词由独立插件行拥有，Apollo 不向 webServer 注入任何东西。
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, name } from '../lib/index.js'

test('插件导出契约：name / apply', () => {
  assert.equal(name, 'apollo-skills')
  assert.equal(typeof apply, 'function')
})

test('apply：不再注册技能 provider，也不向 DSH_HOME 写 .agent-presets', () => {
  const home = mkdtempSync(join(tmpdir(), 'eng-home-'))
  const providers = []
  const previous = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    apply({ skills: { registerProvider: (provider) => providers.push(provider) }, logger: console })
    apply({ skills: { registerProvider: (provider) => providers.push(provider) }, logger: console })
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previous
  }
  assert.equal(providers.length, 0, '捆绑技能已移除，apply 不应再注册 provider')
  // 旧机制残留检查：预设交付已不走文件同步，home 里不应出现任何副本目录。
  assert.equal(existsSync(join(home, '.agent-presets')), false, 'apply 不应再写 <dshHome>/.agent-presets')
  rmSync(home, { recursive: true, force: true })
})

test('apply：有 inject 时装配 settings / 迁移，不再注入 webServer', () => {
  const injections = []
  const ctx = {
    inject: (names) => { injections.push(names) },
    logger: console,
  }
  apply(ctx, {})
  assert.deepEqual(injections, [['settings'], ['settings']], '设置页策略与旧配置迁移各注入一次')
  assert.equal(injections.some((names) => names.includes('webServer')), false, 'Apollo 不注册能力路由/tap 以外的 web 面')
})
