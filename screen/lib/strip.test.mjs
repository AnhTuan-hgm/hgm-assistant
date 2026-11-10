import test from 'node:test'
import assert from 'node:assert/strict'
import { stripListMarkers, stripInline, splitLong, splitFences } from './strip.mjs'

test('list markers: bullets at line starts are removed', () => {
  assert.equal(stripListMarkers('- one\n* two\n+ three'), 'one\ntwo\nthree')
})

test('list markers: numbered markers with a dot or a parenthesis are removed', () => {
  assert.equal(stripListMarkers('1. one\n12) two'), 'one\ntwo')
})

test('list markers: an indented marker is removed too', () => {
  assert.equal(stripListMarkers('- one\n  - nested'), 'one\nnested')
})

test('list markers: a number mid-line is not a marker', () => {
  for (const text of ['I have 3. Then', 'It costs 3.5 million', 'Down -5 degrees', '**Bold** start', 'Well - maybe']) {
    assert.equal(stripListMarkers(text), text)
  }
})

test('list markers: a marker stays until the whitespace after it has arrived', () => {
  for (const partial of ['1.', '-', '12)', 'one\n2.']) assert.equal(stripListMarkers(partial), partial)
})

test('list markers: a buffer grown one character at a time ends up clean', () => {
  let buf = ''
  for (const ch of '1. Buy milk\n2. Call Bob\n') buf = stripListMarkers(buf + ch)
  assert.equal(buf, 'Buy milk\nCall Bob\n')
})

test('inline: a fenced code block becomes "code omitted."', () => {
  assert.equal(stripInline('Run ```npm test``` first'), 'Run code omitted. first')
  const multi = stripInline('Try:\n```js\nconst a = 1\n```\nDone')
  assert.ok(multi.includes('code omitted.') && !multi.includes('const'))
})

test('inline: inline code spans are removed', () => {
  assert.equal(stripInline('Run `npm test` now'), 'Run now')
})

test('inline: a markdown link keeps only its text', () => {
  assert.equal(stripInline('See [the docs](https://example.com/docs) today'), 'See the docs today')
})

test('inline: bare URLs become the word link, underscores and all', () => {
  assert.equal(stripInline('Open https://example.com/a_b?x=1 or http://example.org now'), 'Open link or link now')
})

test('inline: # * _ > | ~ are removed', () => {
  assert.equal(stripInline('## **Bold** _it_ > quote | cell ~ end'), 'Bold it quote cell end')
  assert.equal(stripInline('***'), '')
})

test('inline: a marker inside a word leaves a space, like the Stop-hook voice does', () => {
  assert.equal(stripInline('snake_case'), 'snake case')
})

test('inline: runs of spaces and tabs collapse and the result is trimmed', () => {
  assert.equal(stripInline('  a \t b    c \t'), 'a b c')
})

test('splitLong: a short chunk comes back as it is, and so does one of exactly 900 characters', () => {
  assert.deepEqual(splitLong('A short chunk.'), ['A short chunk.'])
  const exact = 'aaaa '.repeat(179) + 'bbbbb'
  assert.equal(exact.length, 900)
  assert.deepEqual(splitLong(exact), [exact])
})

test('splitLong: 2000 characters of words are cut at whitespace into pieces of at most 900 that re-join to the original', () => {
  const words = Array.from({ length: 400 }, (_, i) => String(i).padStart(i === 399 ? 5 : 4, '0'))
  const text = words.join(' ')
  assert.equal(text.length, 2000)
  const pieces = splitLong(text)
  assert.equal(pieces.length, 3, 'filled greedily, 2000 characters take three pieces of at most 900')
  for (const p of pieces) assert.ok(p.length > 0 && p.length <= 900 && p === p.trim(), `bad piece of length ${p.length}`)
  assert.equal(pieces.join(' '), text)
})

test('splitLong: 1000 characters with no whitespace are cut hard at 900', () => {
  assert.deepEqual(splitLong('x'.repeat(1000)), ['x'.repeat(900), 'x'.repeat(100)])
})

test('splitLong: the limit is a parameter', () => {
  assert.deepEqual(splitLong('one two three four', 9), ['one two', 'three', 'four'])
})

test('splitLong: a piece carries no whitespace from the cut, and blank input gives no pieces', () => {
  assert.deepEqual(splitLong('aaa  bbb', 5), ['aaa', 'bbb'])
  assert.deepEqual(splitLong(' \n '), [])
})

test('splitFences: a whole fence is "code omitted.", an open one waits with what follows it', () => {
  assert.deepEqual(splitFences('Run this:\n```sql\nselect a. b from t;\n```\nThen tell me.'), {
    ready: 'Run this:\n code omitted. \nThen tell me.',
    held: '',
  })
  assert.deepEqual(splitFences('Run this:\n```sql\nselect a. b'), { ready: 'Run this:\n', held: '```sql\nselect a. b' })
})

test('stripInline: a ==highlight== is said without its marks', () => {
  assert.equal(stripInline('Merge ==PR #6== today.'), 'Merge PR 6 today.')
})

test("a reply's callout mark is not read out", () => {
  assert.equal(stripInline('> [!warning] Leshan has to sign off first.'), 'Leshan has to sign off first.')
  assert.equal(stripInline('> [!SUCCESS] The deck is live.'), 'The deck is live.')
})
