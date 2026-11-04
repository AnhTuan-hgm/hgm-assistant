import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

process.env.TURN_BUDGET_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'turn-budget-')), 'turn-budget.json')
const { DEFAULT_CAP, budgetOf, setCap, spendTurn, torontoDay } = await import('./turn-budget.mjs')

// 2026-11-04 15:00 Toronto (EST, UTC-5) and the next Toronto day
const DAY1 = Date.parse('2026-11-04T20:00:00Z')
const DAY2 = Date.parse('2026-11-05T14:00:00Z')

test('a turn counts against the agent: default cap 20, then the cap is reached', () => {
  assert.equal(torontoDay(DAY1), '2026-11-04')
  assert.deepEqual(budgetOf('sophia', DAY1), { used: 0, cap: DEFAULT_CAP, left: 20, reached: false })
  for (let n = 0; n < DEFAULT_CAP; n += 1) assert.equal(spendTurn('sophia', DAY1), true)
  assert.equal(spendTurn('sophia', DAY1), false, 'the 21st turn waits')
  assert.deepEqual(budgetOf('sophia', DAY1), { used: 20, cap: 20, left: 0, reached: true })
  assert.deepEqual(budgetOf('lucas', DAY1), { used: 0, cap: 20, left: 20, reached: false }, 'counts are per agent')
})

test('no agent, no count: a chat without an agent is never capped', () => {
  assert.equal(spendTurn('', DAY1), true)
  assert.equal(spendTurn(undefined, DAY1), true)
})

test('a new Toronto day starts every count and cap again', () => {
  assert.equal(budgetOf('sophia', DAY2).used, 0)
  assert.equal(budgetOf('sophia', DAY2).cap, DEFAULT_CAP)
  assert.equal(spendTurn('sophia', DAY2), true)
})

test('a raise lifts the cap for today; the count keeps going from where it was', () => {
  assert.deepEqual(setCap('emma', 25, DAY1), { used: 0, cap: 25, left: 25, reached: false })
  for (let n = 0; n < 25; n += 1) spendTurn('emma', DAY1)
  assert.equal(spendTurn('emma', DAY1), false)
  assert.equal(setCap('emma', 30, DAY1).left, 5)
  assert.equal(budgetOf('emma', DAY2).cap, DEFAULT_CAP, 'the raise ends with the day')
})

test('a cap must be a whole number of 1 or more', () => {
  assert.throws(() => setCap('sophia', 0, DAY1), /whole number/)
  assert.throws(() => setCap('sophia', 2.5, DAY1), /whole number/)
  assert.throws(() => setCap('sophia', Number.NaN, DAY1), /whole number/)
})
