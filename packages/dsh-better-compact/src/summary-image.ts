/**
 * PNG page renderer for dsh-better-compact checkpoint summaries.
 *
 * The compaction engine can attach a summary as image(s) instead of text blocks
 * (`config.summaryImage`); this module is the only place that touches pixels.
 * It rasterizes a checkpoint text into one or more white PNG pages with a
 * monospace body and a small `n/total` page index.
 *
 * Two upstream budgets shape the layout, and neither is negotiable:
 *
 *   - pixels: pi-ai allows a bounded pixel budget per request payload, and an
 *     over-budget image is offloaded to a placeholder text — which would silently
 *     throw the summary away. Hence the fixed 860px width, the line caps per
 *     page, and the `SUMMARY_IMAGE_MAX_PAGES` page cap.
 *   - bytes: the same payload has a byte target. Skia's own PNG writer stores
 *     unfiltered RGBA here and lands two orders of magnitude above it, so pages
 *     are encoded by `encodeGrayscalePng` instead: the page only uses greys, so
 *     an 8-bit greyscale PNG is lossless for it and deflates to a few KB.
 *
 * When the default layout needs more pages than the cap allows, the whole text is
 * re-wrapped once on the compact layout (`COMPACT_LAYOUT`) — more lines per page
 * at a smaller size — because a checkpoint that still fits is worth more than one
 * that is truncated. Beyond that the last page carries an explicit omission
 * marker; nothing is dropped silently.
 *
 * `@napi-rs/canvas` is a native module, so it is imported lazily: a host that
 * never renders a summary neither pays for loading it nor fails when the
 * prebuilt binary is missing.
 *
 * The face is fixed, not discovered: the caller passes the absolute path of the
 * pinned Noto Sans SC file downloaded by `src/font.ts`. Relying on system
 * fonts would make the same checkpoint render differently on Linux, macOS and
 * Windows, and a CJK-less fallback face would render the summary as empty
 * boxes. The registered family is memoized per path, and every page is a fresh
 * canvas, so the same request still produces the same bytes on the same machine.
 */

import { deflateSync } from 'node:zlib'
import { SUMMARY_IMAGE_MAX_PAGES } from './shared/contract.ts'
import type { SummaryImagePage, SummaryImageRequest } from './shared/contract.ts'
import type { SKRSContext2D } from '@napi-rs/canvas'

/** Family name the fixed face is registered under; never a system font. */
const FONT_ALIAS = 'Better Compact Checkpoint'

/** Fixed page width in pixels; shared by every page so a page break never reflows. */
const PAGE_WIDTH = 860
/** Default body size in pixels; options may override it. */
const DEFAULT_FONT_SIZE = 12
/** Default body leading in pixels. */
const DEFAULT_LINE_HEIGHT = 17
/** Default page inset in pixels. */
const DEFAULT_PADDING = 22
/** Page index font size in pixels. */
const FOOTER_FONT_SIZE = 11
/** Space below the last body line when the page index is drawn. */
const FOOTER_HEIGHT = 36
/** Bottom inset when no page index is drawn (matches the body inset). */
const BOTTOM_PADDING = 22
/** Tallest page a layout may fill before it wraps to the next page or layout. */
const PAGE_MAX_HEIGHT = 1048
/** Page background. */
const BACKGROUND_COLOR = '#ffffff'
/** Every glyph on the page, body and page index alike. */
const BODY_COLOR = '#000000'

/** One body layout: the type size, its leading, and how many lines a page holds. */
interface BodyLayout {
  /** Body font size in pixels. */
  readonly fontSize: number
  /** Body line box height in pixels. */
  readonly lineHeight: number
  /** Body lines a page may hold before it breaks. */
  readonly maxLines: number
}


/** Font paths already registered in this process, by absolute path. */
const registeredFonts = new Map<string, string>()

/** The lazily imported `@napi-rs/canvas` module namespace. */
type CanvasApi = typeof import('@napi-rs/canvas')

/** One text laid out against a body layout. */
interface PagePlan {
  /** Body lines of every emitted page, in order. */
  readonly pages: readonly (readonly string[])[]
  /** Body lines dropped by the page cap (0 when nothing was dropped). */
  readonly omitted: number
  /** Page count before the cap was applied; drives the compact-layout retry. */
  readonly totalPages: number
}

/**
 * Load `@napi-rs/canvas` on demand.
 * @returns the canvas module namespace.
 * @throws Error naming the missing dependency when the native module cannot load.
 */
async function loadCanvas(): Promise<CanvasApi> {
  try {
    return await import('@napi-rs/canvas')
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(
      'dsh-better-compact: rendering the checkpoint summary as an image needs the optional dependency "@napi-rs/canvas" (install it with `npm install @napi-rs/canvas`): ' +
        reason,
      { cause: error },
    )
  }
}

/**
 * Register the fixed checkpoint face and return its family name.
 *
 * The face is not probed on the host: an installed path must be supplied, and a
 * missing or unreadable file is an error rather than a silent system fallback.
 * Registration is memoized per path because a process renders many checkpoints
 * with the same file.
 *
 * @param api - the loaded canvas module.
 * @param fontPath - absolute path of the installed fixed face.
 * @returns the family name to place in the font stack.
 * @throws Error when the file cannot be registered as a font.
 */
async function resolveFixedFont(api: CanvasApi, fontPath: string): Promise<string> {
  if (registeredFonts.has(fontPath)) return registeredFonts.get(fontPath) as string
  let key: unknown
  try {
    key = api.GlobalFonts.registerFromPath(fontPath, FONT_ALIAS)
  } catch (error) {
    throw new Error(
      'dsh-better-compact: could not load the fixed checkpoint font at ' + fontPath + ': ' + messageOf(error) +
        '. Re-download it from Better Compact settings.',
      { cause: error },
    )
  }
  if (key === null || key === undefined) {
    throw new Error(
      'dsh-better-compact: the fixed checkpoint font at ' + fontPath +
        ' is not a usable font file. Re-download it from Better Compact settings.',
    )
  }
  registeredFonts.set(fontPath, FONT_ALIAS)
  return FONT_ALIAS
}

/**
 * Build the CSS font shorthand used for every text run.
 * @param family - the registered fixed family.
 * @param size - font size in pixels.
 * @returns a canvas `font` value.
 */
function fontStack(family: string, size: number): string {
  return `${size}px "${family}", sans-serif`
}

/**
 * One-line error text for messages.
 * @param error - thrown value.
 * @returns its message, or its string form.
 */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Test whether a code point is a wide glyph (CJK, full-width form, emoji).
 *
 * Wide glyphs are the only characters allowed to break anywhere; Latin runs are
 * kept whole so words are not cut mid-token.
 * @param codePoint - the code point to classify.
 * @returns true when the glyph occupies a full em and may break on either side.
 */
function isWideCodePoint(codePoint: number): boolean {
  return (
    codePoint >= 0x1100 &&
    (codePoint <= 0x115f ||
      codePoint === 0x2329 ||
      codePoint === 0x232a ||
      (codePoint >= 0x2e80 && codePoint <= 0xa4cf && codePoint !== 0x303f) ||
      (codePoint >= 0xac00 && codePoint <= 0xd7a3) ||
      (codePoint >= 0xf900 && codePoint <= 0xfaff) ||
      (codePoint >= 0xfe30 && codePoint <= 0xfe6f) ||
      (codePoint >= 0xff00 && codePoint <= 0xff60) ||
      (codePoint >= 0xffe0 && codePoint <= 0xffe6) ||
      (codePoint >= 0x1f300 && codePoint <= 0x1f9ff) ||
      (codePoint >= 0x20000 && codePoint <= 0x3fffd))
  )
}

/**
 * Split one logical line into wrappable tokens.
 * @param line - one source line, tabs already expanded.
 * @returns tokens where wide glyphs stand alone, Latin runs and single spaces are whole.
 */
function tokenizeLine(line: string): string[] {
  const tokens: string[] = []
  let run = ''
  for (const char of line) {
    if (char === ' ' || char === '\t') {
      if (run !== '') {
        tokens.push(run)
        run = ''
      }
      tokens.push(char)
      continue
    }
    if (isWideCodePoint(char.codePointAt(0) ?? 0)) {
      if (run !== '') {
        tokens.push(run)
        run = ''
      }
      tokens.push(char)
      continue
    }
    run += char
  }
  if (run !== '') tokens.push(run)
  return tokens
}

/**
 * Wrap one logical line to the content width.
 * @param ctx - context whose font is already the body font.
 * @param line - one source line.
 * @param maxWidth - usable pixel width.
 * @returns the visual lines, never empty.
 */
function wrapLine(ctx: SKRSContext2D, line: string, maxWidth: number): string[] {
  const wrapped: string[] = []
  let current = ''
  for (const token of tokenizeLine(line)) {
    if (token === ' ' && current === '') continue
    if (ctx.measureText(current + token).width <= maxWidth) {
      current += token
      continue
    }
    if (current !== '') {
      wrapped.push(current.trimEnd())
      current = ''
      if (token === ' ') continue
    }
    if (ctx.measureText(token).width <= maxWidth) {
      current = token
      continue
    }
    for (const char of token) {
      if (current !== '' && ctx.measureText(current + char).width > maxWidth) {
        wrapped.push(current)
        current = ''
      }
      current += char
    }
  }
  if (current !== '' || wrapped.length === 0) wrapped.push(current)
  return wrapped
}

/**
 * Wrap a whole checkpoint text into visual lines.
 * @param ctx - context whose font is already the body font.
 * @param text - the checkpoint text.
 * @param maxWidth - usable pixel width.
 * @returns every visual line, in order; at least one (possibly empty) line.
 */
function wrapText(ctx: SKRSContext2D, text: string, maxWidth: number): string[] {
  const sourceLines = text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')
  while (sourceLines.length > 1 && sourceLines[sourceLines.length - 1]?.trim() === '') sourceLines.pop()
  const lines: string[] = []
  for (const line of sourceLines) lines.push(...wrapLine(ctx, line, maxWidth))
  return lines
}

/**
 * Group wrapped lines into pages and apply the page cap.
 *
 * A truncated last page reserves its final body line for the omission marker, so
 * every page — truncated or not — stays inside the line cap of its layout.
 * @param lines - every visual line of the summary.
 * @param maxPages - hard page cap, already normalized to >= 1.
 * @param maxLines - body lines one page may hold.
 * @returns the pages to render, how many lines the cap dropped, and the uncapped page count.
 */
function planPages(lines: readonly string[], maxPages: number, maxLines: number): PagePlan {
  const totalPages = Math.max(1, Math.ceil(lines.length / maxLines))
  const pageCount = Math.min(totalPages, maxPages)
  const truncated = totalPages > pageCount
  const pages: string[][] = []
  let consumed = 0
  for (let index = 0; index < pageCount; index += 1) {
    const capacity = index === pageCount - 1 && truncated ? maxLines - 1 : maxLines
    const slice = lines.slice(consumed, consumed + capacity)
    consumed += slice.length
    pages.push(slice)
  }
  if (pages.length === 0) pages.push([])
  return { pages, omitted: lines.length - consumed, totalPages }
}

/**
 * The line appended to a truncated last page, so nothing disappears silently.
 * @param omitted - how many wrapped body lines the page cap dropped.
 * @returns the marker line.
 */
function omissionMarker(omitted: number): string {
  return `… (${omitted} more line(s) omitted; the full checkpoint text stays in the session record)`
}

/** PNG signature: the 8 bytes every decoder checks first. */
const PNG_SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** CRC-32 lookup table for the PNG chunk trailer. */
const CRC_TABLE = ((): Uint32Array => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    table[index] = value >>> 0
  }
  return table
})()

/**
 * CRC-32 of one PNG chunk payload, as the format's chunk trailer requires.
 * @param bytes - the chunk type plus its data.
 * @returns the unsigned checksum.
 */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)) >>> 0
  return (crc ^ 0xffffffff) >>> 0
}

/**
 * Build one length-prefixed, CRC-trailed PNG chunk.
 * @param type - the 4-character chunk type.
 * @param data - the chunk payload.
 * @returns the encoded chunk.
 */
function pngChunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, checksum])
}

/**
 * Encode one page as an 8-bit greyscale PNG.
 *
 * The renderer draws only greys (`BACKGROUND_COLOR` through `BODY_COLOR`), so
 * dropping the colour channels is lossless while cutting the encoded size by
 * more than an order of magnitude — which is what keeps a page inside the
 * upstream byte target. Antialiasing is preserved as real grey levels, so the
 * text stays crisp at reading size.
 * @param pixels - the canvas's premultiplied RGBA bytes, row-major.
 * @param width - page width in pixels.
 * @param height - page height in pixels.
 * @returns the encoded PNG bytes.
 */
function encodeGrayscalePng(pixels: Uint8Array, width: number, height: number): Uint8Array {
  const stride = width + 1
  const raw = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride
    raw[rowStart] = 0
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4
      const alpha = pixels[offset + 3] ?? 0
      const luma =
        0.299 * (pixels[offset] ?? 0) + 0.587 * (pixels[offset + 1] ?? 0) + 0.114 * (pixels[offset + 2] ?? 0) + (255 - alpha)
      raw[rowStart + 1 + x] = luma >= 255 ? 255 : luma <= 0 ? 0 : Math.round(luma)
    }
  }

  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 0
  return new Uint8Array(
    Buffer.concat([
      Buffer.from(PNG_SIGNATURE),
      pngChunk('IHDR', header),
      pngChunk('IDAT', deflateSync(raw, { level: 9 })),
      pngChunk('IEND', new Uint8Array(0)),
    ]),
  )
}

/**
 * Render one page to PNG.
 * @param api - the loaded canvas module.
 * @param family - resolved CJK family.
 * @param bodyLines - body lines of this page, already wrapped and capped.
 * @param pageIndex - 1-based index of this page.
 * @param pageCount - total page count.
 * @param layout - body layout the page is drawn with.
 * @returns the encoded page.
 */
function renderPage(
  api: CanvasApi,
  family: string,
  bodyLines: readonly string[],
  pageIndex: number,
  pageCount: number,
  layout: BodyLayout,
  padding: number,
  showPageIndex: boolean,
  bottom: number,
): SummaryImagePage {
  const height = padding + bodyLines.length * layout.lineHeight + bottom
  const canvas = api.createCanvas(PAGE_WIDTH, height)
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'top'

  ctx.fillStyle = BACKGROUND_COLOR
  ctx.fillRect(0, 0, PAGE_WIDTH, height)

  ctx.fillStyle = BODY_COLOR
  ctx.font = fontStack(family, layout.fontSize)
  bodyLines.forEach((line, index) => {
    if (line !== '') ctx.fillText(line, padding, padding + index * layout.lineHeight)
  })

  if (showPageIndex) {
    ctx.fillStyle = BODY_COLOR
    ctx.font = fontStack(family, FOOTER_FONT_SIZE)
    ctx.textAlign = 'right'
    ctx.fillText(`${pageIndex}/${pageCount}`, PAGE_WIDTH - padding, height - bottom + 11)
  }

  return {
    data: encodeGrayscalePng(canvas.data(), PAGE_WIDTH, height),
    mediaType: 'image/png',
    name: `compaction-summary-${pageIndex}.png`,
    width: PAGE_WIDTH,
    height,
  }
}

/**
 * Wrap the request text and split it into pages for one body layout.
 * @param api - the loaded canvas module.
 * @param family - resolved CJK family.
 * @param text - the checkpoint text.
 * @param maxPages - hard page cap.
 * @param layout - body layout that drives both the wrap and the line cap.
 * @returns the page plan for that layout.
 */
function planRequest(
  api: CanvasApi,
  family: string,
  text: string,
  maxPages: number,
  layout: BodyLayout,
  contentWidth: number,
): PagePlan {
  const measureCtx = api.createCanvas(contentWidth, layout.lineHeight).getContext('2d')
  measureCtx.font = fontStack(family, layout.fontSize)
  const lines = wrapText(measureCtx, text, contentWidth)
  return planPages(lines, maxPages, layout.maxLines)
}

/** Required render options: the fixed face plus the page layout and cap. */
export interface SummaryImageRenderOptions {
  /** Absolute path of the installed fixed font file. */
  readonly fontPath: string
  /** Hard page cap; defaults to `SUMMARY_IMAGE_MAX_PAGES`. */
  readonly maxPages?: number
  /** Body size in pixels, 9–16; defaults to the measured optimum (12). */
  readonly fontSize?: number
  /** Body leading in pixels, 12–30 and at least fontSize + 3; defaults to 17. */
  readonly lineHeight?: number
  /** Page inset in pixels, 8–44; defaults to 22. */
  readonly padding?: number
  /** Draw the `n/total` page index; defaults to false. */
  readonly pageIndex?: boolean
}

/** Reject an out-of-range integer render option. */
function integerOption(value: number | undefined, fallback: number, label: string, min: number, max: number): number {
  const resolved = value ?? fallback
  if (!Number.isSafeInteger(resolved) || resolved < min || resolved > max) {
    throw new Error(`${label} must be an integer between ${min} and ${max}, got ${String(value)}`)
  }
  return resolved
}

/** Derive one layout from the page budget and the requested type size. */
function layoutFor(fontSize: number, lineHeight: number, padding: number, bottom: number): BodyLayout {
  const maxLines = Math.max(1, Math.floor((PAGE_MAX_HEIGHT - padding * 2 - bottom) / lineHeight))
  return { fontSize, lineHeight, maxLines }
}

/**
 * Render a checkpoint summary as PNG page image(s).
 *
 * The text is wrapped to a fixed 860px-wide white page with the requested
 * layout; when that needs more pages than `maxPages`, the text is re-wrapped
 * once with 2px smaller type so the summary still fits. Content beyond
 * `maxPages` after the retry is dropped with an explicit omission marker on the
 * last page, so the caller never receives an unbounded image list and nothing
 * disappears silently.
 * @param request - the checkpoint text and its caller-owned label.
 * @param options - the fixed font path, page cap, and body layout.
 * @returns one page per chunk of body text, in order; always at least one page.
 * @throws Error when an option is out of range, `@napi-rs/canvas` cannot load, or the fixed font is unusable.
 */
export async function renderSummaryImages(
  request: SummaryImageRequest,
  options: SummaryImageRenderOptions,
): Promise<readonly SummaryImagePage[]> {
  const maxPages = options.maxPages ?? SUMMARY_IMAGE_MAX_PAGES
  const limit = Number.isFinite(maxPages) ? Math.max(1, Math.trunc(maxPages)) : SUMMARY_IMAGE_MAX_PAGES
  const fontSize = integerOption(options.fontSize, DEFAULT_FONT_SIZE, 'fontSize', 9, 16)
  const lineHeight = integerOption(options.lineHeight, DEFAULT_LINE_HEIGHT, 'lineHeight', 12, 30)
  if (lineHeight < fontSize + 3) {
    throw new Error(`lineHeight (${lineHeight}) must be at least fontSize + 3 (${fontSize + 3})`)
  }
  const padding = integerOption(options.padding, DEFAULT_PADDING, 'padding', 8, 44)
  const pageIndex = options.pageIndex ?? false
  if (typeof pageIndex !== 'boolean') throw new Error(`pageIndex must be a boolean, got ${String(pageIndex)}`)
  const bottom = pageIndex ? FOOTER_HEIGHT : BOTTOM_PADDING
  const contentWidth = PAGE_WIDTH - padding * 2
  const defaultLayout = layoutFor(fontSize, lineHeight, padding, bottom)
  const compactLayout = layoutFor(Math.max(9, fontSize - 2), Math.max(12, lineHeight - 3), padding, bottom)
  const api = await loadCanvas()
  const family = await resolveFixedFont(api, options.fontPath)

  const defaultPlan = planRequest(api, family, request.text, limit, defaultLayout, contentWidth)
  const useCompact = defaultPlan.totalPages > limit
  const plan = useCompact
    ? planRequest(api, family, request.text, limit, compactLayout, contentWidth)
    : defaultPlan
  const layout = useCompact ? compactLayout : defaultLayout
  const pageCount = plan.pages.length

  return plan.pages.map((bodyLines, index) => {
    const isLast = index === pageCount - 1
    const finalLines = isLast && plan.omitted > 0 ? [...bodyLines, omissionMarker(plan.omitted)] : bodyLines
    return renderPage(api, family, finalLines, index + 1, pageCount, layout, padding, pageIndex, bottom)
  })
}
