/**
 * Modern minimalist Light & Dark SVG generator for Better DSH and all 6
 * subpackage repositories.
 *
 * Visual language:
 * - Gallery-clean monochrome canvas (white / obsidian zinc) + surgical accent
 * - Crisp custom 24x24 Lucide-style vector icons (1.75px stroke, rounded caps)
 * - Generous whitespace, bold typography, visual-first storytelling (no PPT text walls)
 * - 1120px viewBox width so text scales cleanly on GitHub (~830px column) and npm
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))

const SANS = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', Inter, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', sans-serif"
const MONO = "'SF Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"

const THEMES = {
  light: {
    bg: '#FFFFFF',
    bgSubtle: '#F6F7F9',
    bgMuted: '#EFEFF3',
    surface: '#FFFFFF',
    border: '#E4E6EC',
    borderSubtle: '#ECEEF2',
    borderStrong: '#CFD4DE',
    ink1: '#111318',
    ink2: '#4B5160',
    ink3: '#6E7485',
    ink4: '#9AA0AE',
    shadow: 'rgba(17, 19, 24, 0.055)',
    codeBg: '#17181B',
    codeText: '#ECEEF2',
    codeAccent: '#7AAAFF',
    codeDim: '#7C8292',
    brand: '#4176E6',
    brandSoft: '#EEF4FF',
    brandRing: '#C2D6FC',
    goal: '#059669',
    goalSoft: '#ECFDF5',
    goalRing: '#A7F3D0',
    subagent: '#6D28D9',
    subagentSoft: '#F5F3FF',
    subagentRing: '#DDD6FE',
    compact: '#D97706',
    compactSoft: '#FFFBEB',
    compactRing: '#FDE68A',
    ask: '#4176E6',
    askSoft: '#EEF4FF',
    askRing: '#C2D6FC',
    ptc: '#0891B2',
    ptcSoft: '#ECFEFF',
    ptcRing: '#A5F3FC',
    lazy: '#4176E6',
    lazySoft: '#EEF4FF',
    lazyRing: '#C2D6FC',
    danger: '#DC2626',
    dangerSoft: '#FEF2F2',
    dangerRing: '#FECACA',
    success: '#059669',
    successSoft: '#ECFDF5',
    successRing: '#A7F3D0',
  },
  dark: {
    bg: '#111214',
    bgSubtle: '#17181B',
    bgMuted: '#1E2024',
    surface: '#17181B',
    border: '#2A2D34',
    borderSubtle: '#22252B',
    borderStrong: '#4A4F5C',
    ink1: '#ECEEF2',
    ink2: '#B0B5C2',
    ink3: '#878D9C',
    ink4: '#606674',
    shadow: 'rgba(0, 0, 0, 0.36)',
    codeBg: '#0D0E10',
    codeText: '#E4E6EB',
    codeAccent: '#7AAAFF',
    codeDim: '#737988',
    brand: '#7AAAFF',
    brandSoft: '#152238',
    brandRing: '#284574',
    goal: '#34D399',
    goalSoft: '#0D261F',
    goalRing: '#175440',
    subagent: '#A78BFA',
    subagentSoft: '#1E1633',
    subagentRing: '#3D2B73',
    compact: '#FBBF24',
    compactSoft: '#291E0B',
    compactRing: '#5E4213',
    ask: '#7AAAFF',
    askSoft: '#152238',
    askRing: '#284574',
    ptc: '#22D3EE',
    ptcSoft: '#0B242B',
    ptcRing: '#165260',
    lazy: '#7AAAFF',
    lazySoft: '#152238',
    lazyRing: '#284574',
    danger: '#FB7185',
    dangerSoft: '#2B131A',
    dangerRing: '#612031',
    success: '#34D399',
    successSoft: '#0D261F',
    successRing: '#175440',
  },
}

const esc = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

function doc(w, h, title, desc, t, body) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc">`,
    `  <title id="title">${esc(title)}</title>`,
    `  <desc id="desc">${esc(desc)}</desc>`,
    `  <defs>`,
    `    <filter id="cardShadow" x="-8%" y="-8%" width="116%" height="122%">`,
    `      <feDropShadow dx="0" dy="6" stdDeviation="12" flood-color="${t.shadow}"/>`,
    `    </filter>`,
    `    <filter id="softShadow" x="-6%" y="-6%" width="112%" height="118%">`,
    `      <feDropShadow dx="0" dy="2" stdDeviation="5" flood-color="${t.shadow}"/>`,
    `    </filter>`,
    `    <marker id="arrowMuted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1,2 L8,5 L1,8" fill="none" stroke="${t.borderStrong}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>`,
    `    <marker id="arrowAccent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1,2 L8,5 L1,8" fill="none" stroke="${t.brand}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>`,
    `    <marker id="arrowGoal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1,2 L8,5 L1,8" fill="none" stroke="${t.goal}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>`,
    `    <marker id="arrowSub" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1,2 L8,5 L1,8" fill="none" stroke="${t.subagent}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>`,
    `  </defs>`,
    `  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="20" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>`,
    body,
    `</svg>`,
    '',
  ].join('\n')
}

function text(x, y, str, { size = 14, weight = 400, fill, mono = false, anchor = 'start', spacing = 0 } = {}) {
  const ls = spacing ? ` letter-spacing="${spacing}"` : ''
  return `  <text x="${x}" y="${y}" font-family="${mono ? MONO : SANS}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" dominant-baseline="central"${ls}>${esc(str)}</text>`
}

function rect(x, y, w, h, { rx = 12, fill, stroke, sw = 1, filter } = {}) {
  const s = stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''
  const f = filter ? ` filter="url(#${filter})"` : ''
  return `  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${s}${f}/>`
}

function pill(x, y, w, h, label, { fill, stroke, textFill, size = 12, weight = 500, mono = false, dot } = {}) {
  const parts = [rect(x, y, w, h, { rx: h / 2, fill, stroke })]
  if (dot) {
    parts.push(`  <circle cx="${x + 13}" cy="${y + h / 2}" r="3.5" fill="${dot}"/>`)
    parts.push(text(x + 24, y + h / 2, label, { size, weight, fill: textFill, mono }))
  } else {
    parts.push(text(x + w / 2, y + h / 2, label, { size, weight, fill: textFill, mono, anchor: 'middle' }))
  }
  return parts.join('\n')
}

// Clean 24x24 Lucide-style vector icon library, rendered at (x, y) with given size & color
const ICONS = {
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  branch: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M6 8.5v7"/><path d="M18 10.5c0 4-3.5 5-9.5 5"/>',
  layers: '<path d="M12 3L3 8l9 5 9-5-9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17.5l9 4.5 9-4.5"/>',
  message: '<path d="M21 14a2 2 0 0 1-2 2H8l-5 4V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8.5 9.5h7"/><path d="M8.5 12.5h4.5"/>',
  pauseTimer: '<circle cx="12" cy="13" r="8"/><path d="M10 2h4"/><path d="M10 10.5v5"/><path d="M14 10.5v5"/>',
  zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z"/><path d="M9.5 12l1.8 1.8 3.7-3.8"/>',
  sliders: '<path d="M4 7h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><path d="M4 17h16"/><circle cx="15" cy="17" r="2" fill="currentColor"/>',
  terminal: '<path d="M5 7l5 5-5 5"/><path d="M12 17h7"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-4 4-2.5-2.5L3 19"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/>',
  sparkles: '<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  list: '<path d="M8 6h12"/><path d="M8 12h12"/><path d="M8 18h12"/><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18"/><path d="M9 21V9"/>',
  expand: '<path d="M15 3h6v6"/><path d="M21 3l-7 7"/><path d="M9 21H3v-6"/><path d="M3 21l7-7"/>',
  columns: '<rect x="3" y="4" width="7.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="7.5" height="16" rx="1.5"/>',
}

function icon(name, x, y, size, color) {
  const scale = (size / 24).toFixed(3)
  return `  <g transform="translate(${x},${y}) scale(${scale})" fill="none" stroke="${color}" color="${color}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`
}

function iconBadge(name, x, y, boxSize, color, softBg, ringColor) {
  const icSize = Math.round(boxSize * 0.52)
  const off = Math.round((boxSize - icSize) / 2)
  return [
    rect(x, y, boxSize, boxSize, { rx: Math.round(boxSize * 0.28), fill: softBg, stroke: ringColor }),
    icon(name, x + off, y + off, icSize, color),
  ].join('\n')
}

function toggleSwitch(x, y, on, t, accent) {
  const bg = on ? (accent ?? t.brand) : t.bgMuted
  const border = on ? (accent ?? t.brand) : t.borderStrong
  const cx = on ? x + 26 : x + 10
  return [
    rect(x, y, 36, 20, { rx: 10, fill: bg, stroke: border }),
    `  <circle cx="${cx}" cy="${y + 10}" r="7" fill="#FFFFFF"/>`,
  ].join('\n')
}

function cmdPill(x, y, maxW, command, t) {
  const size = command.length > 52 ? 11.5 : 12.5
  const autoW = Math.min(maxW, Math.max(248, Math.round(command.length * (size * 0.62) + 58)))
  return [
    rect(x, y, autoW, 40, { rx: 10, fill: t.codeBg, stroke: t.border }),
    text(x + 16, y + 20, '$', { size, weight: 600, fill: t.codeDim, mono: true }),
    text(x + 31, y + 20, command, { size, weight: 500, fill: t.codeText, mono: true }),
  ].join('\n')
}

function sectionHeader(t, eyebrow, title, subtitle) {
  return [
    text(56, 44, eyebrow, { size: 11.5, weight: 600, fill: t.ink3, mono: true, spacing: 1.4 }),
    text(56, 76, title, { size: 26, weight: 700, fill: t.ink1, spacing: -0.4 }),
    subtitle ? text(56, 108, subtitle, { size: 14.5, fill: t.ink2 }) : '',
  ].join('\n')
}

// ── 1. Root: dsh-better-dsh ─────────────────────────────────────────────────

function rootHero(t) {
  const modules = [
    { ic: 'target', name: 'Goal', desc: '长期目标跨轮推进与随时刹车', tag: '跨轮续跑', color: t.goal, soft: t.goalSoft, ring: t.goalRing },
    { ic: 'branch', name: 'Subagent', desc: 'Codex / Claude CLI 分档委派', tag: '多模型', color: t.subagent, soft: t.subagentSoft, ring: t.subagentRing },
    { ic: 'layers', name: 'Compact', desc: '6 种模式 · 默认 handoff 保缓存', tag: '保 KV 缓存', color: t.compact, soft: t.compactSoft, ring: t.compactRing },
    { ic: 'message', name: 'Ask User', desc: 'HTML 原型工作台与输入自动续期', tag: '可视化审批', color: t.ask, soft: t.askSoft, ring: t.askRing },
    { ic: 'pauseTimer', name: 'PTC', desc: '阻塞等待期间自动冻结计时', tag: '零超时', color: t.ptc, soft: t.ptcSoft, ring: t.ptcRing },
  ]

  const listSvg = modules.map((m, i) => {
    const y = 84 + i * 58
    const sep = i > 0 ? `  <line x1="612" y1="${y}" x2="1040" y2="${y}" stroke="${t.borderSubtle}" stroke-width="1"/>` : ''
    const tagW = m.tag.length > 4 ? 86 : 76
    return [
      sep,
      iconBadge(m.ic, 612, y + 12, 34, m.color, m.soft, m.ring),
      text(660, y + 22, m.name, { size: 14.5, weight: 600, fill: t.ink1 }),
      text(660, y + 41, m.desc, { size: 12.5, fill: t.ink2 }),
      pill(1040 - tagW, y + 17, tagW, 24, m.tag, { fill: t.bgMuted, stroke: t.borderSubtle, textFill: t.ink2, size: 11.5 }),
    ].join('\n')
  }).join('\n')

  return doc(1120, 440, 'Better DSH — DeepSeek Harness 增强插件套件', '装一次，让 DeepSeek Harness 扛得住长任务工程开发。', t, [
    // Left Hero Lockup
    pill(56, 52, 194, 28, 'DEEPSEEK HARNESS SUITE', { fill: t.brandSoft, stroke: t.brandRing, textFill: t.brand, size: 11, weight: 600, mono: true, dot: t.brand }),
    text(56, 126, 'Better DSH', { size: 48, weight: 700, fill: t.ink1, spacing: -1.2 }),
    text(56, 180, '让 DSH 真正扛得住长任务工程开发', { size: 20, weight: 600, fill: t.ink1 }),
    text(56, 214, '五个独立增强插件 · 两套工程预设 · 统一集成设置台', { size: 14.5, fill: t.ink2 }),
    cmdPill(56, 266, 476, 'dsh plugin add dsh-better-dsh', t),
    text(56, 342, 'DSH 0.3.x  ·  Apache-2.0  ·  推荐整套安装，也支持按需单装', { size: 12.5, fill: t.ink3 }),

    // Right sleek floating module stack
    rect(588, 44, 476, 352, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),
    text(612, 66, '开箱即得的 5 项核心增强', { size: 12, weight: 600, fill: t.ink3 }),
    listSvg,
  ].join('\n'))
}

function rootCapabilities(t) {
  const rows = [
    { ic: 'target', name: 'Goal', before: '每轮手动催进度，关页面就断', after: '持久化自动推进，随时暂停改向', color: t.goal, soft: t.goalSoft, ring: t.goalRing },
    { ic: 'branch', name: 'Subagent', before: '所有子任务挤在同一个模型', after: 'fast / quality 分档 + Codex / Claude CLI', color: t.subagent, soft: t.subagentSoft, ring: t.subagentRing },
    { ic: 'layers', name: 'Compact', before: '压缩像黑盒，一压就丢 KV 缓存', after: '默认 handoff 保缓存 · 6 种模式 + 拖拽预算条', color: t.compact, soft: t.compactSoft, ring: t.compactRing },
    { ic: 'message', name: 'Ask User', before: '写一半超时，纯文字难比对方案', after: 'HTML 原型工作台 + 输入续期 + 审批保底', color: t.ask, soft: t.askSoft, ring: t.askRing },
    { ic: 'pauseTimer', name: 'PTC', before: '脚本等子代理或等人直接耗超时', after: '阻塞等待冻结计时，普通调用照常限流', color: t.ptc, soft: t.ptcSoft, ring: t.ptcRing },
  ]

  const rowsSvg = rows.map((r, i) => {
    const y = 166 + i * 56
    const sep = i > 0 ? `  <line x1="56" y1="${y}" x2="1064" y2="${y}" stroke="${t.borderSubtle}" stroke-width="1"/>` : ''
    return [
      sep,
      iconBadge(r.ic, 64, y + 12, 32, r.color, r.soft, r.ring),
      text(108, y + 28, r.name, { size: 14.5, weight: 600, fill: t.ink1 }),
      icon('x', 228, y + 21, 14, t.ink4),
      text(250, y + 28, r.before, { size: 13.5, fill: t.ink3 }),
      `  <line x1="504" y1="${y + 28}" x2="540" y2="${y + 28}" stroke="${t.borderStrong}" stroke-width="1.5" marker-end="url(#arrowMuted)"/>`,
      icon('check', 572, y + 20, 15, r.color),
      text(596, y + 28, r.after, { size: 14, weight: 500, fill: t.ink1 }),
    ].join('\n')
  }).join('\n')

  return doc(1120, 476, 'Better DSH 痛点与体验对比', '对比安装 Better DSH 前后的五项高频工程体验差异。', t, [
    sectionHeader(t, 'BEFORE  →  AFTER', '直击日常工程开发痛点', '每项能力均由独立插件承接，可整套安装，也可按需单装'),
    // Subtle split column highlight behind After column
    rect(554, 134, 510, 312, { rx: 14, fill: t.bgSubtle, stroke: t.borderSubtle }),
    text(250, 150, '默认痛点', { size: 12, weight: 600, fill: t.ink3 }),
    text(596, 150, '安装 Better DSH 后', { size: 12, weight: 600, fill: t.brand }),
    rowsSvg,
  ].join('\n'))
}

function rootWorkflow(t) {
  const nodes = [
    { num: '01', ic: 'target', title: '下达目标', sub: '/goal 跨轮推进', color: t.goal, soft: t.goalSoft, ring: t.goalRing },
    { num: '02', ic: 'branch', title: '分档委派', sub: 'CLI 子代理协同', color: t.subagent, soft: t.subagentSoft, ring: t.subagentRing },
    { num: '03', ic: 'pauseTimer', title: '等待免超时', sub: '冻结 run_code 计时', color: t.ptc, soft: t.ptcSoft, ring: t.ptcRing },
    { num: '04', ic: 'message', title: '关键拍板', sub: '卡片续期 · 守审批', color: t.ask, soft: t.askSoft, ring: t.askRing },
    { num: '05', ic: 'layers', title: '轻装续跑', sub: '交接摘要 · 保 KV 缓存', color: t.compact, soft: t.compactSoft, ring: t.compactRing },
  ]

  const xs = [132, 346, 560, 774, 988]
  const arrows = [0, 1, 2, 3].map((i) =>
    `  <line x1="${xs[i] + 90}" y1="239" x2="${xs[i + 1] - 92}" y2="239" stroke="${t.borderStrong}" stroke-width="1.6" marker-end="url(#arrowMuted)"/>`
  ).join('\n')

  const nodeSvg = nodes.map((n, i) => {
    const cx = xs[i]
    return [
      rect(cx - 86, 150, 172, 178, { rx: 16, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
      text(cx, 172, n.num, { size: 11.5, weight: 600, fill: t.ink3, mono: true, anchor: 'middle' }),
      iconBadge(n.ic, cx - 22, 192, 44, n.color, n.soft, n.ring),
      text(cx, 264, n.title, { size: 15.5, weight: 600, fill: t.ink1, anchor: 'middle' }),
      text(cx, 290, n.sub, { size: 12.5, fill: t.ink2, anchor: 'middle' }),
    ].join('\n')
  }).join('\n')

  return doc(1120, 412, 'Better DSH 五插件全链路接力工作流', '五个插件在一次复杂长程工程任务中的顺畅接力。', t, [
    sectionHeader(t, 'WORKFLOW', '一次长任务，五个插件无缝接力', '从下达目标到最终交付，全程无需人工盯梢'),
    nodeSvg,
    arrows,
    rect(56, 350, 1008, 38, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    icon('shield', 72, 361, 16, t.brand),
    text(98, 369, '内置工程预设（eng-ptc / eng）与限时后台任务退出守卫，防止测试或构建尚未跑完就被提前收尾', { size: 13, fill: t.ink2 }),
  ].join('\n'))
}

function rootSettings(t) {
  const nav = [
    { ic: 'sliders', label: 'Core', active: false },
    { ic: 'branch', label: 'Subagents', active: true },
    { ic: 'layers', label: 'Compaction', active: false },
    { ic: 'target', label: 'Goals', active: false },
    { ic: 'message', label: 'Questions', active: false },
  ]
  const navSvg = nav.map((n, i) => {
    const y = 194 + i * 38
    return [
      n.active ? rect(72, y, 174, 32, { rx: 8, fill: t.bgMuted }) : '',
      icon(n.ic, 86, y + 8, 15, n.active ? t.ink1 : t.ink3),
      text(110, y + 16, n.label, { size: 13.5, weight: n.active ? 600 : 400, fill: n.active ? t.ink1 : t.ink2 }),
    ].join('\n')
  }).join('\n')

  const rows = [
    { title: '运行中子代理退出守卫', desc: '存在活跃子代理时阻止提前结束回合', on: true, tag: '即时生效' },
    { title: 'Codex CLI 后端', desc: '按需开启可续接的外部代码子代理', on: true, tag: '即时生效' },
    { title: '模型分档路由（fast / quality）', desc: '按任务复杂度自动分流模型', on: true, tag: '即时生效' },
  ]
  const rowsSvg = rows.map((r, i) => {
    const y = 196 + i * 62
    return [
      i > 0 ? `  <line x1="294" y1="${y}" x2="1032" y2="${y}" stroke="${t.borderSubtle}" stroke-width="1"/>` : '',
      text(294, y + 20, r.title, { size: 14, weight: 600, fill: t.ink1 }),
      pill(516, y + 10, 68, 20, r.tag, { fill: t.successSoft, stroke: t.successRing, textFill: t.success, size: 11, weight: 600 }),
      text(294, y + 42, r.desc, { size: 12.5, fill: t.ink2 }),
      toggleSwitch(994, y + 20, r.on, t, t.brand),
    ].join('\n')
  }).join('\n')

  return doc(1120, 456, 'Better DSH 统一集成设置台', '在一个面板内集中配置五个插件，复用原生设置组件，写回同一份 profile。', t, [
    sectionHeader(t, 'INTEGRATED SETTINGS', '一个面板，统管全部五个模块', '切页自动保留草稿，直接写回当前 profile，不产生第二份配置'),
    rect(56, 138, 1008, 286, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),
    // Header bar
    text(80, 164, 'Better DSH  ·  集成设置', { size: 13.5, weight: 600, fill: t.ink1 }),
    text(1032, 164, '复用子插件原生配置 · 单一事实源', { size: 12, fill: t.ink3, anchor: 'end' }),
    `  <line x1="56" y1="184" x2="1064" y2="184" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    `  <line x1="262" y1="184" x2="262" y2="424" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    navSvg,
    rowsSvg,
    // Minimal sticky footer
    `  <line x1="262" y1="378" x2="1064" y2="378" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    `  <circle cx="298" cy="401" r="3.5" fill="${t.brand}"/>`,
    text(310, 401, '1 项未保存更改', { size: 12.5, fill: t.ink2 }),
    rect(888, 387, 68, 28, { rx: 7, fill: t.surface, stroke: t.borderStrong }),
    text(922, 401, '放弃', { size: 12.5, weight: 500, fill: t.ink2, anchor: 'middle' }),
    rect(964, 387, 72, 28, { rx: 7, fill: t.ink1 }),
    text(1000, 401, '保存', { size: 12.5, weight: 600, fill: t.bg, anchor: 'middle' }),
  ].join('\n'))
}

// ── 2. Subpackage Hero Template ─────────────────────────────────────────────

function subHero(t, { pkg, ic, title, sub, accent, soft, ring, cmd, footerNote, rightVisual }) {
  const note = footerNote ?? 'DSH 0.3.x  ·  Apache-2.0  ·  Better DSH 套装成员（推荐整套安装）'
  return doc(1120, 380, `${pkg} — ${title}`, sub, t, [
    iconBadge(ic, 56, 48, 38, accent, soft, ring),
    text(108, 67, pkg, { size: 15, weight: 600, fill: t.ink2, mono: true }),
    text(56, 134, title, { size: 32, weight: 700, fill: t.ink1, spacing: -0.6 }),
    text(56, 178, sub, { size: 15, fill: t.ink2 }),
    cmdPill(56, 228, 496, cmd, t),
    text(56, 304, note, { size: 12.5, fill: t.ink3 }),
    rightVisual,
  ].join('\n'))
}

// ── 2a. dsh-better-goal ─────────────────────────────────────────────────────

function goalHero(t) {
  const rightVisual = [
    rect(588, 44, 476, 292, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),
    // Minimal GoalBar UI mockup
    pill(614, 70, 86, 24, '推进中', { fill: t.goalSoft, stroke: t.goalRing, textFill: t.goal, dot: t.goal, size: 11.5, weight: 600 }),
    text(712, 82, '第 4 轮  ·  agent 模式', { size: 12.5, fill: t.ink3, mono: true }),
    rect(928, 68, 52, 26, { rx: 7, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(954, 81, '暂停', { size: 12, weight: 500, fill: t.ink2, anchor: 'middle' }),
    rect(988, 68, 52, 26, { rx: 7, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(1014, 81, '编辑', { size: 12, weight: 500, fill: t.ink2, anchor: 'middle' }),
    text(614, 132, '迁移 packages/foo 到新 API', { size: 17, weight: 600, fill: t.ink1 }),
    text(614, 158, '验收标准：pnpm test 全绿，无类型报错', { size: 13.5, fill: t.ink2 }),
    // Clean progress track
    rect(614, 192, 426, 6, { rx: 3, fill: t.bgMuted }),
    rect(614, 192, 276, 6, { rx: 3, fill: t.goal }),
    `  <line x1="614" y1="226" x2="1040" y2="226" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    // 3 minimal stat columns evenly spread across 614..1040
    text(614, 256, '1 个工具', { size: 15, weight: 600, fill: t.ink1 }),
    text(614, 280, '5 个清晰动作', { size: 12, fill: t.ink3 }),
    text(766, 256, '防空转', { size: 15, weight: 600, fill: t.ink1 }),
    text(766, 280, '先等子代理与 job', { size: 12, fill: t.ink3 }),
    text(928, 256, '可恢复', { size: 15, weight: 600, fill: t.ink1 }),
    text(928, 280, '重启需显式 resume', { size: 12, fill: t.ink3 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-goal',
    ic: 'target',
    title: '自主推进，随时刹车',
    sub: '持久化长期目标：自动跨轮续跑、不空转、重开不偷跑。',
    accent: t.goal, soft: t.goalSoft, ring: t.goalRing,
    cmd: 'dsh plugin add dsh-better-goal',
    rightVisual,
  })
}

function goalLifecycle(t) {
  const steps = [
    { x: 56, num: '01', title: '下达目标', sub: '/goal 或 goal set', active: true },
    { x: 316, num: '02', title: '执行本轮', sub: '改代码 · 跑测试 · 派子代理', active: false },
    { x: 576, num: '03', title: '边界守卫', sub: '等子代理与后台 job · 防空转', active: false },
    { x: 836, num: '04', title: '自动续跑', sub: '空闲边界无缝排入下一轮', active: true },
  ]

  const cards = steps.map((s, i) => {
    const arrow = i < 3
      ? `  <line x1="${s.x + 228}" y1="212" x2="${s.x + 254}" y2="212" stroke="${t.goal}" stroke-width="1.6" marker-end="url(#arrowGoal)"/>`
      : ''
    return [
      rect(s.x, 152, 228, 120, { rx: 14, fill: t.surface, stroke: s.active ? t.goalRing : t.border, filter: 'softShadow' }),
      text(s.x + 20, 178, s.num, { size: 11.5, weight: 600, fill: s.active ? t.goal : t.ink3, mono: true }),
      text(s.x + 20, 210, s.title, { size: 16.5, weight: 600, fill: t.ink1 }),
      text(s.x + 20, 240, s.sub, { size: 12.5, fill: t.ink2 }),
      arrow,
    ].join('\n')
  }).join('\n')

  return doc(1120, 424, 'dsh-better-goal 跨轮推进闭环', '展示目标创建、执行、等待守卫与自动续跑的完整闭环。', t, [
    sectionHeader(t, 'CONTINUATION LOOP', '自主推进，但不盲目空转', '在会话空闲边界自动衔接下一轮，遇到后台任务或人类指令立即礼让'),
    cards,
    // Clean return arc from 04 back to 02
    `  <path d="M950 272 V308 Q950 318 940 318 H440 Q430 318 430 308 V278" fill="none" stroke="${t.goal}" stroke-width="1.6" marker-end="url(#arrowGoal)"/>`,
    pill(614, 305, 152, 26, '未完成 · 自动下一轮', { fill: t.goalSoft, stroke: t.goalRing, textFill: t.goal, size: 11.5, weight: 600 }),
    // Minimal 3-item bottom exit strip evenly distributed across 56..1064
    rect(56, 352, 1008, 44, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    icon('pause', 84, 366, 15, t.ink2),
    text(108, 374, '随时 /goal pause 或 edit 介入', { size: 13, fill: t.ink2 }),
    `  <line x1="392" y1="364" x2="392" y2="384" stroke="${t.border}" stroke-width="1"/>`,
    icon('shield', 420, 366, 15, t.ink2),
    text(444, 374, '需人决策时模型主动 pause 说明', { size: 13, fill: t.ink2 }),
    `  <line x1="728" y1="364" x2="728" y2="384" stroke="${t.border}" stroke-width="1"/>`,
    icon('check', 756, 366, 15, t.goal),
    text(780, 374, '重启 / Fork 后需显式 resume 才继续', { size: 13, fill: t.ink2 }),
  ].join('\n'))
}

// ── 2b. dsh-better-subagent ─────────────────────────────────────────────────

function subagentHero(t) {
  const targets = [
    { y: 74, title: 'fast 分档', sub: '速查探索 · 降本提速', accent: t.brand, soft: t.brandSoft, ring: t.brandRing, ic: 'zap' },
    { y: 142, title: 'quality 分档', sub: '复杂排障 · 深度评审', accent: t.subagent, soft: t.subagentSoft, ring: t.subagentRing, ic: 'sparkles' },
    { y: 210, title: 'Codex CLI', sub: '可续接 · 沙箱权限可控', accent: t.subagent, soft: t.subagentSoft, ring: t.subagentRing, ic: 'terminal' },
    { y: 278, title: 'Claude CLI', sub: '可续接 · 独立权限档位', accent: t.subagent, soft: t.subagentSoft, ring: t.subagentRing, ic: 'terminal' },
  ]

  const curves = targets.map((tg) => {
    const midY = tg.y + 24
    return `  <path d="M726 196 C762 196, 762 ${midY}, 802 ${midY}" fill="none" stroke="${t.borderStrong}" stroke-width="1.5"/>`
  }).join('\n')

  const cards = targets.map((tg) => [
    rect(804, tg.y, 240, 48, { rx: 11, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
    iconBadge(tg.ic, 816, tg.y + 9, 30, tg.accent, tg.soft, tg.ring),
    text(858, tg.y + 18, tg.title, { size: 13.5, weight: 600, fill: t.ink1 }),
    text(858, tg.y + 35, tg.sub, { size: 11.5, fill: t.ink3 }),
  ].join('\n')).join('\n')

  const rightVisual = [
    rect(588, 44, 476, 292, { rx: 16, fill: t.bgSubtle, stroke: t.border }),
    curves,
    // Parent node with crisp anchor dot on right edge
    rect(610, 152, 116, 88, { rx: 14, fill: t.surface, stroke: t.subagentRing, filter: 'cardShadow' }),
    iconBadge('branch', 651, 166, 34, t.subagent, t.subagentSoft, t.subagentRing),
    text(668, 220, '主会话', { size: 13.5, weight: 600, fill: t.ink1, anchor: 'middle' }),
    `  <circle cx="726" cy="196" r="4" fill="${t.subagent}"/>`,
    cards,
  ].join('\n')

  return subHero(t, {
    pkg: '@oh-my-dsh/dsh-better-subagent',
    ic: 'branch',
    title: '多模型分档 + CLI 子代理',
    sub: '把 Codex / Claude CLI 接成可续接子代理，原生工具无缝路由。',
    accent: t.subagent, soft: t.subagentSoft, ring: t.subagentRing,
    cmd: 'dsh plugin add @oh-my-dsh/dsh-better-subagent',
    rightVisual,
  })
}

function subagentRouting(t) {
  return doc(1120, 424, 'dsh-better-subagent 委派路由与保障机制', '展示主会话如何路由到分档模型与可续接 CLI 后端，并获得 wait_agent 豁免与退出守卫。', t, [
    sectionHeader(t, 'ROUTING & GUARDRAILS', '不造第二套系统，直接增强原生子代理', '复用 subagent / send_message / wait_agent，全部配置热更新生效'),
    // Bezier links
    `  <path d="M296 258 C340 258, 340 202, 384 202" fill="none" stroke="${t.subagent}" stroke-width="1.6" marker-end="url(#arrowSub)"/>`,
    `  <path d="M296 258 C340 258, 340 318, 384 318" fill="none" stroke="${t.subagent}" stroke-width="1.6" marker-end="url(#arrowSub)"/>`,
    `  <path d="M724 202 C768 202, 768 258, 812 258" fill="none" stroke="${t.borderStrong}" stroke-width="1.5" marker-end="url(#arrowMuted)"/>`,
    `  <path d="M724 318 C768 318, 768 258, 812 258" fill="none" stroke="${t.borderStrong}" stroke-width="1.5" marker-end="url(#arrowMuted)"/>`,

    // Left: Parent Agent
    rect(56, 174, 240, 168, { rx: 14, fill: t.surface, stroke: t.subagentRing, filter: 'softShadow' }),
    iconBadge('branch', 76, 194, 34, t.subagent, t.subagentSoft, t.subagentRing),
    text(122, 211, '主会话 Agent', { size: 15.5, weight: 600, fill: t.ink1 }),
    text(76, 256, '自动注入委派纪律与可用目录', { size: 13, fill: t.ink2 }),
    text(76, 282, '按复杂度与工具需求发派任务', { size: 13, fill: t.ink2 }),
    pill(76, 304, 152, 22, '原生工具零学习成本', { fill: t.bgMuted, stroke: t.borderSubtle, textFill: t.ink2, size: 11 }),

    // Middle Top: Model Tiers
    rect(388, 148, 336, 108, { rx: 14, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
    iconBadge('sparkles', 408, 166, 32, t.brand, t.brandSoft, t.brandRing),
    text(452, 182, '模型分档（tiers）', { size: 15, weight: 600, fill: t.ink1 }),
    text(408, 220, 'fast 速查探索  ·  quality 深度攻坚', { size: 13, fill: t.ink2 }),
    text(408, 240, '未配置时自动沿用父会话路由', { size: 12, fill: t.ink3 }),

    // Middle Bottom: CLI Backends
    rect(388, 270, 336, 114, { rx: 14, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
    iconBadge('terminal', 408, 288, 32, t.subagent, t.subagentSoft, t.subagentRing),
    text(452, 304, 'Codex / Claude CLI 后端', { size: 15, weight: 600, fill: t.ink1 }),
    text(408, 342, '默认关闭，按需开启并设置最小权限档', { size: 13, fill: t.ink2 }),
    text(408, 362, '记住外部会话 ID，支持 send_message 续接', { size: 12, fill: t.ink3 }),

    // Right: Runtime Guardrails
    rect(816, 148, 248, 236, { rx: 14, fill: t.bgSubtle, stroke: t.border }),
    text(836, 178, '运行期协同保障', { size: 14.5, weight: 600, fill: t.ink1 }),
    `  <line x1="836" y1="198" x2="1044" y2="198" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    icon('pauseTimer', 836, 214, 16, t.ptc),
    text(862, 222, 'wait_agent PTC 豁免', { size: 13.5, weight: 600, fill: t.ink1 }),
    text(862, 244, '脚本内等待不消耗超时', { size: 12, fill: t.ink3 }),
    icon('shield', 836, 278, 16, t.subagent),
    text(862, 286, 'childExitGuard 守卫', { size: 13.5, weight: 600, fill: t.ink1 }),
    text(862, 308, '防止遗忘回收活跃子代理', { size: 12, fill: t.ink3 }),
    icon('sliders', 836, 340, 16, t.goal),
    text(862, 348, '全部开关热更新生效', { size: 13.5, weight: 600, fill: t.ink1 }),
    text(862, 368, '保存即生效，无需重载 profile', { size: 12, fill: t.ink3 }),
  ].join('\n'))
}

// ── 2c. dsh-better-compact ──────────────────────────────────────────────────

function compactHero(t) {
  const rightVisual = [
    rect(588, 44, 476, 292, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),
    text(614, 76, '上下文容量预算（支持拖拽调节）', { size: 13.5, weight: 600, fill: t.ink1 }),
    pill(940, 64, 100, 24, '触发点 80%', { fill: t.compactSoft, stroke: t.compactRing, textFill: t.compact, size: 11.5, weight: 600, mono: true }),

    // Sleek capacity bar (clean 3px gap before 80% trigger cut line)
    rect(614, 108, 426, 28, { rx: 8, fill: t.bgMuted }),
    rect(614, 108, 272, 28, { rx: 8, fill: t.compactSoft, stroke: t.compactRing }),
    text(750, 122, '待压缩 64%', { size: 12, weight: 600, fill: t.compact, anchor: 'middle' }),
    rect(888, 108, 65, 28, { rx: 4, fill: t.brandSoft, stroke: t.brandRing }),
    text(920, 122, '保留', { size: 11.5, weight: 600, fill: t.brand, anchor: 'middle' }),
    text(999, 122, '余量', { size: 11.5, fill: t.ink3, anchor: 'middle' }),
    `  <line x1="958" y1="101" x2="958" y2="143" stroke="${t.ink1}" stroke-width="2" stroke-linecap="round"/>`,

    // 6-mode chip grid (2 balanced rows across 614..1040 = 426px)
    // Row 1: handoff (138) + gap(6) + pre-handoff (148) + gap(6) + native (128) = 426
    rect(614, 154, 138, 28, { rx: 8, fill: t.compactSoft, stroke: t.compactRing, filter: 'softShadow' }),
    text(683, 168, 'handoff · 默认', { size: 11, weight: 600, fill: t.compact, mono: true, anchor: 'middle' }),
    rect(758, 154, 148, 28, { rx: 8, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(832, 168, 'pre-handoff', { size: 11, fill: t.ink2, mono: true, anchor: 'middle' }),
    rect(912, 154, 128, 28, { rx: 8, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(976, 168, 'native', { size: 11, fill: t.ink2, mono: true, anchor: 'middle' }),

    // Row 2: agentic-handoff (146) + gap(6) + agentic-pre-handoff (172) + gap(6) + custom (96) = 426
    rect(614, 190, 146, 28, { rx: 8, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(687, 204, 'agentic-handoff', { size: 11, fill: t.ink2, mono: true, anchor: 'middle' }),
    rect(766, 190, 172, 28, { rx: 8, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(852, 204, 'agentic-pre-handoff', { size: 11, fill: t.ink2, mono: true, anchor: 'middle' }),
    rect(944, 190, 96, 28, { rx: 8, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(992, 204, 'custom', { size: 11, fill: t.ink2, mono: true, anchor: 'middle' }),

    `  <line x1="614" y1="238" x2="1040" y2="238" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    iconBadge('image', 614, 258, 38, t.compact, t.compactSoft, t.compactRing),
    text(666, 270, '全 5 种增强模式支持 summaryImage', { size: 13.5, weight: 600, fill: t.ink1 }),
    text(666, 292, '默认继承会话模型与思考等级 · 附只读诊断接口', { size: 12, fill: t.ink2 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-compact',
    ic: 'layers',
    title: '压缩透明可控，复用 KV 缓存',
    sub: '6 种模式、拖拽调预算、思考等级继承与全增强图片检查点。',
    accent: t.compact, soft: t.compactSoft, ring: t.compactRing,
    cmd: 'dsh plugin add dsh-better-compact',
    rightVisual,
  })
}

function compactModes(t) {
  // 3×2 grid across 56..1064 (width 1008): 3 cards × 320 + 2 gaps × 24 = 1008
  const modes = [
    { col: 0, row: 0, ic: 'sparkles', id: 'handoff', badge: '默认', title: '整段读入 · 末尾追加', sub: '100% 命中 KV 缓存 · 兼容旧 goal', active: true },
    { col: 1, row: 0, ic: 'layers', id: 'pre-handoff', badge: '前置摘要', title: '前段读入 · 摘要前置', sub: '摘要替换较早消息 · 原文紧随其后', active: false },
    { col: 2, row: 0, ic: 'shield', id: 'native', badge: '上游兼容', title: '宿主原生单次摘要', sub: '零改动透传 · 共享预算与只读诊断', active: false },
    { col: 0, row: 1, ic: 'terminal', id: 'agentic-handoff', badge: 'Sidechat', title: '内存 fork 整段 · 写文件', sub: '10/12 步催促 · 未写降级 handoff', active: false },
    { col: 1, row: 1, ic: 'terminal', id: 'agentic-pre-handoff', badge: 'Sidechat', title: '前段 fork · 摘要前置', sub: '工具 schema 不变 · 未写降级前置', active: false },
    { col: 2, row: 1, ic: 'sliders', id: 'custom', badge: '自由定制', title: '位置 / 生成 / 前缀正交组合', sub: '支持 {{handoffPath}} 等 12 个变量', active: false },
  ]

  const modeSvg = modes.map((m) => {
    const x = 56 + m.col * 344
    const y = 142 + m.row * 112
    const idSize = m.id.length > 16 ? 12.5 : 13.5
    const badgeW = m.badge.length > 4 ? 66 : 56
    const badgeX = x + 320 - 16 - badgeW
    return [
      rect(x, y, 320, 98, { rx: 14, fill: t.surface, stroke: m.active ? t.compactRing : t.border, filter: 'softShadow' }),
      iconBadge(m.ic, x + 16, y + 14, 28, m.active ? t.compact : t.ink2, m.active ? t.compactSoft : t.bgMuted, m.active ? t.compactRing : t.borderSubtle),
      text(x + 54, y + 28, m.id, { size: idSize, weight: 600, fill: t.ink1, mono: true }),
      pill(badgeX, y + 17, badgeW, 22, m.badge, { fill: m.active ? t.compactSoft : t.bgMuted, stroke: m.active ? t.compactRing : t.borderSubtle, textFill: m.active ? t.compact : t.ink3, size: 10.5, weight: 600 }),
      text(x + 16, y + 60, m.title, { size: 13.5, weight: 600, fill: t.ink1 }),
      text(x + 16, y + 81, m.sub, { size: 12, fill: t.ink2 }),
    ].join('\n')
  }).join('\n')

  return doc(1120, 566, 'dsh-better-compact 六种压缩模式与增强能力', '展示六种压缩模式、handoff 与 pre-handoff 的压缩后消息顺序对比、Sidechat 写锁与思考等级继承能力。', t, [
    sectionHeader(t, 'MODES & 3-STAGE ORDER', '六种压缩模式，默认 handoff 复用 KV 缓存', '读入范围（整段 / 前段）与生成方式（单次 / Sidechat）正交组合，压缩后顺序一目了然'),
    modeSvg,

    // Bottom Left Card: Clean horizontal before/after order comparison (x=56..644, w=588, h=172)
    rect(56, 370, 588, 172, { rx: 16, fill: t.bgSubtle, stroke: t.border }),
    text(78, 396, '压缩后会话顺序对比（下轮发送给模型）', { size: 13.5, weight: 600, fill: t.ink1 }),
    pill(466, 384, 156, 24, '旧 goal 自动迁 handoff', { fill: t.bgMuted, stroke: t.borderSubtle, textFill: t.ink2, size: 11 }),

    // Track A: handoff / agentic-handoff (post-tail append)
    text(78, 426, 'handoff / agentic-handoff', { size: 11.5, weight: 600, fill: t.compact, mono: true }),
    text(622, 426, '读入整段 · 100% 命中 KV 缓存', { size: 11.5, weight: 500, fill: t.compact, anchor: 'end' }),
    rect(78, 438, 96, 28, { rx: 7, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(126, 452, '固定前缀', { size: 11.5, fill: t.ink3, anchor: 'middle' }),
    rect(180, 438, 186, 28, { rx: 7, fill: t.surface, stroke: t.borderStrong }),
    text(273, 452, '近期原文（原样保留）', { size: 11.5, weight: 500, fill: t.ink1, anchor: 'middle' }),
    rect(372, 438, 250, 28, { rx: 7, fill: t.compactSoft, stroke: t.compactRing }),
    text(497, 452, 'SUMMARY_PREFIX + 交接摘要', { size: 11.5, weight: 600, fill: t.compact, anchor: 'middle' }),

    // Track B: pre-handoff / agentic-pre-handoff (leading summary)
    text(78, 486, 'pre-handoff / agentic-pre-handoff', { size: 11.5, weight: 600, fill: t.ink2, mono: true }),
    text(622, 486, '仅读前段 · 摘要在前原文在后', { size: 11.5, fill: t.ink3, anchor: 'end' }),
    rect(78, 498, 96, 28, { rx: 7, fill: t.bgMuted, stroke: t.borderSubtle }),
    text(126, 512, '固定前缀', { size: 11.5, fill: t.ink3, anchor: 'middle' }),
    rect(180, 498, 250, 28, { rx: 7, fill: t.brandSoft, stroke: t.brandRing }),
    text(305, 512, 'SUMMARY_PREFIX + 交接摘要', { size: 11.5, weight: 600, fill: t.brand, anchor: 'middle' }),
    rect(436, 498, 186, 28, { rx: 7, fill: t.surface, stroke: t.borderStrong }),
    text(529, 512, '近期原文（原样保留）', { size: 11.5, weight: 500, fill: t.ink1, anchor: 'middle' }),

    // Bottom Right Card: Key Runtime Guarantees (x=664..1064, w=400, h=172)
    rect(664, 370, 400, 172, { rx: 16, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
    text(686, 396, '核心运行期保障', { size: 13.5, weight: 600, fill: t.ink1 }),
    `  <line x1="686" y1="414" x2="1042" y2="414" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    icon('sparkles', 686, 428, 15, t.compact),
    text(712, 435, '思考等级自动继承', { size: 13, weight: 600, fill: t.ink1 }),
    text(846, 435, '跟随会话模型时保缓存', { size: 12, fill: t.ink3 }),
    icon('shield', 686, 466, 15, t.brand),
    text(712, 473, 'tools.guard 写锁', { size: 13, weight: 600, fill: t.ink1 }),
    text(846, 473, '仅放行 handoff_v{n}.md', { size: 12, fill: t.ink3 }),
    icon('image', 686, 504, 15, t.compact),
    text(712, 511, 'summaryImage', { size: 13, weight: 600, fill: t.ink1 }),
    text(846, 511, '全部 5 种增强模式可用', { size: 12, fill: t.ink3 }),
  ].join('\n'))
}

// ── 2d. dsh-better-ask-user ─────────────────────────────────────────────────

function askUserHero(t) {
  const rightVisual = [
    rect(588, 44, 476, 292, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),
    // Card top row
    pill(612, 62, 86, 24, 'HTML 原型', { fill: t.askSoft, stroke: t.askRing, textFill: t.ask, size: 11, weight: 600 }),
    text(708, 74, '需要你的确认', { size: 13.5, weight: 600, fill: t.ink1 }),
    pill(890, 62, 150, 24, '01:48 · 输入已续期', { fill: t.bgSubtle, stroke: t.border, textFill: t.ink2, dot: t.ask, size: 11, weight: 500, mono: true }),
    `  <line x1="612" y1="98" x2="1040" y2="98" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    text(612, 118, '选择新版控制台页面布局方案？', { size: 14.5, weight: 600, fill: t.ink1 }),

    // Option A prototype card (selected)
    rect(612, 136, 206, 122, { rx: 11, fill: t.askSoft, stroke: t.askRing }),
    // Mini rendered dashboard wireframe A (sidebar + KPIs + chart)
    rect(622, 146, 186, 68, { rx: 7, fill: t.surface, stroke: t.askRing }),
    rect(628, 152, 34, 56, { rx: 4, fill: t.bgMuted }),
    rect(633, 158, 24, 6, { rx: 2, fill: t.ask }),
    rect(633, 169, 20, 5, { rx: 2, fill: t.borderStrong }),
    rect(633, 179, 22, 5, { rx: 2, fill: t.borderStrong }),
    rect(668, 152, 42, 22, { rx: 4, fill: t.askSoft, stroke: t.askRing }),
    rect(714, 152, 42, 22, { rx: 4, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(760, 152, 42, 22, { rx: 4, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(668, 179, 134, 29, { rx: 4, fill: t.bgSubtle, stroke: t.borderSubtle }),
    `  <path d="M676 200 L698 192 L722 195 L752 186 L792 189" fill="none" stroke="${t.ask}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    // Option A radio footer
    `  <circle cx="628" cy="233" r="5.5" fill="none" stroke="${t.ask}" stroke-width="1.6"/>`,
    `  <circle cx="628" cy="233" r="2.6" fill="${t.ask}"/>`,
    text(640, 233, '方案 A（推荐）', { size: 12, weight: 600, fill: t.ink1 }),
    text(640, 248, 'layout-a.html', { size: 10.5, fill: t.ink3, mono: true }),

    // Option B prototype card
    rect(834, 136, 206, 122, { rx: 11, fill: t.bgSubtle, stroke: t.border }),
    // Mini rendered dashboard wireframe B (top nav + bento grid)
    rect(844, 146, 186, 68, { rx: 7, fill: t.surface, stroke: t.borderSubtle }),
    rect(850, 152, 174, 12, { rx: 3, fill: t.bgMuted }),
    rect(856, 155, 28, 6, { rx: 2, fill: t.borderStrong }),
    rect(890, 155, 22, 6, { rx: 2, fill: t.border }),
    rect(850, 169, 84, 39, { rx: 4, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(940, 169, 84, 17, { rx: 4, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(940, 191, 84, 17, { rx: 4, fill: t.bgSubtle, stroke: t.borderSubtle }),
    // Option B radio footer
    `  <circle cx="850" cy="233" r="5.5" fill="none" stroke="${t.borderStrong}" stroke-width="1.5"/>`,
    text(862, 233, '方案 B · 卡片流', { size: 12, weight: 500, fill: t.ink2 }),
    text(862, 248, 'layout-b.html', { size: 10.5, fill: t.ink3, mono: true }),

    // Progress line + submit
    rect(612, 270, 428, 4, { rx: 2, fill: t.bgMuted }),
    rect(612, 270, 314, 4, { rx: 2, fill: t.ask }),
    text(612, 302, '沙盒预览 · 并排对比 · 全屏工作台 · 守审批', { size: 12, fill: t.ink3 }),
    rect(960, 286, 80, 30, { rx: 8, fill: t.ink1 }),
    text(1000, 301, '提交回复', { size: 12.5, weight: 600, fill: t.bg, anchor: 'middle' }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-ask-user',
    ic: 'message',
    title: '可视化原型 + 清晰提问卡片',
    sub: 'HTML 原型工作台、输入自动续期与计划审批底线保护。',
    accent: t.ask, soft: t.askSoft, ring: t.askRing,
    cmd: 'dsh plugin add dsh-better-ask-user',
    rightVisual,
  })
}

function askUserVisual(t) {
  return doc(1120, 540, 'dsh-better-ask-user HTML 原型可视化工作台', '展示 visualPath 本地 HTML 原型沙盒渲染、缩放适配、并排对比、全屏工作台与同步决策面板。', t, [
    sectionHeader(t, 'VISUAL PROTOTYPE WORKBENCH', '可视化 HTML 原型工作台，边看效果边拍板', '选项直连本地 .html 原型，在沙盒内实时渲染、1:1 / 适配缩放、并排对比并全屏检视'),

    // Main Workbench Shell (x=56..1064, y=134..456, w=1008, h=322)
    rect(56, 134, 1008, 322, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),

    // Top Workbench Toolbar (y=134..182)
    iconBadge('layout', 74, 145, 26, t.ask, t.askSoft, t.askRing),
    pill(108, 146, 178, 24, 'prototypes/layout-a.html', { fill: t.bgMuted, stroke: t.borderSubtle, textFill: t.ink1, size: 11, weight: 500, mono: true }),
    pill(294, 146, 168, 24, 'realpath 防逃逸 · ≤256 KiB', { fill: t.successSoft, stroke: t.successRing, textFill: t.success, size: 10.5, weight: 600 }),

    // Right Toolbar Controls (segmented fit / 1:1 + compare + fullscreen)
    rect(724, 144, 96, 28, { rx: 8, fill: t.bgMuted, stroke: t.borderSubtle }),
    rect(727, 147, 45, 22, { rx: 6, fill: t.surface, stroke: t.border }),
    text(749, 158, '适配', { size: 11.5, weight: 600, fill: t.ask, anchor: 'middle' }),
    text(796, 158, '1:1', { size: 11.5, weight: 500, fill: t.ink3, mono: true, anchor: 'middle' }),
    rect(828, 144, 102, 28, { rx: 8, fill: t.askSoft, stroke: t.askRing }),
    icon('columns', 839, 151, 14, t.ask),
    text(858, 158, '并排对比', { size: 11.5, weight: 600, fill: t.ask }),
    rect(938, 144, 108, 28, { rx: 8, fill: t.surface, stroke: t.borderStrong }),
    icon('expand', 949, 151, 14, t.ink2),
    text(968, 158, '全屏工作台', { size: 11.5, weight: 500, fill: t.ink1 }),
    `  <line x1="56" y1="182" x2="1064" y2="182" stroke="${t.borderSubtle}" stroke-width="1"/>`,

    // Left Sunken Preview Canvas (x=57..731, y=183..455, rounded bottom-left matching outer rx=16)
    `  <path d="M57 183 H731 V455 H72 A15 15 0 0 1 57 440 Z" fill="${t.bgSubtle}"/>`,
    `  <line x1="732" y1="182" x2="732" y2="456" stroke="${t.borderSubtle}" stroke-width="1"/>`,

    // Left Prototype A (Selected, x=76..394, y=200..438, w=318, h=238)
    rect(76, 200, 318, 238, { rx: 12, fill: t.surface, stroke: t.ask, sw: 1.5, filter: 'softShadow' }),
    text(92, 220, '方案 A · 侧栏工程工作台', { size: 12.5, weight: 600, fill: t.ink1 }),
    pill(330, 209, 50, 22, '已选', { fill: t.askSoft, stroke: t.askRing, textFill: t.ask, size: 10.5, weight: 600 }),
    `  <line x1="76" y1="238" x2="394" y2="238" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    // Wireframe A content: sidebar + 3 metric cards + sparkline panel + table rows
    rect(88, 248, 66, 178, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(96, 258, 50, 14, { rx: 4, fill: t.askSoft, stroke: t.askRing }),
    rect(96, 280, 42, 8, { rx: 3, fill: t.borderStrong }),
    rect(96, 296, 46, 8, { rx: 3, fill: t.border }),
    rect(96, 312, 38, 8, { rx: 3, fill: t.border }),
    rect(164, 248, 68, 44, { rx: 6, fill: t.askSoft, stroke: t.askRing }),
    text(198, 266, '98.4%', { size: 12, weight: 700, fill: t.ask, mono: true, anchor: 'middle' }),
    rect(176, 279, 44, 5, { rx: 2, fill: t.askRing }),
    rect(239, 248, 68, 44, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    text(273, 266, '142 ms', { size: 11.5, weight: 600, fill: t.ink1, mono: true, anchor: 'middle' }),
    rect(251, 279, 44, 5, { rx: 2, fill: t.border }),
    rect(314, 248, 68, 44, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    text(348, 266, '6 节点', { size: 11.5, weight: 600, fill: t.ink1, anchor: 'middle' }),
    rect(326, 279, 44, 5, { rx: 2, fill: t.border }),
    // Mini chart card in A
    rect(164, 300, 218, 72, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    `  <path d="M178 354 L208 338 L240 344 L276 322 L316 328 L368 312" fill="none" stroke="${t.ask}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    `  <circle cx="368" cy="312" r="3.5" fill="${t.ask}"/>`,
    // Mini list rows in A
    rect(164, 380, 218, 46, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(176, 392, 92, 7, { rx: 3, fill: t.borderStrong }),
    rect(324, 392, 46, 7, { rx: 3, fill: t.successRing }),
    rect(176, 408, 118, 7, { rx: 3, fill: t.border }),
    rect(324, 408, 46, 7, { rx: 3, fill: t.border }),

    // Right Prototype B (x=410..712, y=200..438, w=302, h=238)
    rect(410, 200, 302, 238, { rx: 12, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
    text(426, 220, '方案 B · 顶栏 Bento 卡片流', { size: 12.5, weight: 600, fill: t.ink2 }),
    `  <line x1="410" y1="238" x2="712" y2="238" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    // Wireframe B content: top nav + 2x2 bento cards
    rect(422, 248, 278, 24, { rx: 6, fill: t.bgMuted }),
    rect(432, 256, 44, 8, { rx: 3, fill: t.borderStrong }),
    rect(486, 256, 34, 8, { rx: 3, fill: t.border }),
    rect(528, 256, 34, 8, { rx: 3, fill: t.border }),
    rect(646, 254, 44, 12, { rx: 4, fill: t.surface, stroke: t.border }),
    rect(422, 280, 134, 70, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(434, 294, 52, 8, { rx: 3, fill: t.borderStrong }),
    rect(434, 314, 18, 24, { rx: 3, fill: t.border }),
    rect(458, 306, 18, 32, { rx: 3, fill: t.borderStrong }),
    rect(482, 318, 18, 20, { rx: 3, fill: t.border }),
    rect(506, 302, 18, 36, { rx: 3, fill: t.askRing }),
    rect(566, 280, 134, 70, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(578, 294, 62, 8, { rx: 3, fill: t.borderStrong }),
    rect(578, 312, 108, 7, { rx: 3, fill: t.border }),
    rect(578, 327, 84, 7, { rx: 3, fill: t.border }),
    rect(422, 358, 278, 68, { rx: 6, fill: t.bgSubtle, stroke: t.borderSubtle }),
    rect(434, 372, 104, 8, { rx: 3, fill: t.borderStrong }),
    rect(434, 390, 254, 8, { rx: 3, fill: t.border }),
    rect(434, 406, 186, 8, { rx: 3, fill: t.border }),

    // Right Synced Decision Panel (x=732..1064, y=182..456)
    pill(752, 200, 146, 24, '01:48 · 输入已续期', { fill: t.askSoft, stroke: t.askRing, textFill: t.ask, dot: t.ask, size: 11, weight: 600, mono: true }),
    text(1044, 212, '第 1 / 2 题', { size: 11.5, fill: t.ink3, mono: true, anchor: 'end' }),
    text(752, 244, '选择新版控制台布局方案', { size: 15, weight: 600, fill: t.ink1 }),
    text(752, 266, '点击选项即可同步切换预览并选中', { size: 12, fill: t.ink3 }),

    // Option A row (selected)
    rect(752, 284, 292, 54, { rx: 10, fill: t.askSoft, stroke: t.askRing }),
    `  <circle cx="770" cy="304" r="6" fill="none" stroke="${t.ask}" stroke-width="1.6"/>`,
    `  <circle cx="770" cy="304" r="2.8" fill="${t.ask}"/>`,
    text(786, 304, '方案 A · 侧栏工作台', { size: 13, weight: 600, fill: t.ink1 }),
    pill(986, 294, 46, 20, '推荐', { fill: t.surface, stroke: t.askRing, textFill: t.ask, size: 10.5, weight: 600 }),
    text(786, 324, 'prototypes/layout-a.html', { size: 11, fill: t.ink3, mono: true }),

    // Option B row
    rect(752, 346, 292, 52, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    `  <circle cx="770" cy="365" r="6" fill="none" stroke="${t.borderStrong}" stroke-width="1.5"/>`,
    text(786, 365, '方案 B · 顶栏 Bento 流', { size: 13, weight: 500, fill: t.ink2 }),
    text(786, 385, 'prototypes/layout-b.html', { size: 11, fill: t.ink3, mono: true }),

    // Action row
    rect(752, 412, 102, 30, { rx: 8, fill: t.surface, stroke: t.borderStrong }),
    text(803, 427, '由 AI 决定', { size: 12, weight: 500, fill: t.ink2, anchor: 'middle' }),
    rect(864, 412, 180, 30, { rx: 8, fill: t.ink1 }),
    text(954, 427, '确认方案并继续', { size: 12.5, weight: 600, fill: t.bg, anchor: 'middle' }),

    // Bottom 3-pill capability strip (x=56..1064, 3 × 324 + 2 × 18 = 1008)
    rect(56, 474, 324, 44, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    icon('shield', 74, 488, 16, t.success),
    text(98, 496, 'HTML 沙盒渲染 · realpath 路径限制', { size: 12.5, weight: 500, fill: t.ink1 }),

    rect(398, 474, 324, 44, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    icon('expand', 416, 488, 16, t.ask),
    text(440, 496, '1:1 / 适配缩放 · Top-Layer 全屏对比', { size: 12.5, weight: 500, fill: t.ink1 }),

    rect(740, 474, 324, 44, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    icon('sparkles', 758, 488, 16, t.brand),
    text(782, 496, '窄屏自动降级摘要 · visual-mode 强制模式', { size: 12.5, weight: 500, fill: t.ink1 }),
  ].join('\n'))
}

function askUserFlow(t) {
  return doc(1120, 412, 'dsh-better-ask-user 普通提问与计划审批边界', '清晰区分普通提问的可配置超时策略与计划审批永不自动通过的安全底线。', t, [
    sectionHeader(t, 'SAFETY BOUNDARIES', '两类交互，两套清晰的等待边界', '日常提问可按需提速，关键计划审批永远留给人拍板'),
    // Left Card: Normal question
    rect(56, 148, 512, 232, { rx: 16, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
    iconBadge('clock', 78, 170, 36, t.ask, t.askSoft, t.askRing),
    text(128, 182, '普通提问', { size: 16.5, weight: 600, fill: t.ink1 }),
    text(128, 202, 'ask_user_question', { size: 12, fill: t.ink3, mono: true }),
    text(78, 240, '限时（默认 120s）或无期限等待；正在输入时自动续期', { size: 13, fill: t.ink2 }),
    rect(78, 268, 226, 90, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    text(94, 294, '原生挂起（默认）', { size: 13.5, weight: 600, fill: t.ink1 }),
    text(94, 320, '超时后转入 pending 卡片，', { size: 12, fill: t.ink2 }),
    text(94, 340, '随时回来补答，绝不代做决定', { size: 12, fill: t.ink2 }),
    rect(318, 268, 228, 90, { rx: 10, fill: t.bgSubtle, stroke: t.borderSubtle }),
    text(334, 294, '默认项继续（可选）', { size: 13.5, weight: 600, fill: t.ink1 }),
    text(334, 320, '普通会话与 Goal 目标可分别', { size: 12, fill: t.ink2 }),
    text(334, 340, '配置超时后采用推荐项推进', { size: 12, fill: t.ink2 }),

    // Right Card: Plan review
    rect(592, 148, 472, 232, { rx: 16, fill: t.surface, stroke: t.successRing, filter: 'softShadow' }),
    iconBadge('shield', 614, 170, 36, t.success, t.successSoft, t.successRing),
    text(664, 182, '计划审批', { size: 16.5, weight: 600, fill: t.ink1 }),
    text(664, 202, 'plan-review / exit_plan_mode', { size: 12, fill: t.ink3, mono: true }),
    rect(614, 232, 428, 66, { rx: 10, fill: t.successSoft, stroke: t.successRing }),
    text(634, 256, '永远无限期等待人工决策，绝不自动批准', { size: 14.5, weight: 600, fill: t.success }),
    text(634, 280, '不受普通超时秒数或默认选择策略影响', { size: 12.5, fill: t.ink2 }),
    text(614, 326, '• 在 PTC 模式下自动豁免 run_code 脚本超时', { size: 13, fill: t.ink2 }),
    text(614, 352, '• 主动取消、会话中断与插件卸载依然即时生效', { size: 13, fill: t.ink2 }),
  ].join('\n'))
}

// ── 2e. dsh-better-ptc ──────────────────────────────────────────────────────

function ptcHero(t) {
  const rightVisual = [
    rect(588, 44, 476, 292, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),
    text(614, 76, 'run_code 耗时计时器', { size: 13.5, weight: 600, fill: t.ink1 }),
    pill(948, 64, 92, 24, '零配置单例', { fill: t.ptcSoft, stroke: t.ptcRing, textFill: t.ptc, size: 11.5, weight: 600 }),

    // Iconic 3-segment visual stopwatch bar
    rect(614, 114, 108, 44, { rx: 10, fill: t.bgMuted, stroke: t.border }),
    icon('play', 628, 129, 14, t.ink2),
    text(648, 136, '执行中', { size: 13, weight: 500, fill: t.ink1 }),

    rect(730, 114, 194, 44, { rx: 10, fill: t.ptcSoft, stroke: t.ptcRing }),
    icon('pause', 746, 128, 16, t.ptc),
    text(770, 136, '阻塞等待 · 已冻结', { size: 13, weight: 600, fill: t.ptc }),

    rect(932, 114, 108, 44, { rx: 10, fill: t.bgMuted, stroke: t.border }),
    icon('play', 946, 129, 14, t.ink2),
    text(966, 136, '恢复计时', { size: 13, weight: 500, fill: t.ink1 }),

    `  <line x1="614" y1="184" x2="1040" y2="184" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    text(614, 210, '默认豁免的三类阻塞等待工具', { size: 12, weight: 600, fill: t.ink3 }),
    pill(614, 232, 108, 28, 'wait_agent', { fill: t.bgSubtle, stroke: t.border, textFill: t.ink1, size: 12, mono: true }),
    pill(730, 232, 164, 28, 'ask_user_question', { fill: t.bgSubtle, stroke: t.border, textFill: t.ink1, size: 12, mono: true }),
    pill(902, 232, 138, 28, 'exit_plan_mode', { fill: t.bgSubtle, stroke: t.border, textFill: t.ink1, size: 12, mono: true }),
    text(614, 294, '普通嵌套工具照常计时，不放松脚本安全上限', { size: 12.5, fill: t.ink3 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-better-ptc',
    ic: 'pauseTimer',
    title: '阻塞等待，不再耗光超时',
    sub: '共享 PTC 计时豁免服务：等人、等子代理期间自动冻结耗时。',
    accent: t.ptc, soft: t.ptcSoft, ring: t.ptcRing,
    cmd: 'dsh plugin add dsh-better-ptc',
    rightVisual,
  })
}

function ptcExemption(t) {
  return doc(1120, 412, 'dsh-better-ptc 超时计时前后对比', '对比安装 dsh-better-ptc 前后，PTC 脚本调用阻塞等待工具时的时间线差异。', t, [
    sectionHeader(t, 'TIMELINE COMPARISON', '安装前后耗时对比', '以 60s 预算的 run_code 中途等待子代理或人工 90s 为例'),
    // Time axis guide cleanly clipped above Track 2 bars
    `  <line x1="760" y1="146" x2="760" y2="274" stroke="${t.borderStrong}" stroke-width="1" stroke-dasharray="4 4"/>`,
    text(760, 136, '60s 预算上限', { size: 11.5, weight: 600, fill: t.ink2, anchor: 'middle', mono: true }),

    // Track 1: Without
    rect(56, 156, 1008, 100, { rx: 14, fill: t.surface, stroke: t.border }),
    text(80, 182, '未安装 dsh-better-ptc', { size: 13.5, weight: 600, fill: t.danger }),
    rect(80, 204, 84, 34, { rx: 7, fill: t.bgMuted }),
    text(122, 221, '执行 3s', { size: 12, fill: t.ink2, anchor: 'middle' }),
    rect(170, 204, 590, 34, { rx: 7, fill: t.dangerSoft, stroke: t.dangerRing }),
    text(465, 221, '等待中，计时器持续累加直至耗尽 60s', { size: 12.5, weight: 500, fill: t.danger, anchor: 'middle' }),
    rect(768, 204, 272, 34, { rx: 7, fill: t.dangerSoft, stroke: t.danger }),
    icon('x', 790, 214, 14, t.danger),
    text(812, 221, 'execution deadline reached', { size: 12, weight: 600, fill: t.danger, mono: true }),

    // Track 2: With
    rect(56, 276, 1008, 104, { rx: 14, fill: t.surface, stroke: t.ptcRing, filter: 'softShadow' }),
    text(80, 302, '安装 dsh-better-ptc 后', { size: 13.5, weight: 600, fill: t.ptc }),
    rect(80, 324, 84, 34, { rx: 7, fill: t.bgMuted }),
    text(122, 341, '执行 3s', { size: 12, fill: t.ink2, anchor: 'middle' }),
    rect(170, 324, 560, 34, { rx: 7, fill: t.ptcSoft, stroke: t.ptcRing }),
    icon('pause', 314, 333, 16, t.ptc),
    text(338, 341, '计时冻结：等待 90s 不计入预算', { size: 12.5, weight: 600, fill: t.ptc }),
    rect(736, 324, 106, 34, { rx: 7, fill: t.bgMuted }),
    text(789, 341, '汇总 4s', { size: 12, fill: t.ink2, anchor: 'middle' }),
    rect(848, 324, 192, 34, { rx: 7, fill: t.successSoft, stroke: t.successRing }),
    icon('check', 868, 334, 14, t.success),
    text(888, 341, '顺利完成（净耗 7s）', { size: 12.5, weight: 600, fill: t.success }),
  ].join('\n'))
}

// ── 2f. dsh-lazy-session-list ───────────────────────────────────────────────

function lazyHero(t) {
  const rightVisual = [
    rect(588, 44, 476, 292, { rx: 16, fill: t.surface, stroke: t.border, filter: 'cardShadow' }),
    text(616, 76, '1,272 个真实会话列表响应实测', { size: 13, weight: 500, fill: t.ink3 }),
    text(616, 134, '-92.3%', { size: 50, weight: 700, fill: t.lazy, spacing: -1.4 }),
    text(826, 126, '9.33 MB  →  0.72 MB', { size: 15.5, weight: 600, fill: t.ink1, mono: true }),
    text(826, 150, '解压 JSON 体积大幅减重', { size: 12.5, fill: t.ink2 }),

    // Minimal proportional comparison bar
    rect(616, 184, 422, 10, { rx: 5, fill: t.bgMuted }),
    rect(616, 184, 34, 10, { rx: 5, fill: t.lazy }),

    `  <line x1="616" y1="218" x2="1038" y2="218" stroke="${t.borderSubtle}" stroke-width="1"/>`,
    iconBadge('sliders', 616, 238, 36, t.lazy, t.lazySoft, t.lazyRing),
    text(666, 250, '默认仅留 4 键 · 自带 UI 设置页热更新', { size: 14, weight: 600, fill: t.ink1 }),
    text(666, 272, '其余字段点开会话按需加载，不改动原生权限过滤', { size: 12.5, fill: t.ink2 }),
  ].join('\n')

  return subHero(t, {
    pkg: 'dsh-lazy-session-list',
    ic: 'zap',
    title: '会话再多，列表照样秒开',
    sub: '列表只留核心原生索引，完整详情点开会话按需加载。',
    accent: t.lazy, soft: t.lazySoft, ring: t.lazyRing,
    cmd: 'dsh plugin add github:omdsh-dev/dsh-lazy-session-list',
    footerNote: 'DSH 0.3.x  ·  Apache-2.0  ·  omdsh-dev 生态独立可选插件',
    rightVisual,
  })
}

function lazyComparison(t) {
  const steps = [
    { x: 56, ic: 'list', title: '01 · 轻量列表', sub: '默认只保留 4 个原生索引键' },
    { x: 400, ic: 'file', title: '02 · 按需补全', sub: '点开单个会话再拉完整 projection' },
    { x: 744, ic: 'sliders', title: '03 · UI 热配置', sub: '可视化增删白名单，保存即生效' },
  ]

  const flowSvg = steps.map((s, i) => [
    rect(s.x, 144, 320, 86, { rx: 14, fill: t.surface, stroke: t.border, filter: 'softShadow' }),
    iconBadge(s.ic, s.x + 18, 170, 34, i === 0 ? t.lazy : t.ink2, i === 0 ? t.lazySoft : t.bgMuted, i === 0 ? t.lazyRing : t.borderSubtle),
    text(s.x + 64, 176, s.title, { size: 14.5, weight: 600, fill: t.ink1 }),
    text(s.x + 64, 200, s.sub, { size: 12.5, fill: t.ink2 }),
    i < 2 ? `  <line x1="${s.x + 322}" y1="187" x2="${s.x + 342}" y2="187" stroke="${t.ink3}" stroke-width="1.6" marker-end="url(#arrowMuted)"/>` : '',
  ].join('\n')).join('\n')

  return doc(1120, 444, 'dsh-lazy-session-list 按需加载流程与体积对比', '展示懒加载三步机制与 1,272 个真实会话的响应体积对比。', t, [
    sectionHeader(t, 'HOW IT WORKS & BENCHMARK', '只拉列表索引，按需补全详情', '独立宿主插件，面向任意插件组合，不猜测也不硬编码第三方字段'),
    flowSvg,
    // Clean benchmark card
    rect(56, 254, 1008, 158, { rx: 16, fill: t.bgSubtle, stroke: t.border }),
    text(82, 284, '真实样本响应体积对比（1,272 个会话，隔离重放默认策略）', { size: 14.5, weight: 600, fill: t.ink1 }),
    pill(924, 272, 114, 24, '体积减少 92.3%', { fill: t.successSoft, stroke: t.successRing, textFill: t.success, size: 11.5, weight: 600 }),

    text(82, 328, '未启用（全量）', { size: 13, fill: t.ink2 }),
    rect(210, 315, 646, 26, { rx: 6, fill: t.dangerSoft, stroke: t.dangerRing }),
    text(1038, 328, '9.33 MB', { size: 14, weight: 600, fill: t.danger, mono: true, anchor: 'end' }),

    text(82, 368, '默认 4 键索引', { size: 13, weight: 600, fill: t.ink1 }),
    rect(210, 355, 646, 26, { rx: 6, fill: t.surface, stroke: t.border }),
    rect(210, 355, 50, 26, { rx: 6, fill: t.lazy }),
    text(274, 368, '0.72 MB', { size: 14, weight: 700, fill: t.lazy, mono: true }),
    text(1038, 368, '另有 2,700 会话实测 -63%', { size: 12, fill: t.ink3, anchor: 'end' }),
  ].join('\n'))
}

// ── Manifest ────────────────────────────────────────────────────────────────

const ASSETS = [
  ['docs/assets/hero', rootHero],
  ['docs/assets/workflow', rootWorkflow],
  ['docs/assets/capabilities', rootCapabilities],
  ['docs/assets/settings', rootSettings],
  ['packages/dsh-better-goal/docs/assets/hero', goalHero],
  ['packages/dsh-better-goal/docs/assets/lifecycle', goalLifecycle],
  ['packages/dsh-better-subagent/docs/assets/hero', subagentHero],
  ['packages/dsh-better-subagent/docs/assets/routing', subagentRouting],
  ['packages/dsh-better-compact/docs/assets/hero', compactHero],
  ['packages/dsh-better-compact/docs/assets/modes', compactModes],
  ['packages/dsh-better-ask-user/docs/assets/hero', askUserHero],
  ['packages/dsh-better-ask-user/docs/assets/visual', askUserVisual],
  ['packages/dsh-better-ask-user/docs/assets/flow', askUserFlow],
  ['packages/dsh-better-ptc/docs/assets/hero', ptcHero],
  ['packages/dsh-better-ptc/docs/assets/exemption', ptcExemption],
  ['packages/dsh-lazy-session-list/docs/assets/hero', lazyHero],
  ['packages/dsh-lazy-session-list/docs/assets/comparison', lazyComparison],
]

let count = 0
for (const [base, render] of ASSETS) {
  for (const mode of ['light', 'dark']) {
    const outPath = join(ROOT, `${base}-${mode}.svg`)
    await mkdir(dirname(outPath), { recursive: true })
    await writeFile(outPath, render(THEMES[mode]), 'utf8')
    count += 1
  }
}

console.log(`Generated ${count} modern minimalist SVGs across 7 repositories.`)
