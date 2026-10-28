import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-work-'))
process.env.WORK_FILE = path.join(dir, 'work.json')
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
const { pickWork, startWork } = await import('./work.mjs')
const { workSlotAt } = await import('./loop.mjs')

const tasks = [
  { gid: '1', name: 'Grocery run', projects: [], url: 'u1' }, // not web work: nobody's
  { gid: '2', name: 'Portal: ticket system add request', projects: [], url: 'u2' }, // Leo
  { gid: '3', name: 'Stay on 30a footer links', projects: [], url: 'u3' }, // Lucas
  { gid: '4', name: 'CRM sync to onboarding', projects: [], url: 'u4' }, // Leo
]
const inbox = [
  { space: 'spaces/A', where: 'TEAM', from: 'Dustin', what: 'Lunch order', next: '', owner: 'team' },
  { space: 'spaces/B', where: 'FLOHOM', from: 'Guest Relations', what: 'Cannot sign in.', next: 'Reply.', owner: 'AnhTuan' },
]

test('each agent picks the next item of their own, skips what was tried this week, and takes it again after', () => {
  const now = Date.parse('2026-10-28T15:00:00Z')
  assert.equal(pickWork('leo', { tasks, now }).key, 'asana:2')
  assert.equal(pickWork('lucas', { tasks, now }).key, 'asana:3')
  assert.match(pickWork('lucas', { tasks, now }).ask, /^Work on my Asana task "Stay on 30a footer links" \(u3\)/)
  assert.equal(pickWork('leo', { tasks, tried: { 'asana:2': new Date(now - 3600_000).toISOString() }, now }).key, 'asana:4')
  assert.equal(pickWork('leo', { tasks, tried: { 'asana:2': new Date(now - 8 * 24 * 3600_000).toISOString() }, now }).key, 'asana:2')
  const emma = pickWork('emma', { inbox, now })
  assert.equal(emma.key, 'emma:spaces/B:Cannot sign in.', 'not the team-only item')
  assert.match(emma.ask, /do the next step: Reply\./)
  assert.equal(pickWork('olivia', { tasks, inbox, now }), null)
})

test('a work slot starts one turn per idle agent, skips a busy one, and the next slot moves on', async () => {
  const asked = []
  const brains = { leo: { busy: false }, lucas: { busy: true }, emma: { busy: false } }
  for (const [id, b] of Object.entries(brains)) b.ask = (text, opts) => asked.push([id, text, opts.scheduled])
  const brainFor = (agent) => brains[agent]
  const lines = await startWork({ brainFor, tasks, inbox })
  assert.deepEqual(lines, ['leo: asana:2', 'lucas: busy, skipped', 'emma: emma:spaces/B:Cannot sign in.'])
  assert.equal(asked.length, 2)
  assert.match(asked[0][1], /^On your own, from your to-do \(nobody asked yet\): Work on my Asana task "Portal/)
  assert.equal(asked[0][2], true)
  const next = await startWork({ brainFor, tasks, inbox })
  assert.deepEqual(next, ['leo: asana:4', 'lucas: busy, skipped'], 'Leo moves on; Emma has nothing new')
})

test('work slots: weekdays at :15 and :45 from 09:15 to 16:45 Toronto', () => {
  const at = (iso) => workSlotAt(new Date(iso))
  assert.equal(at('2026-10-28T13:15:00Z'), true) // Wed 09:15
  assert.equal(at('2026-10-28T20:45:00Z'), true) // Wed 16:45
  assert.equal(at('2026-10-28T13:00:00Z'), false) // Wed 09:00, Sophia's /morning
  assert.equal(at('2026-10-28T13:30:00Z'), false) // Wed 09:30, her /midday
  assert.equal(at('2026-10-28T21:15:00Z'), false) // Wed 17:15
  assert.equal(at('2026-10-31T14:15:00Z'), false) // Sat
})
