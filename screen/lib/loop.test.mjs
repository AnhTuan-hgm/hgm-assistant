import test from 'node:test'
import assert from 'node:assert/strict'
import { slotAt, tick } from './loop.mjs'

// 2026-10-16 is a Friday on EDT (UTC-4); 2026-11-02 is a Monday on EST (UTC-5), the first weekday after the clocks change.
test('slotAt: weekdays Toronto time, /morning 09:00, /midday on the half hour 09:30 to 16:30, /eod 17:00', () => {
  const at = (iso) => slotAt(new Date(iso))
  assert.equal(at('2026-10-16T13:00:00Z'), '/morning') // 09:00 EDT
  assert.equal(at('2026-10-16T13:30:00Z'), '/midday')
  assert.equal(at('2026-10-16T14:00:00Z'), '/midday')
  assert.equal(at('2026-10-16T20:30:00Z'), '/midday') // 16:30, the last one
  assert.equal(at('2026-10-16T21:00:00Z'), '/eod') // 17:00
  assert.equal(at('2026-10-16T21:30:00Z'), null)
  assert.equal(at('2026-10-16T13:15:00Z'), null)
  assert.equal(at('2026-10-16T12:30:00Z'), null) // 08:30, before the day
  assert.equal(at('2026-10-17T13:00:00Z'), null) // Saturday
  assert.equal(at('2026-11-02T14:00:00Z'), '/morning') // 09:00 EST
  assert.equal(at('2026-11-02T13:00:00Z'), null) // 08:00 EST, the EDT hour no longer
})

test('tick: one run per due minute, skipped when the brain is mid-turn', () => {
  const asked = []
  const brain = { busy: false, ask: (text, opts) => asked.push([text, opts]) }
  const state = { last: 0 }
  const nine = new Date('2026-10-16T13:00:05Z')
  assert.equal(tick(nine, state, () => brain), '/morning started')
  assert.equal(tick(new Date('2026-10-16T13:00:45Z'), state, () => brain), null) // same minute
  assert.equal(tick(new Date('2026-10-16T13:10:00Z'), state, () => brain), null) // nothing due
  brain.busy = true
  assert.equal(tick(new Date('2026-10-16T13:30:00Z'), state, () => brain), '/midday skipped: a turn is in progress')
  brain.busy = false
  assert.equal(tick(new Date('2026-10-16T13:30:40Z'), state, () => brain), null) // skipped means skipped, not retried
  assert.deepEqual(asked, [['/morning', { scheduled: true }]])
})
