import assert from 'node:assert/strict'
import test from 'node:test'
import { addDays, calendarItems, finished, oneLine, prOf, weekOf, whatDone } from './team-calendar.mjs'

test('a week runs Sunday to Saturday around the day', () => {
  assert.deepEqual(weekOf('2026-11-09'), ['2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14'])
  assert.deepEqual(weekOf('2026-11-08')[0], '2026-11-08')
  assert.equal(addDays('2026-11-30', 7), '2026-12-07')
})

test("each due task sits on its day on its agent's list, each report on the Toronto day it came", () => {
  const groups = {
    overdue: [{ gid: '1', name: 'Fix the portal ticket form', due: '2026-11-06', url: 'u1', projects: [] }],
    today: [{ gid: '2', name: 'Call with Leshan', due: '2026-11-09', url: 'u2', projects: [] }],
    upcoming: [{ gid: '3', name: 'Flohom website footer', due: '2026-11-12', url: 'u3', projects: [] }],
    none: [{ gid: '4', name: 'Screen light mode', due: '', url: 'u4', projects: [] }],
  }
  // 01:30 UTC on the 10th is still the 9th in Toronto
  const reports = [
    { id: 'r1', at: '2026-11-10T01:30:00Z', agent: 'lucas', chat: 'c1', asked: 'x', said: '**Lucas:** Done\nFooter fixed. https://github.com/x/pull/1' },
    // a research turn or a Chat check is not a finished job
    { id: 'r2', at: '2026-11-09T15:00:00Z', agent: 'lucas', chat: 'c2', asked: 'y', said: "**Guesty's webhooks are a different shape.**" },
  ]
  const { days, undated } = calendarItems(groups, reports, '2026-11-09')
  assert.deepEqual(days['2026-11-06'].map((i) => [i.agent, i.late]), [['luke', true]])
  assert.deepEqual(days['2026-11-09'].map((i) => [i.kind, i.agent, i.title]), [
    ['due', 'sophia', 'Call with Leshan'],
    ['done', 'lucas', 'Footer fixed.'],
  ])
  assert.deepEqual(days['2026-11-12'].map((i) => i.agent), ['lucas'])
  assert.deepEqual(undated.map((i) => i.agent), ['olivia'])
})

test('a report shows one line', () => {
  assert.equal(oneLine('**Emma:** 3 still need someone.\nMore here'), '3 still need someone.')
})

test('a finished job says Done first; what it did and its PR come out of it', () => {
  const r = { said: '**Mike:** **Done**\nDeck titles are 48px. https://github.com/hgmwebteam/HiddenGem-Media/pull/196' }
  assert.equal(finished(r), true)
  assert.equal(finished({ said: '**Lucas:** Not done: the build fails.' }), false)
  assert.equal(finished({ said: 'Emma: 3 still need someone.' }), false)
  assert.equal(whatDone(r), 'Deck titles are 48px.')
  assert.equal(prOf(r.said), 'https://github.com/hgmwebteam/HiddenGem-Media/pull/196')
  assert.equal(prOf('no link'), '')
})

test('a task he scheduled for an agent sits on its day, after what is due and before what is done', () => {
  const groups = { overdue: [], today: [{ gid: '2', name: 'Call with Leshan', due: '2026-11-09', url: 'u2', projects: [] }], upcoming: [], none: [] }
  const reports = [{ id: 'r1', at: '2026-11-09T16:00:00Z', agent: 'lucas', chat: 'c1', asked: 'x', said: '**Lucas:** Done\nFooter fixed.' }]
  const queues = { leo: [{ id: 'q1', text: 'Review the SOP PRs', when: '2026-11-09T22:30:00Z' }, { id: 'q2', text: 'no time' }] }
  const { days } = calendarItems(groups, reports, '2026-11-09', queues)
  assert.deepEqual(days['2026-11-09'].map((i) => [i.kind, i.agent]), [['due', 'sophia'], ['scheduled', 'leo'], ['done', 'lucas']])
})
