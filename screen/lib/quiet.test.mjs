import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cueAt, cueText, quietPhase } from './quiet.mjs'

test('quiet cycle: weekdays 09:00 to 17:00 Toronto, focus :00-:25 and :30-:55, break :25-:30 and :55-:00', () => {
  const at = (iso) => quietPhase(new Date(iso))
  assert.equal(at('2026-10-28T13:00:00Z'), 'focus') // Wed 09:00
  assert.equal(at('2026-10-28T13:24:59Z'), 'focus')
  assert.equal(at('2026-10-28T13:25:00Z'), 'break') // 09:25
  assert.equal(at('2026-10-28T13:30:00Z'), 'focus')
  assert.equal(at('2026-10-28T20:55:00Z'), 'break') // 16:55
  assert.equal(at('2026-10-28T21:00:00Z'), '') // 17:00, as before
  assert.equal(at('2026-10-28T12:59:00Z'), '') // 08:59
  assert.equal(at('2026-10-31T14:25:00Z'), '') // Sat
  assert.equal(at('2026-11-02T14:25:00Z'), 'break') // Mon 09:25 after the clocks went back (EST)
})

test("Sophia's lines: Break through a break, Back to work in focus's first 5 minutes, each half hour its own", () => {
  const at = (iso) => cueAt(new Date(iso))
  assert.deepEqual(at('2026-10-28T13:25:10Z'), { kind: 'break', key: at('2026-10-28T13:29:59Z').key })
  assert.equal(at('2026-10-28T13:30:00Z').kind, 'back')
  assert.equal(at('2026-10-28T13:34:59Z').kind, 'back')
  assert.equal(at('2026-10-28T13:35:00Z'), null)
  assert.notEqual(at('2026-10-28T13:00:00Z').key, at('2026-10-28T13:30:00Z').key)
  assert.equal(at('2026-10-28T21:00:00Z'), null, 'no Back to work at 17:00')
})

test('Back to work reads the three oldest cards; the rest stay on his to-do', () => {
  assert.equal(cueText('break'), 'Break.')
  assert.equal(cueText('back'), 'Back to work.')
  const card = (name, at) => ({ name, at, text: `Tap Run on the code change for ${name}` })
  const cards = [card('Leo', '2026-10-28T15:00:00Z'), card('Emma', '2026-10-28T13:00:00Z'), card('Lucas', '2026-10-28T14:00:00Z'), card('Sophia', '2026-10-28T16:00:00Z')]
  assert.equal(
    cueText('back', cards),
    'Back to work. Emma: Tap Run on the code change for Emma. Lucas: Tap Run on the code change for Lucas. Leo: Tap Run on the code change for Leo. 1 more is on your to-do.',
  )
})
