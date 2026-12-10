import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  EXACT_STRINGS_MAX_CHARS,
  EXACT_STRINGS_MAX_ITEMS,
  extractExactStrings,
  formatExactStrings,
} from '../src/exact-strings.ts'

test('exact strings keep first-appearance order across paths, versions, hashes and ids', () => {
  const text = [
    '# Checkpoint',
    'Pinned @betteroffice/fonts-cjk@0.4.2 renders 0.2.3-alpha.3 at packages/dsh-better-compact/src/summary-image.ts.',
    'The cache file is noto-sans-sc.otf with sha256 faa6c9df652116dde789d351359f3d7e5d2285a2b2a1f04a2d7244df706d5ea9.',
    'Follow-up call_00_QGcMkOtx031JIhZzvWTw4813 answered in /tmp/a3rt2/home/profiles/web.',
    'A plain sentence about the release stays out.',
  ].join('\n')
  const strings = extractExactStrings(text)
  assert.deepEqual(strings, [
    '@betteroffice/fonts-cjk@0.4.2',
    '0.2.3-alpha.3',
    'packages/dsh-better-compact/src/summary-image.ts',
    'noto-sans-sc.otf',
    'faa6c9df652116dde789d351359f3d7e5d2285a2b2a1f04a2d7244df706d5ea9',
    'call_00_QGcMkOtx031JIhZzvWTw4813',
    '/tmp/a3rt2/home/profiles/web',
  ])
})

test('a longer match replaces the shorter match it contains', () => {
  const strings = extractExactStrings('See packages/dsh-better-compact/src/summary-image.ts now.')
  assert.deepEqual(strings, ['packages/dsh-better-compact/src/summary-image.ts'])
})

test('generic file names and ordinary prose are not repeated', () => {
  const strings = extractExactStrings('Read package.json, then ship the release with care.')
  assert.equal(strings.some((value) => value === 'package.js' || value === 'package.json'), false)
  assert.deepEqual(strings, [])
})

test('the list is capped by item count and characters', () => {
  const lines = Array.from({ length: 64 }, (_, index) => `- packages/dsh-better-compact/src/generated-${index}.ts`)
  const strings = extractExactStrings(lines.join('\n'))
  assert.ok(strings.length <= EXACT_STRINGS_MAX_ITEMS)
  assert.ok(strings.reduce((total, value) => total + value.length + 3, 0) <= EXACT_STRINGS_MAX_CHARS + 1)
})

test('the model-facing block is empty for no strings and cited otherwise', () => {
  assert.equal(formatExactStrings([]), '')
  const block = formatExactStrings(['0.2.3-alpha.3', '/tmp/a3rt2/home/profiles/web'])
  assert.match(block, /^Exact strings repeated from the checkpoint/)
  assert.match(block, /- 0\.2\.3-alpha\.3/)
  assert.match(block, /- \/tmp\/a3rt2\/home\/profiles\/web/)
})
