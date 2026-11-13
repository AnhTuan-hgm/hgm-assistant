import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quietPhase } from './quiet.mjs'

test('working day: weekdays 09:00 to 17:00 Toronto, with no break inside it', () => {
  const at = (iso) => quietPhase(new Date(iso))
  assert.equal(at('2026-10-28T13:00:00Z'), true) // Wed 09:00
  assert.equal(at('2026-10-28T13:25:00Z'), true) // 09:25, a break until 2026-11-13
  assert.equal(at('2026-10-28T20:55:00Z'), true) // 16:55, the same
  assert.equal(at('2026-10-28T20:59:59Z'), true)
  assert.equal(at('2026-10-28T21:00:00Z'), false) // 17:00
  assert.equal(at('2026-10-28T12:59:00Z'), false) // 08:59
  assert.equal(at('2026-10-31T14:25:00Z'), false) // Sat
  assert.equal(at('2026-11-02T14:25:00Z'), true) // Mon 09:25 after the clocks went back (EST)
  assert.equal(at('2026-11-02T13:59:00Z'), false) // Mon 08:59 EST
})
