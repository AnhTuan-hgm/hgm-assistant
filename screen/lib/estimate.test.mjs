import test from 'node:test'
import assert from 'node:assert/strict'
import { WORK_ASK, estimate, jobTimes, workTimes } from './estimate.mjs'

const T0 = Date.parse('2026-10-30T14:00:00Z')
const iso = (min) => new Date(T0 + min * 60_000).toISOString()
// one chat with a code change card for `repo` run at minute `at`, and its job's end: a done stamp, or (old card) a reply
const job = (repo, at, took, { size, old = false } = {}) => ({
  turns: [
    { role: 'assistant', text: 'card', at: iso(at - 1), proposal: { kind: 'fix', repo, ask: 'x', ran: iso(at), ...(size && { size }), ...(!old && { done: iso(at + took) }) } },
    { role: 'assistant', text: 'job', at: iso(at + took) },
  ],
})

test("jobTimes: a developer's jobs that ended, newest first, from the done stamp or, on an old card, the first reply after Run", () => {
  const chats = [job('hgm-doc', 0, 10, { size: 'medium' }), job('hgm-doc', 60, 7, { old: true }), job('stay-on-30a', 30, 50), { turns: [{ role: 'assistant', proposal: { kind: 'fix', repo: 'hgm-doc', ask: 'x' } }] }]
  assert.deepEqual(jobTimes('Luke', chats), [{ size: '', min: 7, ran: iso(60) }, { size: 'medium', min: 10, ran: iso(0) }])
  assert.deepEqual(jobTimes('Lucas', chats).map((j) => j.min), [50])
  const many = Array.from({ length: 25 }, (_, n) => job('hgm-doc', n * 60, 5))
  assert.equal(jobTimes('Luke', many).length, 20, 'only the newest 20 count')
})

test("workTimes: an agent's own work turns, from the You line to the last reply before his next line, newest first", () => {
  const you = (at, text = `${WORK_ASK}x`) => ({ role: 'you', text, at: iso(at) })
  const reply = (at) => ({ role: 'assistant', text: 'r', at: iso(at) })
  const chats = [
    { agent: 'luke', turns: [you(0), reply(3), reply(6), you(10, 'and this?'), reply(11), you(20), reply(28), you(40)] },
    { agent: 'mike', turns: [you(0), reply(50)] },
    { agent: 'luke', turns: [you(60, 'a line he typed'), reply(70)] },
  ]
  assert.deepEqual(workTimes('luke', chats), [{ size: '', min: 8, ran: iso(20) }, { size: '', min: 6, ran: iso(0) }], 'one still running has no time yet')
})

test('estimate: the middle half of the jobs of that size, else of all their jobs, else nothing', () => {
  const jobs = (size, ...mins) => mins.map((min) => ({ size, min }))
  const medium = jobs('medium', 8, 10, 12, 15, 20)
  assert.deepEqual(estimate([...medium, ...jobs('simple', 2, 3)], 'medium'), { low: 10, high: 15, n: 5, sized: true })
  // two complex jobs are too few: all seven count
  assert.deepEqual(estimate([...medium, ...jobs('complex', 40, 60)], 'complex'), { low: 11, high: 30, n: 7, sized: false })
  assert.equal(estimate(jobs('', 5, 9), 'simple'), null, 'fewer than 3 jobs: no number at all')
  assert.deepEqual(estimate(jobs('', 0.2, 0.4, 0.3)), { low: 1, high: 1, n: 3, sized: false }, 'never under a minute')
})
