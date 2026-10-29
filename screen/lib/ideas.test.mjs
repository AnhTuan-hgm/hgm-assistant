import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-ideas-'))
process.env.IDEAS_FILE = path.join(dir, 'ideas.json')
process.env.IDEA_VERDICTS_FILE = path.join(dir, 'idea-verdicts.json')
process.env.ORDER_FILE = path.join(dir, 'order.json')
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
const { approvedIdeas, decide, ideas, parseIdeas, takeIdea } = await import('./ideas.mjs')
const { orderOf } = await import('./order.mjs')
const { recentReports } = await import('./reports.mjs')

test('parseIdeas reads the JSON array in Olivia\'s answer and drops what is not an idea', () => {
  const answer = 'Here you go:\n[{"title": " Self-serve page edits ", "why": "Clients wait days for copy changes."}, {"title": ""}, {"why": "no title"}, {"title": "Status emails"}]\nThanks'
  assert.deepEqual(parseIdeas(answer), [
    { title: 'Self-serve page edits', why: 'Clients wait days for copy changes.' },
    { title: 'Status emails', why: '' },
  ])
  assert.deepEqual(parseIdeas('no list here'), [])
  assert.deepEqual(parseIdeas('[not json]'), [])
})

test('Approve hands an idea to Leo at the top of his to-do and tells Sophia; Not now hides one for 30 days', () => {
  const now = Date.now()
  const list = [
    { title: 'Expected-by date', why: 'Clients chase due dates in Chat.' },
    { title: 'Status emails', why: 'Clients ask where things are.' },
  ]
  // written just now, so reading it starts no Olivia run
  fs.writeFileSync(process.env.IDEAS_FILE, JSON.stringify({ at: new Date(now).toISOString(), ideas: list }))
  fs.writeFileSync(process.env.ORDER_FILE, JSON.stringify({ leo: ['asana:2'] }))
  decide('Expected-by date', 'approve', now)
  assert.deepEqual(orderOf('leo'), ['idea:Expected-by date', 'asana:2'])
  assert.match(recentReports(1)[0].said, /^AnhTuan approved Olivia's portal idea "Expected-by date"\. It is at the top of Leo's to-do/)
  decide('Expected-by date', 'approve', now + 1000) // a second tap
  assert.equal(recentReports(5).length, 1, 'told once')
  assert.deepEqual(approvedIdeas(now), [{ title: 'Expected-by date', why: 'Clients chase due dates in Chat.', at: new Date(now).toISOString(), taken: '' }])
  takeIdea('Expected-by date', now)
  assert.equal(approvedIdeas(now)[0].taken, new Date(now).toISOString())
  assert.deepEqual(approvedIdeas(now + 15 * 24 * 3600_000), [], 'off his to-do after 14 days')

  decide('Status emails', 'later', now)
  const shown = ideas({ now }).ideas
  assert.deepEqual(shown.map((i) => i.title), ['Expected-by date'])
  assert.equal(shown[0].approved, new Date(now).toISOString())
  const later = now + 31 * 24 * 3600_000
  fs.writeFileSync(process.env.IDEAS_FILE, JSON.stringify({ at: new Date(later).toISOString(), ideas: list }))
  assert.deepEqual(ideas({ now: later }).ideas.map((i) => i.title), ['Expected-by date', 'Status emails'], 'back after 30 days')
  assert.throws(() => decide('Not on her list', 'approve', now), /no longer on her list/)
  assert.throws(() => decide('Status emails', 'merge', now), /approve or later/)
})
