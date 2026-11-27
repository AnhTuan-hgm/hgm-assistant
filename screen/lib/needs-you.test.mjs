import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askKind, needsYou, needsYouList, reportFor } from './needs-you.mjs'

const t = (min) => new Date(Date.parse('2026-11-05T15:00:00Z') - min * 60_000).toISOString()
const item = (key, agent, min, proposal) => ({ key, agent, name: agent, at: t(min), text: key, proposal })

test('groups one row per agent, by most urgent ask, oldest wait first', () => {
  const items = [
    item('q1', 'emma', 50),
    item('fix1', 'lucas', 30, { kind: 'fix' }),
    item('push1', 'olivia', 5, { kind: 'push' }),
    item('q2', 'olivia', 90), // older, but a question: the row stays in Ready to ship
    item('cmd1', 'mike', 40, { kind: 'command' }),
    item('draft1', 'emma', 10, { id: 'p', space: 's', text: 'hi' }),
    item('step1', 'luke', 60, { kind: 'step' }),
  ]
  const groups = needsYou(items)
  assert.deepEqual(groups.map((g) => [g.id, g.rows.map((r) => r.agent)]), [
    ['ship', ['olivia', 'emma']], // olivia's oldest ask is 90 min old, emma's 50
    ['approve', ['luke', 'mike', 'lucas']], // 60, 40, 30
  ])
  const olivia = groups[0].rows[0]
  assert.deepEqual(olivia.asks.map((a) => a.key), ['push1', 'q2'], 'sub-rows: most urgent group first')
  assert.equal(olivia.at, t(90), 'the row waits as long as its oldest ask')
  assert.equal(askKind(items[5]), 'send')
  assert.equal(needsYou(items, new Set(['push1', 'q2']))[0].rows.some((r) => r.agent === 'olivia'), false, 'a handled ask leaves; its last one takes the row')
})

test('the right column lists each ask in its own group, oldest first', () => {
  const items = [
    item('q1', 'emma', 50),
    item('fix1', 'lucas', 30, { kind: 'fix' }),
    item('push1', 'olivia', 5, { kind: 'push' }),
    item('q2', 'olivia', 90), // olivia's row sits in Ready to ship; her question is a Question here
    item('cmd1', 'mike', 40, { kind: 'command' }),
    item('draft1', 'emma', 10, { id: 'p', space: 's', text: 'hi' }),
    item('step1', 'luke', 60, { kind: 'step' }),
  ]
  assert.deepEqual(needsYouList(items).map((g) => [g.id, g.asks.map((a) => a.key)]), [
    ['ship', ['draft1', 'push1']],
    ['approve', ['step1', 'cmd1', 'fix1']],
    ['question', ['q2', 'q1']],
  ])
  assert.deepEqual(needsYouList(items, new Set(['draft1', 'push1'])).map((g) => g.id), ['approve', 'question'], 'a group with nothing left goes')
})

test('Hear picks the ask chat report, else the latest, else none', () => {
  const reports = [
    { agent: 'emma', chat: 'c1', at: '2026-11-05T10:00:00Z', said: 'one' },
    { agent: 'emma', chat: 'c2', at: '2026-11-05T11:00:00Z', said: 'two' },
  ]
  assert.equal(reportFor(reports, 'emma', 'c1').said, 'one')
  assert.equal(reportFor(reports, 'emma', 'zz').said, 'two')
  assert.equal(reportFor(reports, 'emma', '').said, 'two')
  assert.equal(reportFor(reports, 'lucas', 'c1'), null)
})
