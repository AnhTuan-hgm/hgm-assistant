import test from 'node:test'
import assert from 'node:assert/strict'
import { stripListMarkers, stripInline } from './strip.mjs'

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
