/**
 * Generate crisp, UI-KIT-aligned Light & Dark SVGs for Better DSH and all 6
 * subpackage repositories.
 *
 * Design rules (aligned with docs/UI-KIT.md and /uiux-design):
 * - Flat surfaces, 1px solid borders, zero decorative gradients/glows/grids
 * - Consistent semantic + 6-color series palette across light and dark modes
 * - 1280px viewBox width so Chinese copy remains sharp and legible on GitHub & npm
 * - Reproducible from this single script (`node scripts/generate-readme-assets.mjs`)
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))

const SANS = "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif"
const MONO = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace"

const THEMES = {
  light: {
    canvas: '#F8FAFC',
    surface: '#FFFFFF',
    subtle: '#F1F5F9',
    sunken: '#EBF0F5',
    border: '#DCE3EC',
    borderStrong: '#C5D0DE',
    ink1: '#0F172A',
    ink2: '#475569',
    ink3: '#64748B',
    codeBg: '#0F172A',
    codeBorder: '#1E293B',
    codeText: '#7DD3FC',
    codeDim: '#94A3B8',
    brand: '#246FA3',
    brandSoft: '#EAF4FB',
    brandBorder: '#B9DAF0',
    goal: '#15805B',
    goalSoft: '#ECFDF5',
    goalBorder: '#A7E8CE',
    subagent: '#6D4AFF',
    subagentSoft: '#F3F0FF',
    subagentBorder: '#D2C6FF',
    compact: '#B86207',
    compactSoft: '#FFFBEB',
    compactBorder: '#F5D594',
    ask: '#246FA3',
    askSoft: '#EAF4FB',
    askBorder: '#B9DAF0',
    ptc: '#0E7490',
    ptcSoft: '#ECFEFF',
    ptcBorder: '#A5E3EE',
    lazy: '#1E6F9F',
    lazySoft: '#EDF6FC',
    lazyBorder: '#B7D9EE',
    danger: '#C81E1E',
    dangerSoft: '#FEF2F2',
    dangerBorder: '#F5BDBD',
    success: '#15803D',
    successSoft: '#F0FDF4',
    successBorder: '#B4E6C5',
  },
  dark: {
    canvas: '#0D1117',
    surface: '#161B22',
    subtle: '#1C2128',
    sunken: '#12171E',
    border: '#2D333B',
    borderStrong: '#444C56',
    ink1: '#F0F6FC',
    ink2: '#9BA7B4',
    ink3: '#7D8998',
    codeBg: '#090D12',
    codeBorder: '#30363D',
    codeText: '#79C0FF',
    codeDim: '#8B949E',
    brand: '#58B4E8',
    brandSoft: '#122636',
    brandBorder: '#244A66',
    goal: '#34D399',
    goalSoft: '#102A22',
    goalBorder: '#1E5242',
    subagent: '#A78BFA',
    subagentSoft: '#201936',
    subagentBorder: '#3E3169',
    compact: '#FBBF24',
    compactSoft: '#2A200E',
    compactBorder: '#574118',
    ask: '#58B4E8',
    askSoft: '#122636',
    askBorder: '#244A66',
    ptc: '#22D3EE',
    ptcSoft: '#0E2830',
    ptcBorder: '#1C4E5C',
    lazy: '#58B4E8',
    lazySoft: '#122636',
    lazyBorder: '#244A66',
    danger: '#F87171',
    dangerSoft: '#2C1518',
    dangerBorder: '#5C262B',
    success: '#4ADE80',
    successSoft: '#10291A',
    successBorder: '#1F5234',
  },
}

const esc = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

function svgDoc(w, h, title, desc, t, body) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc">`,
    `  <title id="title">${esc(title)}</title>`,
    `  <desc id="desc">${esc(desc)}</desc>`,
    `  <defs>`,
    `    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="${t.borderStrong}"/></marker>`,
    `    <marker id="arrBrand" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="${t.brand}"/></marker>`,
    `    <marker id="arrGoal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="${t.goal}"/></marker>`,
    `    <marker id="arrSub" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="${t.subagent}"/></marker>`,
    `    <marker id="arrPtc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="${t.ptc}"/></marker>`,
    `  </defs>`,
    `  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="${t.canvas}" stroke="${t.border}" stroke-width="1"/>`,
    body,
    `</svg>`,
    '',
  ].join('\n')
}

function txt(x, y, text, { size = 14, weight = 400, fill, mono = false, anchor = 'start', spacing = 0 } = {}) {
  const family = mono ? MONO : SANS
  const ls = spacing ? ` letter-spacing="${spacing}"` : ''
  return `  <text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" dominant-baseline="central"${ls}>${esc(text)}</text>`
}

function box(x, y, w, h, { rx = 12, fill, stroke, sw = 1 } = {}) {
  const s = stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''
  return `  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${s}/>`
}

function pill(x, y, w, h, text, { fill, stroke, textFill, dot, size = 13, mono = false, weight = 500 } = {}) {
  const parts = [box(x, y, w, h, { rx: h / 2, fill, stroke })]
  if (dot) {
    parts.push(`  <circle cx="${x + 14}" cy="${y + h / 2}" r="4" fill="${dot}"/>`)
    parts.push(txt(x + 26, y + h / 2, text, { size, weight, fill: textFill, mono }))
  } else {
    parts.push(txt(x + w / 2, y + h / 2, text, { size, weight, fill: textFill, mono, anchor: 'middle' }))
  }
  return parts.join('\n')
}

function cmdBar(x, y, w, command, t) {
  const size = command.length > 60 ? 11.5 : command.length > 50 ? 12.2 : 13
  return [
    box(x, y, w, 40, { rx: 9, fill: t.codeBg, stroke: t.codeBorder }),
    txt(x + 16, y + 20, '$', { size, weight: 600, fill: t.codeDim, mono: true }),
    txt(x + 30, y + 20, command, { size, weight: 500, fill: t.codeText, mono: true }),
  ].join('\n')
}

function headerBlock(t, eyebrow, accent, title, subtitle) {
  return [
    txt(48, 44, eyebrow, { size: 12, weight: 700, fill: accent, spacing: 1.1 }),
    txt(48, 76, title, { size: 28, weight: 700, fill: t.ink1 }),
    txt(48, 108, subtitle, { size: 15, weight: 400, fill: t.ink2 }),
  ].join('\n')
}

// ── 1. Root: dsh-better-dsh ─────────────────────────────────────────────────

function rootHero(t) {
  const rows = [
    { name: 'Goal', zh: '长期目标自动推进', desc: '跨轮续跑 · 随时暂停 · 防空转', color: t.goal, soft: t.goalSoft },
    { name: 'Subagent', zh: 'CLI 子代理与分档', desc: 'Codex / Claude 可续接 · fast / quality', color: t.subagent, soft: t.subagentSoft },
    { name: 'Compact', zh: '可视化上下文压缩', desc: '4 种模式 · 拖拽预算 · 图片检查点', color: t.compact, soft: t.compactSoft },
    { name: 'Ask User', zh: '交互式提问卡片', desc: '输入自动续期 · 移动端 · 审批不越权', color: t.ask, soft: t.askSoft },
    { name: 'PTC', zh: '脚本超时豁免', desc: '等待人类/子代理时冻结 run_code 计时', color: t.ptc, soft: t.ptcSoft },
  ]
  const rowSvg = rows.map((r, i) => {
    const y = 132 + i * 64
    return [
      box(656, y, 544, 52, { rx: 10, fill: t.subtle, stroke: t.border }),
      `  <circle cx="678" cy="${y + 26}" r="5" fill="${r.color}"/>`,
      txt(694, y + 26, r.name, { size: 15, weight: 600, fill: t.ink1 }),
      txt(786, y + 26, r.zh, { size: 14, weight: 600, fill: r.color }),
      txt(1184, y + 26, r.desc, { size: 12.5, weight: 400, fill: t.ink2, anchor: 'end' }),
    ].join('\n')
  }).join('\n')

  return svgDoc(1280, 520, 'Better DSH — DeepSeek Harness 增强插件全家桶', '一次安装，为 DeepSeek Harness 装配五个协同工作的独立增强插件与工程预设。', t, [
    // Left column
    pill(48, 48, 268, 30, 'omdsh-dev · DeepSeek Harness', { fill: t.brandSoft, stroke: t.brandBorder, textFill: t.brand, dot: t.brand, size: 12.5, weight: 600 }),
    txt(48, 126, 'Better DSH', { size: 52, weight: 700, fill: t.ink1, spacing: -0.8 }),
    txt(48, 174, 'dsh-better-dsh', { size: 20, weight: 500, fill: t.brand, mono: true }),
    txt(48, 228, '装一次，让 DSH 扛得住长任务工程开发', { size: 22, weight: 600, fill: t.ink1 }),
    txt(48, 262, '五个独立插件 + 两套工程预设 + 统一集成设置台，开箱即用。', { size: 15, weight: 400, fill: t.ink2 }),
    // 3 highlight pills
    box(48, 304, 168, 72, { rx: 10, fill: t.surface, stroke: t.border }),
    txt(64, 330, '长任务不断档', { size: 15, weight: 600, fill: t.ink1 }),
    txt(64, 354, '自动续跑 · 随时刹车', { size: 12.5, fill: t.ink2 }),
    box(230, 304, 168, 72, { rx: 10, fill: t.surface, stroke: t.border }),
    txt(246, 330, '多模型齐发力', { size: 15, weight: 600, fill: t.ink1 }),
    txt(246, 354, 'Codex / Claude CLI', { size: 12.5, fill: t.ink2 }),
    box(412, 304, 168, 72, { rx: 10, fill: t.surface, stroke: t.border }),
    txt(428, 330, '长会话不失忆', { size: 15, weight: 600, fill: t.ink1 }),
    txt(428, 354, '按目标压缩 · 可视化', { size: 12.5, fill: t.ink2 }),
    // Install bar
    cmdBar(48, 404, 532, 'dsh plugin --profile <profile> add dsh-better-dsh', t),
    txt(48, 474, 'DSH 0.3.0-rc.1 · Apache-2.0 · 每个插件均支持单独安装', { size: 13, fill: t.ink3 }),
    // Right workbench card
    box(632, 48, 596, 424, { rx: 14, fill: t.surface, stroke: t.border }),
    txt(656, 82, '一次安装获得的 5 项核心能力', { size: 16, weight: 600, fill: t.ink1 }),
    pill(1078, 68, 122, 26, '统一集成设置', { fill: t.brandSoft, stroke: t.brandBorder, textFill: t.brand, size: 12, weight: 600 }),
    `  <line x1="656" y1="112" x2="1200" y2="112" stroke="${t.border}" stroke-width="1"/>`,
    rowSvg,
  ].join('\n'))
}

function rootWorkflow(t) {
  const steps = [
    { num: '01', tag: 'Goal', title: '下达长期目标', desc1: '/goal 自动跨轮推进', desc2: '等后台任务、防空转', color: t.goal, soft: t.goalSoft, border: t.goalBorder },
    { num: '02', tag: 'Subagent', title: '分档委派专才', desc1: 'fast 速查 / quality 攻坚', desc2: '派发 Codex / Claude CLI', color: t.subagent, soft: t.subagentSoft, border: t.subagentBorder },
    { num: '03', tag: 'PTC', title: '阻塞等待不超时', desc1: '等子代理或等人类回复', desc2: '冻结 run_code 计时', color: t.ptc, soft: t.ptcSoft, border: t.ptcBorder },
    { num: '04', tag: 'Ask User', title: '关键节点问你拍板', desc1: 'Markdown 卡片 + 续期', desc2: '计划审批永不自动通过', color: t.ask, soft: t.askSoft, border: t.askBorder },
    { num: '05', tag: 'Compact', title: '上下文轻装续跑', desc1: '按目标压缩 + 图片快照', desc2: '数十轮后依旧不丢主线', color: t.compact, soft: t.compactSoft, border: t.compactBorder },
  ]
  const cards = steps.map((s, i) => {
    const x = 48 + i * 242
    const arrow = i < 4
      ? `  <line x1="${x + 216}" y1="296" x2="${x + 236}" y2="296" stroke="${t.borderStrong}" stroke-width="1.5" marker-end="url(#arr)"/>`
      : ''
    return [
      box(x, 166, 214, 260, { rx: 12, fill: t.surface, stroke: t.border }),
      pill(x + 16, 184, 88, 24, `${s.num} · ${s.tag}`, { fill: s.soft, stroke: s.border, textFill: s.color, size: 11.5, weight: 600 }),
      txt(x + 16, 236, s.title, { size: 17, weight: 600, fill: t.ink1 }),
      `  <line x1="${x + 16}" y1="262" x2="${x + 198}" y2="262" stroke="${t.border}" stroke-width="1"/>`,
      `  <circle cx="${x + 22}" cy="294" r="3" fill="${s.color}"/>`,
      txt(x + 34, 294, s.desc1, { size: 13, fill: t.ink2 }),
      `  <circle cx="${x + 22}" cy="326" r="3" fill="${s.color}"/>`,
      txt(x + 34, 326, s.desc2, { size: 13, fill: t.ink2 }),
      box(x + 16, 368, 182, 38, { rx: 8, fill: t.subtle, stroke: t.border }),
      txt(x + 107, 387, i === 0 ? '人可随时 pause / edit' : i === 1 ? 'CLI 子代理支持续接' : i === 2 ? '普通工具照常限流' : i === 3 ? '移动端与键盘友好' : '支持 4 种压缩模式', { size: 12, weight: 500, fill: t.ink2, anchor: 'middle' }),
      arrow,
    ].join('\n')
  }).join('\n')

  return svgDoc(1280, 520, 'Better DSH 全链路协同工作流', '展示一次复杂工程任务中，Goal、Subagent、PTC、Ask User 与 Compact 五个插件如何无缝接力。', t, [
    headerBlock(t, 'END-TO-END WORKFLOW', t.brand, '一次复杂工程任务，五个插件如何接力配合', '以「迁移核心模块并跑通全量测试」为例，从下达目标到长程交付全链路无缝衔接'),
    cards,
    box(48, 452, 1184, 44, { rx: 10, fill: t.surface, stroke: t.border }),
    `  <circle cx="72" cy="474" r="4.5" fill="${t.brand}"/>`,
    txt(88, 474, '底座兜底：内置工程预设（eng-ptc / eng）+ 限时后台任务退出守卫，防止后台测试/构建尚未完成就被提前结束回合。', { size: 13.5, weight: 500, fill: t.ink2 }),
  ].join('\n'))
}

function rootCapabilities(t) {
  const items = [
    { name: 'dsh-better-goal', before: '每轮都要手动催进度，关掉页面任务就停', after: '持久化长期目标自动推进，你随时可暂停、改目标、限轮数', color: t.goal, soft: t.goalSoft, border: t.goalBorder },
    { name: 'dsh-better-subagent', before: '所有子任务挤在同一个模型，重活吃力、轻活太慢', after: 'fast / quality 分档路由，直接挂载可续接 Codex / Claude CLI', color: t.subagent, soft: t.subagentSoft, border: t.subagentBorder },
    { name: 'dsh-better-compact', before: '自动压缩像黑盒，一压完就忘掉原目标和约束', after: '4 种模式 + 可视化预算条 + 摘要图片检查点，状态全透明', color: t.compact, soft: t.compactSoft, border: t.compactBorder },
    { name: 'dsh-better-ask-user', before: '提问选项难读、打字打一半超时，审批存在误操作风险', after: 'Markdown 卡片 + 输入自动续期 + Plan 审批永远人工拍板', color: t.ask, soft: t.askSoft, border: t.askBorder },
    { name: 'dsh-better-ptc', before: 'PTC 脚本里等子代理或等人工回复，直接耗光超时中断', after: '阻塞等待自动暂停 run_code 计时，普通工具仍守原预算', color: t.ptc, soft: t.ptcSoft, border: t.ptcBorder },
  ]
  const rows = items.map((it, i) => {
    const y = 184 + i * 74
    return [
      box(48, y, 1184, 62, { rx: 10, fill: t.surface, stroke: t.border }),
      pill(64, y + 17, 192, 28, it.name, { fill: it.soft, stroke: it.border, textFill: it.color, mono: true, size: 12, weight: 600 }),
      txt(278, y + 31, it.before, { size: 13.5, fill: t.ink3 }),
      `  <line x1="654" y1="${y + 31}" x2="684" y2="${y + 31}" stroke="${it.color}" stroke-width="1.5" marker-end="url(#arrBrand)"/>`,
      txt(704, y + 31, it.after, { size: 13.5, weight: 500, fill: t.ink1 }),
    ].join('\n')
  }).join('\n')

  return svgDoc(1280, 586, 'Better DSH 痛点与解决方案对比', '对比安装 Better DSH 前后在长任务、子代理、压缩、提问和 PTC 上的体验变化。', t, [
    headerBlock(t, 'BEFORE → AFTER', t.brand, '装之前 vs 装之后：直击日常工程开发痛点', '每个能力都由独立插件承接，你可以整套安装，也可以只挑最需要的那一个'),
    box(48, 140, 1184, 34, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(160, 157, '插件模块', { size: 12.5, weight: 600, fill: t.ink3, anchor: 'middle' }),
    txt(278, 157, '没有插件时的痛点', { size: 12.5, weight: 600, fill: t.danger }),
    txt(704, 157, '安装 Better DSH 后的体验', { size: 12.5, weight: 600, fill: t.success }),
    rows,
  ].join('\n'))
}

function rootSettings(t) {
  const nav = [
    { label: 'Core · 核心与守卫', active: false, color: t.ink3 },
    { label: 'Subagents · 子代理与分档', active: true, color: t.subagent },
    { label: 'Compaction · 上下文压缩', active: false, color: t.compact },
    { label: 'Goals · 长期目标', active: false, color: t.goal },
    { label: 'Questions · 提问与超时', active: false, color: t.ask },
  ]
  const navSvg = nav.map((n, i) => {
    const y = 208 + i * 44
    return [
      n.active ? box(70, y, 224, 36, { rx: 8, fill: t.brandSoft, stroke: t.brandBorder }) : '',
      `  <circle cx="88" cy="${y + 18}" r="4" fill="${n.color}"/>`,
      txt(102, y + 18, n.label, { size: 13.5, weight: n.active ? 600 : 400, fill: n.active ? t.ink1 : t.ink2 }),
    ].join('\n')
  }).join('\n')

  const formRows = [
    { title: '运行中子代理退出守卫', desc: '存在活跃子代理时拦截主会话提前结束回合', badge: '保存即生效', badgeColor: t.success, badgeSoft: t.successSoft, badgeBorder: t.successBorder, val: '已开启' },
    { title: '模型分档路由（fast / quality）', desc: '按任务复杂度自动选择轻量速查或高质量攻坚模型', badge: '保存即生效', badgeColor: t.success, badgeSoft: t.successSoft, badgeBorder: t.successBorder, val: '已配置 2 档' },
    { title: 'Codex / Claude CLI 后端', desc: '独立开关、权限档与可用模型白名单，支持对话续接', badge: '保存即生效', badgeColor: t.success, badgeSoft: t.successSoft, badgeBorder: t.successBorder, val: 'Codex · Claude' },
  ]
  const formSvg = formRows.map((r, i) => {
    const y = 210 + i * 68
    return [
      i > 0 ? `  <line x1="340" y1="${y}" x2="1196" y2="${y}" stroke="${t.border}" stroke-width="1"/>` : '',
      txt(340, y + 22, r.title, { size: 14.5, weight: 600, fill: t.ink1 }),
      pill(572, y + 11, 86, 22, r.badge, { fill: r.badgeSoft, stroke: r.badgeBorder, textFill: r.badgeColor, size: 11.5, weight: 600 }),
      txt(340, y + 46, r.desc, { size: 12.5, fill: t.ink2 }),
      pill(1078, y + 19, 118, 28, r.val, { fill: t.subtle, stroke: t.border, textFill: t.ink1, size: 12.5, weight: 500 }),
    ].join('\n')
  }).join('\n')

  return svgDoc(1280, 520, 'Better DSH 统一集成设置台', '在一个面板内集中管理全部五个插件的配置，复用各子插件原生设置组件，写回同一份 profile。', t, [
    headerBlock(t, 'UNIFIED SETTINGS HUB', t.brand, '一个集成设置台，统一管理全部能力', '切换标签自动保留草稿，所有设置直接写回当前 profile，不产生第二份配置文件'),
    // Main dialog mockup
    box(48, 140, 1184, 344, { rx: 14, fill: t.surface, stroke: t.border }),
    // Window topbar
    txt(72, 168, 'Better DSH · 集成设置', { size: 14.5, weight: 600, fill: t.ink1 }),
    pill(1018, 155, 192, 26, '多数开关热更新 · 少数需重载', { fill: t.subtle, stroke: t.border, textFill: t.ink2, size: 11.5, weight: 500 }),
    `  <line x1="48" y1="194" x2="1232" y2="194" stroke="${t.border}" stroke-width="1"/>`,
    // Left rail
    `  <line x1="312" y1="194" x2="312" y2="484" stroke="${t.border}" stroke-width="1"/>`,
    navSvg,
    // Right form
    formSvg,
    // Sticky save footer mockup
    `  <line x1="312" y1="426" x2="1232" y2="426" stroke="${t.border}" stroke-width="1"/>`,
    `  <circle cx="344" cy="455" r="4" fill="${t.brand}"/>`,
    txt(358, 455, '有 1 项未保存的更改（切换标签不会丢失草稿）', { size: 12.5, fill: t.ink2 }),
    box(1022, 439, 86, 32, { rx: 8, fill: t.surface, stroke: t.borderStrong }),
    txt(1065, 455, '放弃更改', { size: 12.5, weight: 500, fill: t.ink2, anchor: 'middle' }),
    box(1120, 439, 86, 32, { rx: 8, fill: t.brand }),
    txt(1163, 455, '保存设置', { size: 12.5, weight: 600, fill: '#FFFFFF', anchor: 'middle' }),
  ].join('\n'))
}

// ── 2. Subpackage Hero Factory ──────────────────────────────────────────────

function subHero(t, { pkg, title, tagline, accent, soft, border, cmd, rightCard }) {
  return svgDoc(1280, 420, `${pkg} — ${title}`, tagline, t, [
    pill(48, 44, 240, 28, 'Better DSH 生态插件', { fill: soft, stroke: border, textFill: accent, dot: accent, size: 12.5, weight: 600 }),
    txt(48, 114, pkg, { size: 34, weight: 700, fill: t.ink1, mono: true }),
    txt(48, 174, title, { size: 24, weight: 700, fill: accent }),
    txt(48, 214, tagline, { size: 15, fill: t.ink2 }),
    cmdBar(48, 266, 560, cmd, t),
    txt(48, 344, '支持独立安装 · 也可随 dsh-better-dsh 整套装配 · DSH 0.3.0-rc.1', { size: 13, fill: t.ink3 }),
    rightCard,
  ].join('\n'))
}

// ── 2a. dsh-better-goal ─────────────────────────────────────────────────────

function goalHero(t) {
  const rightCard = [
    box(648, 44, 584, 332, { rx: 14, fill: t.surface, stroke: t.border }),
    txt(674, 78, 'GoalBar 会话目标栏预览', { size: 14, weight: 600, fill: t.ink3 }),
    // Active GoalBar mockup
    box(674, 106, 532, 128, { rx: 12, fill: t.subtle, stroke: t.goalBorder }),
    pill(692, 124, 96, 24, '推进中', { fill: t.goalSoft, stroke: t.goalBorder, textFill: t.goal, dot: t.goal, size: 12, weight: 600 }),
    pill(798, 124, 116, 24, '第 4 轮 · agent', { fill: t.surface, stroke: t.border, textFill: t.ink2, size: 12, weight: 500 }),
    pill(1042, 124, 68, 24, '暂停', { fill: t.surface, stroke: t.borderStrong, textFill: t.ink1, size: 12, weight: 500 }),
    pill(1120, 124, 68, 24, '编辑', { fill: t.surface, stroke: t.borderStrong, textFill: t.ink1, size: 12, weight: 500 }),
    txt(692, 174, '把 packages/foo 迁移到新 API，验收标准是 pnpm test 全绿', { size: 14.5, weight: 600, fill: t.ink1 }),
    txt(692, 206, '空闲边界自动排下一轮 · 重开或 fork 后显式恢复，绝不偷跑', { size: 12.5, fill: t.ink2 }),
    // Bottom 3 facts
    box(674, 256, 168, 96, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(690, 286, '单工具入口', { size: 14, weight: 600, fill: t.ink1 }),
    txt(690, 314, '仅 1 个 goal 工具', { size: 12.5, fill: t.ink2 }),
    txt(690, 334, '5 个清晰动作', { size: 12.5, fill: t.ink2 }),
    box(856, 256, 168, 96, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(872, 286, '不盲目空转', { size: 14, weight: 600, fill: t.ink1 }),
    txt(872, 314, '等子代理与后台任务', { size: 12.5, fill: t.ink2 }),
    txt(872, 334, '过短轮次自动提醒', { size: 12.5, fill: t.ink2 }),
    box(1038, 256, 168, 96, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(1054, 286, '3 种轮数策略', { size: 14, weight: 600, fill: t.ink1 }),
    txt(1054, 314, 'agent / fixed /', { size: 12.5, fill: t.ink2 }),
    txt(1054, 334, 'unlimited 热更新', { size: 12.5, fill: t.ink2 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-goal',
    title: '模型自主推进，你握着方向盘和刹车',
    tagline: '给 DSH 会话装上持久化长期目标：自动跨轮续跑、随时暂停改向、重开可恢复。',
    accent: t.goal, soft: t.goalSoft, border: t.goalBorder,
    cmd: 'dsh plugin --profile <profile> add dsh-better-goal',
    rightCard,
  })
}

function goalLifecycle(t) {
  return svgDoc(1280, 520, 'dsh-better-goal 跨轮自动推进闭环', '展示目标从创建、执行、等待边界守卫到自动续跑或人类暂停/完成的完整闭环。', t, [
    headerBlock(t, 'GOAL CONTINUATION LOOP', t.goal, '一次目标如何跨轮推进：自动续跑，但不盲目空转', '目标持久化在会话日志里，在安静边界自动衔接下一轮，遇到后台任务或人类介入会主动让步'),
    // Main loop 4 boxes
    box(48, 166, 250, 170, { rx: 12, fill: t.surface, stroke: t.goalBorder }),
    pill(66, 184, 86, 24, '① 创建', { fill: t.goalSoft, stroke: t.goalBorder, textFill: t.goal, size: 12, weight: 600 }),
    txt(66, 232, '下达清晰目标', { size: 16.5, weight: 600, fill: t.ink1 }),
    txt(66, 264, '/goal <目标与验收标准>', { size: 12.5, fill: t.goal, mono: true }),
    txt(66, 294, '或模型调用 goal set', { size: 13, fill: t.ink2 }),
    txt(66, 316, '立即激活，轮数从 0 开始', { size: 12.5, fill: t.ink3 }),

    `  <line x1="298" y1="251" x2="342" y2="251" stroke="${t.goal}" stroke-width="1.5" marker-end="url(#arrGoal)"/>`,

    box(348, 166, 250, 170, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(366, 184, 86, 24, '② 推进', { fill: t.subtle, stroke: t.border, textFill: t.ink1, size: 12, weight: 600 }),
    txt(366, 232, '执行当前轮工作', { size: 16.5, weight: 600, fill: t.ink1 }),
    txt(366, 264, '改代码、跑测试、查日志', { size: 13, fill: t.ink2 }),
    txt(366, 290, '派发子代理或后台 job', { size: 13, fill: t.ink2 }),
    txt(366, 316, '本轮输出完整进展证据', { size: 12.5, fill: t.ink3 }),

    `  <line x1="598" y1="251" x2="642" y2="251" stroke="${t.goal}" stroke-width="1.5" marker-end="url(#arrGoal)"/>`,

    box(648, 166, 286, 170, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(666, 184, 128, 24, '③ 安静边界守卫', { fill: t.compactSoft, stroke: t.compactBorder, textFill: t.compact, size: 12, weight: 600 }),
    txt(666, 232, '先等待，再决定续跑', { size: 16.5, weight: 600, fill: t.ink1 }),
    txt(666, 264, '• 先等运行中的子代理结束', { size: 13, fill: t.ink2 }),
    txt(666, 290, '• 等后台 job（默认上限 40 分钟）', { size: 13, fill: t.ink2 }),
    txt(666, 316, '• 轮次 < 120s 时附带防空转提示', { size: 12.5, fill: t.ink3 }),

    `  <line x1="934" y1="251" x2="978" y2="251" stroke="${t.goal}" stroke-width="1.5" marker-end="url(#arrGoal)"/>`,

    box(984, 166, 248, 170, { rx: 12, fill: t.surface, stroke: t.goalBorder }),
    pill(1002, 184, 104, 24, '④ 自动续跑', { fill: t.goalSoft, stroke: t.goalBorder, textFill: t.goal, size: 12, weight: 600 }),
    txt(1002, 232, '自动排入下一轮', { size: 16.5, weight: 600, fill: t.ink1 }),
    txt(1002, 264, '不在 plan mode 抢跑', { size: 13, fill: t.ink2 }),
    txt(1002, 290, '不与人工排队消息冲突', { size: 13, fill: t.ink2 }),
    txt(1002, 316, '未达轮数上限则循环 ②→④', { size: 12.5, fill: t.goal }),

    // Loopback arc
    `  <path d="M1108 336 V374 H473 V342" fill="none" stroke="${t.goal}" stroke-width="1.5" marker-end="url(#arrGoal)"/>`,
    pill(700, 361, 184, 26, '目标未完成，自动进入下一轮', { fill: t.goalSoft, stroke: t.goalBorder, textFill: t.goal, size: 12, weight: 600 }),

    // Bottom exit/control row
    box(48, 412, 376, 76, { rx: 10, fill: t.surface, stroke: t.border }),
    txt(68, 438, '随时刹车与改向（人类控制）', { size: 14, weight: 600, fill: t.ink1 }),
    txt(68, 464, '/goal pause · edit · resume · fail · clear', { size: 12.5, fill: t.ink2, mono: true }),

    box(452, 412, 376, 76, { rx: 10, fill: t.surface, stroke: t.border }),
    txt(472, 438, '遇到需要拍板的问题', { size: 14, weight: 600, fill: t.ink1 }),
    txt(472, 464, '模型调用 goal pause 停下说明，绝不瞎猜', { size: 12.5, fill: t.ink2 }),

    box(856, 412, 376, 76, { rx: 10, fill: t.surface, stroke: t.border }),
    txt(876, 438, '重启 / 重开 / Fork 安全恢复', { size: 14, weight: 600, fill: t.ink1 }),
    txt(876, 464, '从会话日志恢复进度，需显式 resume 才继续', { size: 12.5, fill: t.ink2 }),
  ].join('\n'))
}

// ── 2b. dsh-better-subagent ─────────────────────────────────────────────────

function subagentHero(t) {
  const rightCard = [
    box(648, 44, 584, 332, { rx: 14, fill: t.surface, stroke: t.border }),
    txt(674, 78, '多后端子代理协同视图', { size: 14, weight: 600, fill: t.ink3 }),
    box(674, 108, 254, 114, { rx: 10, fill: t.subagentSoft, stroke: t.subagentBorder }),
    pill(690, 124, 102, 24, '模型分档路由', { fill: t.surface, stroke: t.subagentBorder, textFill: t.subagent, size: 11.5, weight: 600 }),
    txt(690, 168, 'fast · 速查探索与批量读', { size: 13.5, weight: 600, fill: t.ink1 }),
    txt(690, 196, 'quality · 复杂重构与评审', { size: 13.5, weight: 600, fill: t.ink1 }),

    box(944, 108, 262, 114, { rx: 10, fill: t.subtle, stroke: t.border }),
    pill(960, 124, 126, 24, 'CLI 外部专才接入', { fill: t.surface, stroke: t.border, textFill: t.ink1, size: 11.5, weight: 600 }),
    txt(960, 168, 'Codex CLI · 沙箱权限可控', { size: 13.5, weight: 500, fill: t.ink1 }),
    txt(960, 196, 'Claude CLI · 独立权限档位', { size: 13.5, weight: 500, fill: t.ink1 }),

    box(674, 240, 532, 110, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(692, 268, '原生体验无缝融合', { size: 14.5, weight: 600, fill: t.ink1 }),
    txt(692, 298, '• 直接复用 DSH 原生 subagent / send_message / wait_agent 工具', { size: 13, fill: t.ink2 }),
    txt(692, 326, '• CLI 子代理支持多轮续接（send_message 继续追问），支持运行中退场守卫', { size: 13, fill: t.ink2 }),
  ].join('\n')

  return subHero(t, {
    pkg: '@oh-my-dsh/dsh-better-subagent',
    title: '把 Codex / Claude CLI 接成可续接子代理',
    tagline: '统一模型分档、外部 CLI 路由、官方 wait_agent 超时豁免与运行中子代理守卫。',
    accent: t.subagent, soft: t.subagentSoft, border: t.subagentBorder,
    cmd: 'dsh plugin --profile <profile> add @oh-my-dsh/dsh-better-subagent',
    rightCard,
  })
}

function subagentRouting(t) {
  return svgDoc(1280, 520, 'dsh-better-subagent 路由、分档与协同架构', '展示主会话如何按模型分档与 CLI 后端委派任务，并由 wait_agent 豁免与 childExitGuard 保障回收。', t, [
    headerBlock(t, 'DELEGATION & ROUTING', t.subagent, '主会话如何分档路由与管理 CLI 子代理', '不造第二套子代理系统——直接增强 DSH 原生子代理调度，按需开启外部 CLI 后端'),
    // Col 1: Parent Agent
    box(48, 164, 276, 308, { rx: 12, fill: t.surface, stroke: t.subagentBorder }),
    pill(68, 184, 116, 24, '主会话 Agent', { fill: t.subagentSoft, stroke: t.subagentBorder, textFill: t.subagent, size: 12, weight: 600 }),
    txt(68, 232, '自动感知可用能力', { size: 16.5, weight: 600, fill: t.ink1 }),
    txt(68, 264, '创建会话时自动注入：', { size: 13, fill: t.ink2 }),
    txt(68, 294, '• 委派纪律提示词（可关闭）', { size: 13, fill: t.ink2 }),
    txt(68, 322, '• 当前配置的 fast/quality 分档', { size: 13, fill: t.ink2 }),
    txt(68, 350, '• 已启用的 CLI 后端目录', { size: 13, fill: t.ink2 }),
    box(64, 392, 244, 56, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(76, 412, '原生工具零学习成本', { size: 12.5, weight: 600, fill: t.ink1 }),
    txt(76, 432, 'subagent / wait_agent / send_message', { size: 9.5, fill: t.subagent, mono: true }),

    `  <line x1="324" y1="244" x2="386" y2="244" stroke="${t.subagent}" stroke-width="1.5" marker-end="url(#arrSub)"/>`,
    `  <line x1="324" y1="392" x2="386" y2="392" stroke="${t.subagent}" stroke-width="1.5" marker-end="url(#arrSub)"/>`,

    // Col 2: Two routing targets
    box(392, 164, 430, 146, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(412, 182, 128, 24, '原生子代理 · 分档', { fill: t.brandSoft, stroke: t.brandBorder, textFill: t.brand, size: 12, weight: 600 }),
    txt(412, 224, 'tiers.fast / tiers.quality', { size: 15, weight: 600, fill: t.ink1, mono: true }),
    txt(412, 254, '• 简单搜索/总结走 fast 档，省钱提速', { size: 13, fill: t.ink2 }),
    txt(412, 282, '• 疑难排查/代码评审走 quality 档，保证上限', { size: 13, fill: t.ink2 }),

    box(392, 326, 430, 146, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(412, 344, 152, 24, 'CLI 后端 · 可续接', { fill: t.subagentSoft, stroke: t.subagentBorder, textFill: t.subagent, size: 12, weight: 600 }),
    txt(412, 386, 'Codex CLI  /  Claude Code CLI', { size: 15, weight: 600, fill: t.ink1 }),
    txt(412, 416, '• 默认关闭，按需在设置页勾选开启与配置权限档', { size: 13, fill: t.ink2 }),
    txt(412, 444, '• 记住外部会话 ID，后续 send_message 可连续追问', { size: 13, fill: t.ink2 }),

    `  <line x1="822" y1="244" x2="884" y2="244" stroke="${t.borderStrong}" stroke-width="1.5" marker-end="url(#arr)"/>`,
    `  <line x1="822" y1="392" x2="884" y2="392" stroke="${t.borderStrong}" stroke-width="1.5" marker-end="url(#arr)"/>`,

    // Col 3: Safety & Wait guarantees
    box(890, 164, 342, 308, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(910, 184, 128, 24, '运行期协同保障', { fill: t.successSoft, stroke: t.successBorder, textFill: t.success, size: 12, weight: 600 }),

    box(910, 224, 302, 70, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(926, 248, 'wait_agent PTC 豁免', { size: 14, weight: 600, fill: t.ink1 }),
    txt(926, 272, '在 PTC 里等子代理完成，不消耗超时预算', { size: 12.5, fill: t.ink2 }),

    box(910, 306, 302, 70, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(926, 330, '运行中子代理退出守卫', { size: 14, weight: 600, fill: t.ink1 }),
    txt(926, 354, '开启 childExitGuard 防主会话遗忘回收', { size: 12.5, fill: t.ink2 }),

    box(910, 388, 302, 66, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(926, 412, '热更新配置，无需重启', { size: 14, weight: 600, fill: t.ink1 }),
    txt(926, 434, '权限每轮读取；模型与分档创建时固定', { size: 12.5, fill: t.ink2 }),
  ].join('\n'))
}

// ── 2c. dsh-better-compact ──────────────────────────────────────────────────

function compactHero(t) {
  const rightCard = [
    box(648, 44, 584, 332, { rx: 14, fill: t.surface, stroke: t.border }),
    txt(674, 78, '可视化容量预算条（设置页支持拖拽调节）', { size: 14, weight: 600, fill: t.ink3 }),
    // Capacity bar mockup
    box(674, 108, 532, 38, { rx: 8, fill: t.subtle, stroke: t.border }),
    box(675, 109, 340, 36, { rx: 7, fill: t.compactSoft, stroke: t.compactBorder }),
    txt(845, 127, '待压缩区域 64%', { size: 12.5, weight: 600, fill: t.compact, anchor: 'middle' }),
    box(1017, 109, 86, 36, { rx: 0, fill: t.brandSoft, stroke: t.brandBorder }),
    txt(1060, 127, '保留 16%', { size: 12, weight: 600, fill: t.brand, anchor: 'middle' }),
    txt(1154, 127, '余量 20%', { size: 12, weight: 500, fill: t.ink3, anchor: 'middle' }),
    `  <line x1="1104" y1="98" x2="1104" y2="156" stroke="${t.ink1}" stroke-width="2"/>`,
    txt(1104, 170, '触发压缩点 80%', { size: 11.5, weight: 600, fill: t.ink1, anchor: 'middle' }),

    // 4 mode badges
    pill(674, 198, 124, 32, 'goal（默认）', { fill: t.compactSoft, stroke: t.compactBorder, textFill: t.compact, size: 12.5, weight: 600 }),
    pill(810, 198, 118, 32, 'native 原生', { fill: t.subtle, stroke: t.border, textFill: t.ink2, size: 12.5, weight: 500 }),
    pill(940, 198, 132, 32, 'file-handoff', { fill: t.subtle, stroke: t.border, textFill: t.ink2, size: 12.5, weight: 500 }),
    pill(1084, 198, 122, 32, 'custom 自定义', { fill: t.subtle, stroke: t.border, textFill: t.ink2, size: 12.5, weight: 500 }),

    // Feature highlight
    box(674, 248, 532, 102, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(692, 276, '可选：检查点摘要图片（summaryImage）', { size: 14.5, weight: 600, fill: t.ink1 }),
    txt(692, 304, '将长摘要渲染为 Noto Sans SC 排版图片附着进上下文，字号/行高/边距可调。', { size: 12.5, fill: t.ink2 }),
    txt(692, 328, '设置页一键下载字体 · 附带只读诊断接口 /better-compact/api/inspect', { size: 12.5, fill: t.ink3 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-compact',
    title: '把上下文压缩从黑盒变成透明可控的过程',
    tagline: '四种压缩策略、实时预算条、独立摘要模型路由、图片检查点与只读诊断。',
    accent: t.compact, soft: t.compactSoft, border: t.compactBorder,
    cmd: 'dsh plugin --profile <profile> add dsh-better-compact',
    rightCard,
  })
}

function compactModes(t) {
  const modes = [
    { id: 'goal', badge: '默认推荐', title: '目标导向压缩', desc1: '围绕当前目标与关键决策提炼摘要', desc2: '长程工程任务不丢主线与验收标准', accent: t.compact, soft: t.compactSoft, border: t.compactBorder },
    { id: 'file-handoff', badge: '超长任务', title: '文件交接检查点', desc1: '把详细上下文沉淀到交接文件', desc2: '对话里只留精简索引，需要时再按文件读', accent: t.brand, soft: t.brandSoft, border: t.brandBorder },
    { id: 'native', badge: '兼容上游', title: '原生基础摘要', desc1: '沿用 DSH 原生压缩提示与行为', desc2: '叠加本插件的预算控制、摘要路由与诊断', accent: t.ink2, soft: t.subtle, border: t.border },
    { id: 'custom', badge: '高度定制', title: '自定义压缩提示词', desc1: '默认预填 goal 模板，按团队习惯自由改写', desc2: '适合特定审计规范或固定交接格式', accent: t.subagent, soft: t.subagentSoft, border: t.subagentBorder },
  ]
  const modeCards = modes.map((m, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const x = 48 + col * 412
    const y = 166 + row * 158
    return [
      box(x, y, 396, 142, { rx: 12, fill: t.surface, stroke: i === 0 ? m.border : t.border }),
      pill(x + 16, y + 16, 114, 24, m.id, { fill: m.soft, stroke: m.border, textFill: m.accent, mono: true, size: 12, weight: 600 }),
      pill(x + 300, y + 16, 80, 24, m.badge, { fill: t.subtle, stroke: t.border, textFill: t.ink2, size: 11.5, weight: 500 }),
      txt(x + 16, y + 66, m.title, { size: 16.5, weight: 600, fill: t.ink1 }),
      txt(x + 16, y + 96, m.desc1, { size: 13, fill: t.ink2 }),
      txt(x + 16, y + 118, m.desc2, { size: 13, fill: t.ink3 }),
    ].join('\n')
  }).join('\n')

  return svgDoc(1280, 520, 'dsh-better-compact 四种压缩模式与高级控制', '展示 goal、file-handoff、native、custom 四种模式，以及摘要路由、模型覆盖和图片检查点能力。', t, [
    headerBlock(t, 'COMPACTION MODES & CONTROLS', t.compact, '四种模式按需切换，叠加独立摘要路由与图片检查点', '所有参数在设置页实时反映到容量过程图；按模型粒度可单独覆盖阈值与保留比例'),
    modeCards,
    // Right side companion capabilities panel
    box(876, 166, 356, 300, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(896, 184, 134, 24, '配套增强能力', { fill: t.compactSoft, stroke: t.compactBorder, textFill: t.compact, size: 12, weight: 600 }),
    box(896, 224, 316, 70, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(912, 248, '独立摘要模型路由', { size: 14, weight: 600, fill: t.ink1 }),
    txt(912, 272, '指定专用 provider / model 与 reasoningEffort', { size: 12.5, fill: t.ink2 }),
    box(896, 306, 316, 70, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(912, 330, '按模型精细覆盖（modelPolicies）', { size: 14, weight: 600, fill: t.ink1 }),
    txt(912, 354, '不同上下文窗口的模型配置各自阈值与余量', { size: 12.5, fill: t.ink2 }),
    box(896, 388, 316, 62, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(912, 412, 'summaryImage 图片检查点', { size: 14, weight: 600, fill: t.ink1 }),
    txt(912, 434, '固定 Noto Sans SC 字体 · 跨设备一致', { size: 12.5, fill: t.ink2 }),
  ].join('\n'))
}

// ── 2d. dsh-better-ask-user ─────────────────────────────────────────────────

function askUserHero(t) {
  const rightCard = [
    box(648, 44, 584, 332, { rx: 14, fill: t.surface, stroke: t.border }),
    // Card header + countdown pill
    txt(674, 78, 'Agent 正在等待你的确认', { size: 15, weight: 600, fill: t.ink1 }),
    pill(1014, 65, 192, 26, '剩余 01:48 · 输入已续期', { fill: t.askSoft, stroke: t.askBorder, textFill: t.ask, dot: t.ask, size: 12, weight: 600 }),
    `  <line x1="674" y1="106" x2="1206" y2="106" stroke="${t.border}" stroke-width="1"/>`,
    txt(674, 134, '数据库迁移发现 2 张历史表，希望如何处理？', { size: 15, weight: 600, fill: t.ink1 }),
    // Option 1 (selected)
    box(674, 158, 532, 54, { rx: 8, fill: t.askSoft, stroke: t.askBorder }),
    `  <circle cx="698" cy="185" r="7" fill="none" stroke="${t.ask}" stroke-width="1.5"/>`,
    `  <circle cx="698" cy="185" r="3.5" fill="${t.ask}"/>`,
    txt(718, 177, '保留历史表并新增只读视图（推荐）', { size: 13.5, weight: 600, fill: t.ink1 }),
    txt(718, 197, '支持 Markdown 排版与内联代码，零破坏性变更', { size: 12, fill: t.ink2 }),
    // Option 2
    box(674, 222, 532, 48, { rx: 8, fill: t.subtle, stroke: t.border }),
    `  <circle cx="698" cy="246" r="7" fill="none" stroke="${t.borderStrong}" stroke-width="1.5"/>`,
    txt(718, 246, '先导出备份再直接归档旧表', { size: 13.5, fill: t.ink2 }),
    // Progress bar + action bar
    box(674, 288, 532, 6, { rx: 3, fill: t.subtle }),
    box(674, 288, 390, 6, { rx: 3, fill: t.ask }),
    txt(674, 326, '支持键盘快捷键 · 窄屏移动端自动重排 · 历史回答可回看', { size: 12.5, fill: t.ink3 }),
    box(1110, 310, 96, 32, { rx: 8, fill: t.ask }),
    txt(1158, 326, '提交回复', { size: 13, weight: 600, fill: '#FFFFFF', anchor: 'middle' }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-ask-user',
    title: '清晰、可控、不催命的交互式提问体验',
    tagline: '倒计时可视化、输入自动续期、Markdown 与移动端卡片，并守住人工审批底线。',
    accent: t.ask, soft: t.askSoft, border: t.askBorder,
    cmd: 'dsh plugin --profile <profile> add dsh-better-ask-user',
    rightCard,
  })
}

function askUserFlow(t) {
  return svgDoc(1280, 500, 'dsh-better-ask-user 普通提问与计划审批两套安全边界', '展示普通提问的倒计时、输入续期与超时策略，以及计划审批永不自动通过的安全底线。', t, [
    headerBlock(t, 'WAIT & SAFETY BOUNDARIES', t.ask, '两类提问，两套清晰的等待与超时边界', '既支持无人值守长任务自动采用默认选项继续推进，也死守必须由人拍板的关键审批'),
    // Left card: Normal Questions
    box(48, 162, 626, 300, { rx: 12, fill: t.surface, stroke: t.askBorder }),
    pill(68, 182, 162, 24, '普通提问 · 可配置超时', { fill: t.askSoft, stroke: t.askBorder, textFill: t.ask, size: 12, weight: 600 }),
    txt(68, 226, 'ask_user_question 等待与续期', { size: 17, weight: 600, fill: t.ink1 }),
    txt(68, 256, '• 可选「限时等待」（默认 120s，支持 30s/2m/5m/10m 快捷档）或「无期限等待」', { size: 13, fill: t.ink2 }),
    txt(68, 284, '• 只要你在卡片里正在输入或选选项，倒计时自动续期，不会被突然打断', { size: 13, fill: t.ink2 }),
    // Two timeout behavior boxes
    box(68, 314, 286, 126, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(84, 340, '超时策略 A：原生挂起（默认）', { size: 13.5, weight: 600, fill: t.ink1 }),
    txt(84, 368, '超时后转入 pending 卡片；', { size: 12.5, fill: t.ink2 }),
    txt(84, 390, '你随时回来补答，回复会继续', { size: 12.5, fill: t.ink2 }),
    txt(84, 412, '送回会话，不替你做决定。', { size: 12.5, fill: t.ink2 }),

    box(368, 314, 286, 126, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(384, 340, '超时策略 B：选默认项继续', { size: 13.5, weight: 600, fill: t.ink1 }),
    txt(384, 368, '超时后自动采用推荐默认选项，', { size: 12.5, fill: t.ink2 }),
    txt(384, 390, '可对「普通会话」与「Goal 长期', { size: 12.5, fill: t.ink2 }),
    txt(384, 412, '目标」分别独立设置。', { size: 12.5, fill: t.ink2 }),

    // Right card: Plan Review
    box(702, 162, 530, 300, { rx: 12, fill: t.surface, stroke: t.successBorder }),
    pill(722, 182, 186, 24, '计划审批 · 绝对人工底线', { fill: t.successSoft, stroke: t.successBorder, textFill: t.success, size: 12, weight: 600 }),
    txt(722, 226, 'plan-review / exit_plan_mode', { size: 17, weight: 600, fill: t.ink1 }),
    box(722, 260, 490, 86, { rx: 10, fill: t.successSoft, stroke: t.successBorder }),
    txt(740, 288, '永远无限期等待人工决策，绝不自动批准', { size: 15, weight: 600, fill: t.success }),
    txt(740, 318, '不受普通提问超时时间、也不受「默认选择」策略影响', { size: 13, fill: t.ink2 }),
    txt(722, 376, '• 在 PTC 模式下同样通过 dsh-better-ptc 豁免脚本超时', { size: 13, fill: t.ink2 }),
    txt(722, 404, '• 保留独立审批面板与操作按钮，历史决策记录可随时查阅', { size: 13, fill: t.ink2 }),
    txt(722, 432, '• 主动取消、会话中断或插件卸载依然立刻生效', { size: 13, fill: t.ink2 }),
  ].join('\n'))
}

// ── 2e. dsh-better-ptc ──────────────────────────────────────────────────────

function ptcHero(t) {
  const rightCard = [
    box(648, 44, 584, 332, { rx: 14, fill: t.surface, stroke: t.border }),
    txt(674, 78, 'run_code 耗时计时器状态示意', { size: 14, weight: 600, fill: t.ink3 }),
    // 3 states
    box(674, 110, 532, 68, { rx: 10, fill: t.subtle, stroke: t.border }),
    pill(692, 132, 92, 24, '▶ 计时中', { fill: t.surface, stroke: t.borderStrong, textFill: t.ink1, size: 12, weight: 600 }),
    txt(802, 134, '普通脚本逻辑与常规工具调用', { size: 14, weight: 600, fill: t.ink1 }),
    txt(802, 156, '照常扣除 run_code 耗时预算，不放松安全上限', { size: 12.5, fill: t.ink2 }),

    box(674, 192, 532, 74, { rx: 10, fill: t.ptcSoft, stroke: t.ptcBorder }),
    pill(692, 217, 92, 24, '⏸ 已冻结', { fill: t.surface, stroke: t.ptcBorder, textFill: t.ptc, size: 12, weight: 600 }),
    txt(800, 218, 'wait_agent / ask_user_question / exit_plan_mode', { size: 12.2, weight: 600, fill: t.ptc, mono: true }),
    txt(800, 244, '阻塞等待人类或子代理期间暂停计时，返还完整剩余预算', { size: 12.5, fill: t.ink1 }),

    box(674, 280, 532, 70, { rx: 10, fill: t.subtle, stroke: t.border }),
    pill(692, 303, 92, 24, '● 单例共享', { fill: t.successSoft, stroke: t.successBorder, textFill: t.success, size: 12, weight: 600 }),
    txt(802, 304, '零配置 · 自动由 ask-user 与 subagent 共用', { size: 14, weight: 600, fill: t.ink1 }),
    txt(802, 328, '避免多插件重复包装 PTC 运行时，卸载即无痕还原', { size: 12.5, fill: t.ink2 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-ptc',
    title: '让 PTC 脚本等子代理、等人工时不再超时挂掉',
    tagline: '共享的 PTC deadline 豁免服务：阻塞等待期间暂停计时，普通嵌套调用照常限流。',
    accent: t.ptc, soft: t.ptcSoft, border: t.ptcBorder,
    cmd: 'dsh plugin --profile <profile> add dsh-better-ptc',
    rightCard,
  })
}

function ptcExemption(t) {
  return svgDoc(1280, 500, 'dsh-better-ptc 超时计时前后对比', '对比安装 dsh-better-ptc 前后，PTC 脚本调用阻塞等待工具时的时间线差异。', t, [
    headerBlock(t, 'TIMELINE COMPARISON', t.ptc, 'PTC 耗时对比：未安装 vs 安装 dsh-better-ptc', '假设 run_code 预算为 60 秒，脚本中途调用 wait_agent 或 ask_user_question 等待 90 秒'),
    // Track 1: Without plugin
    box(48, 162, 1184, 134, { rx: 12, fill: t.surface, stroke: t.dangerBorder }),
    pill(68, 180, 170, 24, '未安装 dsh-better-ptc', { fill: t.dangerSoft, stroke: t.dangerBorder, textFill: t.danger, size: 12, weight: 600 }),
    txt(254, 192, '等待时间也算进脚本执行超时，任务中途被强杀', { size: 13.5, fill: t.ink2 }),
    // Timeline bar 1
    box(68, 224, 150, 48, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(143, 248, '脚本准备 · 3s', { size: 13, weight: 500, fill: t.ink1, anchor: 'middle' }),
    box(224, 224, 610, 48, { rx: 8, fill: t.dangerSoft, stroke: t.dangerBorder }),
    txt(529, 248, '调用 wait_agent / ask_user_question 等待中（计时器仍在狂走 → 耗尽 60s）', { size: 13, weight: 600, fill: t.danger, anchor: 'middle' }),
    box(846, 224, 366, 48, { rx: 8, fill: t.dangerSoft, stroke: t.danger }),
    txt(1029, 248, '✕ execution deadline reached (60000ms)', { size: 13, weight: 600, fill: t.danger, mono: true, anchor: 'middle' }),

    // Track 2: With plugin
    box(48, 318, 1184, 144, { rx: 12, fill: t.surface, stroke: t.ptcBorder }),
    pill(68, 336, 170, 24, '安装 dsh-better-ptc 后', { fill: t.ptcSoft, stroke: t.ptcBorder, textFill: t.ptc, size: 12, weight: 600 }),
    txt(254, 348, '阻塞等待期间自动暂停计时，返回后继续享用剩余 57s 预算', { size: 13.5, fill: t.ink1 }),
    // Timeline bar 2
    box(68, 380, 150, 48, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(143, 404, '脚本准备 · 3s', { size: 13, weight: 500, fill: t.ink1, anchor: 'middle' }),
    box(224, 380, 560, 48, { rx: 8, fill: t.ptcSoft, stroke: t.ptcBorder }),
    txt(504, 404, '⏸ 计时已冻结：等待 90s（不计入 run_code 耗时预算）', { size: 13, weight: 600, fill: t.ptc, anchor: 'middle' }),
    box(790, 380, 234, 48, { rx: 8, fill: t.subtle, stroke: t.border }),
    txt(907, 404, '▶ 恢复计时 · 汇总 4s', { size: 13, weight: 500, fill: t.ink1, anchor: 'middle' }),
    box(1030, 380, 182, 48, { rx: 8, fill: t.successSoft, stroke: t.successBorder }),
    txt(1121, 404, '✓ 顺利完成（共耗 7s）', { size: 13, weight: 600, fill: t.success, anchor: 'middle' }),
  ].join('\n'))
}

// ── 2f. dsh-lazy-session-list ───────────────────────────────────────────────

function lazyHero(t) {
  const rightCard = [
    box(648, 44, 584, 332, { rx: 14, fill: t.surface, stroke: t.border }),
    txt(674, 78, '真实实例样本实测（1,272 个会话）', { size: 14, weight: 600, fill: t.ink3 }),
    // Big stat pair
    box(674, 108, 256, 130, { rx: 12, fill: t.lazySoft, stroke: t.lazyBorder }),
    txt(694, 144, '列表响应体积缩减', { size: 13, weight: 600, fill: t.lazy }),
    txt(694, 194, '-92.3%', { size: 42, weight: 700, fill: t.lazy }),
    txt(694, 224, '9.33 MB → 0.72 MB（解压 JSON）', { size: 12, fill: t.ink2 }),

    box(946, 108, 260, 130, { rx: 12, fill: t.subtle, stroke: t.border }),
    txt(966, 144, '默认保留 4 个原生索引键', { size: 13, weight: 600, fill: t.ink1 }),
    txt(966, 174, 'title · sessionListMetadata', { size: 12, fill: t.ink2, mono: true }),
    txt(966, 196, 'subagentCatalog · agentPreset', { size: 12, fill: t.ink2, mono: true }),
    txt(966, 224, '其余所有字段打开会话时按需加载', { size: 12, fill: t.ink3 }),

    box(674, 254, 532, 96, { rx: 10, fill: t.subtle, stroke: t.border }),
    txt(692, 282, '自带 UI 设置页 · 勾选开关即刻热更新', { size: 14.5, weight: 600, fill: t.ink1 }),
    txt(692, 310, '在 DSH 插件设置页直接勾选原生索引或增删自定义保留键，保存即对下次列表生效。', { size: 12.5, fill: t.ink2 }),
    txt(692, 332, '独立宿主插件（不绑定 Better DSH）· 完整保留原生授权与权限隔离', { size: 12.5, fill: t.ink3 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-lazy-session-list',
    title: '会话再多，侧栏列表照样轻盈秒开',
    tagline: '列表只留核心索引，详情打开会话时按需加载，支持 UI 热配置。',
    accent: t.lazy, soft: t.lazySoft, border: t.lazyBorder,
    cmd: 'dsh plugin add github:omdsh-dev/dsh-lazy-session-list',
    rightCard,
  })
}

function lazyComparison(t) {
  return svgDoc(1280, 540, 'dsh-lazy-session-list 按需加载流程与实测体积对比', '展示列表只保留索引键、打开单会话按需加载的流程，以及 1,272 个会话样本 92.3% 的体积缩减对比。', t, [
    headerBlock(t, 'LAZY LOADING & MEASURED IMPACT', t.lazy, '列表只拉轻量索引，点开会话再取完整详情', '独立于任意插件组合，不猜测第三方字段——未知与未来新增的 projection 默认全部延迟加载'),
    // Top 3-step flow
    box(48, 158, 366, 134, { rx: 12, fill: t.surface, stroke: t.lazyBorder }),
    pill(66, 176, 134, 24, '01 · 浏览会话列表', { fill: t.lazySoft, stroke: t.lazyBorder, textFill: t.lazy, size: 12, weight: 600 }),
    txt(66, 220, 'POST /api/session/list', { size: 15, weight: 600, fill: t.ink1, mono: true }),
    txt(66, 248, '仅保留白名单里的索引键（默认 4 个）', { size: 13, fill: t.ink2 }),
    txt(66, 270, '不向列表内每个会话扇出详情请求', { size: 12.5, fill: t.ink3 }),

    `  <line x1="414" y1="225" x2="450" y2="225" stroke="${t.lazy}" stroke-width="1.5" marker-end="url(#arrBrand)"/>`,

    box(456, 158, 366, 134, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(474, 176, 134, 24, '02 · 点开单个会话', { fill: t.subtle, stroke: t.border, textFill: t.ink1, size: 12, weight: 600 }),
    txt(474, 220, '原生接口按需补齐', { size: 15.5, weight: 600, fill: t.ink1 }),
    txt(474, 248, '由宿主原生 history baseline 或单会话', { size: 13, fill: t.ink2 }),
    txt(474, 270, 'session/projections 提供全部完整字段', { size: 12.5, fill: t.ink3 }),

    `  <line x1="822" y1="225" x2="858" y2="225" stroke="${t.lazy}" stroke-width="1.5" marker-end="url(#arrBrand)"/>`,

    box(864, 158, 368, 134, { rx: 12, fill: t.surface, stroke: t.border }),
    pill(882, 176, 146, 24, '03 · UI 设置页热更新', { fill: t.successSoft, stroke: t.successBorder, textFill: t.success, size: 12, weight: 600 }),
    txt(882, 220, '随时增删保留键', { size: 15.5, weight: 600, fill: t.ink1 }),
    txt(882, 248, '勾选原生键或添加自定义索引键，', { size: 13, fill: t.ink2 }),
    txt(882, 270, '保存后对下次列表请求即时生效，无需重启', { size: 12.5, fill: t.ink3 }),

    // Bottom real payload comparison chart
    box(48, 316, 1184, 192, { rx: 12, fill: t.surface, stroke: t.border }),
    txt(72, 348, '真实实例列表响应体积对比（1,272 个会话样本，隔离重放默认策略）', { size: 15.5, weight: 600, fill: t.ink1 }),
    pill(1058, 335, 150, 26, '解压 JSON -92.3%', { fill: t.successSoft, stroke: t.successBorder, textFill: t.success, size: 12, weight: 600 }),

    // Bar 1: Before
    txt(72, 396, '未启用插件（全量返回）', { size: 13.5, weight: 500, fill: t.ink2 }),
    box(254, 380, 770, 32, { rx: 6, fill: t.dangerSoft, stroke: t.dangerBorder }),
    txt(1040, 396, '9.33 MB（9,329,237 字节）', { size: 13.5, weight: 600, fill: t.danger }),

    // Bar 2: After (7.7% of 770 ≈ 60px)
    txt(72, 444, '启用默认 4 键索引', { size: 13.5, weight: 600, fill: t.ink1 }),
    box(254, 428, 770, 32, { rx: 6, fill: t.subtle, stroke: t.border }),
    box(254, 428, 60, 32, { rx: 6, fill: t.lazy }),
    txt(328, 444, '0.72 MB（715,991 字节）', { size: 13.5, weight: 600, fill: t.lazy }),

    txt(72, 486, '另在 2,700 个会话的 DSH 实例上实测：列表 projection 键从 17 个缩至 4 个，解压 JSON 从 4.00 MB 降至 1.48 MB（-63%）；实际收益随会话数与插件数变化。', { size: 12, fill: t.ink3 }),
  ].join('\n'))
}

// ── Manifest of all generated assets & stale files to clean up ──────────────

const ASSETS = [
  // Root: dsh-better-dsh
  ['docs/assets/hero', rootHero],
  ['docs/assets/workflow', rootWorkflow],
  ['docs/assets/capabilities', rootCapabilities],
  ['docs/assets/settings', rootSettings],
  // Subpackages
  ['packages/dsh-better-goal/docs/assets/hero', goalHero],
  ['packages/dsh-better-goal/docs/assets/lifecycle', goalLifecycle],
  ['packages/dsh-better-subagent/docs/assets/hero', subagentHero],
  ['packages/dsh-better-subagent/docs/assets/routing', subagentRouting],
  ['packages/dsh-better-compact/docs/assets/hero', compactHero],
  ['packages/dsh-better-compact/docs/assets/modes', compactModes],
  ['packages/dsh-better-ask-user/docs/assets/hero', askUserHero],
  ['packages/dsh-better-ask-user/docs/assets/flow', askUserFlow],
  ['packages/dsh-better-ptc/docs/assets/hero', ptcHero],
  ['packages/dsh-better-ptc/docs/assets/exemption', ptcExemption],
  ['packages/dsh-lazy-session-list/docs/assets/hero', lazyHero],
  ['packages/dsh-lazy-session-list/docs/assets/comparison', lazyComparison],
]

const STALE = [
  'docs/assets/quickstart-light.svg',
  'docs/assets/quickstart-dark.svg',
  'docs/assets/architecture-light.svg',
  'docs/assets/architecture-dark.svg',
  'docs/assets/plugins-light.svg',
  'docs/assets/plugins-dark.svg',
  'packages/dsh-better-goal/docs/assets/banner-light.svg',
  'packages/dsh-better-goal/docs/assets/banner-dark.svg',
  'packages/dsh-better-goal/docs/assets/ownership-light.svg',
  'packages/dsh-better-goal/docs/assets/ownership-dark.svg',
  'packages/dsh-better-subagent/docs/assets/banner-light.svg',
  'packages/dsh-better-subagent/docs/assets/banner-dark.svg',
  'packages/dsh-better-subagent/docs/assets/ownership-light.svg',
  'packages/dsh-better-subagent/docs/assets/ownership-dark.svg',
  'packages/dsh-better-compact/docs/assets/banner-light.svg',
  'packages/dsh-better-compact/docs/assets/banner-dark.svg',
  'packages/dsh-better-compact/docs/assets/ownership-light.svg',
  'packages/dsh-better-compact/docs/assets/ownership-dark.svg',
  'packages/dsh-better-ask-user/docs/assets/banner-light.svg',
  'packages/dsh-better-ask-user/docs/assets/banner-dark.svg',
  'packages/dsh-better-ask-user/docs/assets/ownership-light.svg',
  'packages/dsh-better-ask-user/docs/assets/ownership-dark.svg',
  'packages/dsh-better-ptc/docs/assets/banner-light.svg',
  'packages/dsh-better-ptc/docs/assets/banner-dark.svg',
  'packages/dsh-better-ptc/docs/assets/ownership-light.svg',
  'packages/dsh-better-ptc/docs/assets/ownership-dark.svg',
  'packages/dsh-lazy-session-list/docs/assets/loading-flow.svg',
  'packages/dsh-lazy-session-list/docs/assets/payload-comparison.svg',
]

for (const rel of STALE) {
  await rm(join(ROOT, rel), { force: true })
}

let count = 0
for (const [base, render] of ASSETS) {
  for (const mode of ['light', 'dark']) {
    const outPath = join(ROOT, `${base}-${mode}.svg`)
    await mkdir(dirname(outPath), { recursive: true })
    await writeFile(outPath, render(THEMES[mode]), 'utf8')
    count += 1
  }
}

console.log(`Generated ${count} SVGs across 7 repositories and removed ${STALE.length} stale assets.`)
