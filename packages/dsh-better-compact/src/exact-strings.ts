/**
 * Deterministic exact-string extraction for rendered checkpoints.
 *
 * The image renderer keeps the checkpoint body legible, but exact tokens that
 * carry meaning in a later session — absolute paths, versions, hashes, opaque
 * call ids — are the first thing a rasterized page loses. The compaction
 * engine therefore repeats a bounded list of them as text beside the images:
 * the image carries structure and prose, the list carries the bytes.
 *
 * Extraction is intentionally lexical, not semantic: it never asks a model,
 * never rewrites a token, and stays stable across sessions. Items keep their
 * first-appearance order; a longer containing match replaces a shorter one so
 * a path is listed once, whole.
 */

/** Maximum number of listed strings; keeps the text block near a few hundred tokens. */
export const EXACT_STRINGS_MAX_ITEMS = 32
/** Maximum characters of listed strings, before the header and bullets. */
export const EXACT_STRINGS_MAX_CHARS = 1000

/**
 * One lexical shape worth preserving verbatim. Order does not matter: matches
 * are re-sorted by their position in the checkpoint before deduplication.
 */
const PATTERNS: readonly RegExp[] = Object.freeze([
  /https?:\/\/[^\s)>\]"'`]+/g,
  /@[A-Za-z0-9_.-]+\/[A-Za-z0-9_.@-]+(?:@[0-9A-Za-z_.-]+)?/g,
  /(?:\/|[A-Za-z0-9_.@-]+\/)[A-Za-z0-9_.@-]+(?:\/[A-Za-z0-9_.@-]+)+/g,
  /\b[A-Za-z0-9_.@-]+\.(?:ts|tsx|js|mjs|cjs|json|md|yml|yaml|toml|sh|py|rs|go|otf|ttf|png|jpg)\b/g,
  /\b\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?\b/g,
  /\b[0-9a-fA-F]{16,}\b/g,
  /\b[A-Za-z0-9+/]{40,}={0,2}\b/g,
  /\b(?:call|msg|tool|req|run|session)[:_][A-Za-z0-9:_-]{4,}\b/g,
  /\b[A-Z][A-Z0-9_]{4,}\b/g,
  /\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/g,
])

/** Trailing punctuation a surrounding sentence may leave on a match. */
const TRAILING = /[.,;:)]+$/

/** Shapes too generic to repeat; they appear through a longer item instead. */
const NOISE = new Set(['package.json', 'package.js'])

/**
 * Extract the exact strings worth repeating as text.
 * @param text - final checkpoint text that will be rasterized.
 * @returns verbatim strings in first-appearance order, deduplicated and capped.
 */
export function extractExactStrings(text: string): readonly string[] {
  const found: { index: number, value: string }[] = []
  for (const pattern of PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const value = match[0].replace(TRAILING, '')
      if (value !== '') found.push({ index: match.index ?? 0, value })
    }
  }
  found.sort((left, right) => left.index - right.index)
  const kept: string[] = []
  for (const { value } of found) {
    if (NOISE.has(value)) continue
    if (kept.some((item) => item === value || item.includes(value))) continue
    for (let index = kept.length - 1; index >= 0; index -= 1) {
      if (value.includes(kept[index]!)) kept.splice(index, 1)
    }
    kept.push(value)
  }
  const capped: string[] = []
  let chars = 0
  for (const value of kept) {
    if (capped.length >= EXACT_STRINGS_MAX_ITEMS) break
    if (chars + value.length + 3 > EXACT_STRINGS_MAX_CHARS) break
    capped.push(value)
    chars += value.length + 3
  }
  return capped
}

/**
 * Model-facing lead-in for the repeated strings.
 * @param strings - extracted strings, in order.
 * @returns the text block body, or an empty string when there is nothing to repeat.
 */
export function formatExactStrings(strings: readonly string[]): string {
  if (strings.length === 0) return ''
  return 'Exact strings repeated from the checkpoint (verbatim; prefer these when the image text differs):\n'
    + strings.map((value) => `- ${value}`).join('\n')
}
