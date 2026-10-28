import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inlineParts } from './inline.mjs'

test('inlineParts finds bold, code, links and bare URLs, and leaves the rest as text', () => {
  assert.deepEqual(inlineParts('2. **Due-soon reminders.** At 9:37 AM, see `lib/x.ts` or [the doc](https://a.b/c) and https://hiddengem.media/s/01.'), [
    { kind: 'text', text: '2. ' },
    { kind: 'bold', text: 'Due-soon reminders.' },
    { kind: 'text', text: ' At 9:37 AM, see ' },
    { kind: 'code', text: 'lib/x.ts' },
    { kind: 'text', text: ' or ' },
    { kind: 'link', text: 'the doc', href: 'https://a.b/c' },
    { kind: 'text', text: ' and ' },
    { kind: 'link', text: 'https://hiddengem.media/s/01', href: 'https://hiddengem.media/s/01' },
    { kind: 'text', text: '.' },
  ])
})

test('inlineParts reads a heading as bold, keeps an unclosed ** as typed, and makes no javascript: link', () => {
  assert.deepEqual(inlineParts('## Today\n**Half'), [{ kind: 'bold', text: 'Today' }, { kind: 'text', text: '\n**Half' }])
  assert.deepEqual(inlineParts('[x](javascript:alert(1))'), [{ kind: 'text', text: '[x](javascript:alert(1))' }])
})

test('inlineParts marks ==highlight==, without bold inside it, and leaves a lone == as text', () => {
  assert.deepEqual(inlineParts('Merge ==**PR #6** today== please, a == b'), [
    { kind: 'text', text: 'Merge ' },
    { kind: 'mark', text: 'PR #6 today' },
    { kind: 'text', text: ' please, a == b' },
  ])
})
