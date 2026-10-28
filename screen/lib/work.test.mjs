import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-work-'))
process.env.WORK_FILE = path.join(dir, 'work.json')
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
process.env.PAUSE_FILE = path.join(dir, 'pause.json')
const { pickWork, startWork, standingYes, openRuns } = await import('./work.mjs')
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
  for (const [id, b] of Object.entries(brains)) {
    b.ask = (text, opts) => asked.push([id, text, opts.scheduled])
    b.emitter = new EventEmitter()
  }
  const brainFor = (agent) => brains[agent]
  const lines = await startWork({ brainFor, tasks, inbox })
  assert.deepEqual(lines, ['leo: asana:2', 'lucas: busy, skipped', 'emma: emma:spaces/B:Cannot sign in.'])
  assert.equal(asked.length, 2)
  assert.match(asked[0][1], /^On your own, from your to-do \(nobody asked yet\): Work on my Asana task "Portal/)
  assert.equal(asked[0][2], true)
  const next = await startWork({ brainFor, tasks, inbox })
  assert.deepEqual(next, ['leo: asana:4', 'lucas: busy, skipped'], 'Leo moves on; Emma has nothing new')
})

test('work checks: weekdays every 5 minutes from 09:05 to 16:55 Toronto', () => {
  const at = (iso) => workSlotAt(new Date(iso))
  assert.equal(at('2026-10-28T13:05:00Z'), true) // Wed 09:05
  assert.equal(at('2026-10-28T13:30:00Z'), true) // Wed 09:30
  assert.equal(at('2026-10-28T20:55:00Z'), true) // Wed 16:55
  assert.equal(at('2026-10-28T13:07:00Z'), false) // Wed 09:07
  assert.equal(at('2026-10-28T13:00:00Z'), false) // Wed 09:00, Sophia's /morning
  assert.equal(at('2026-10-28T21:00:00Z'), false) // Wed 17:00
  assert.equal(at('2026-10-31T14:15:00Z'), false) // Sat
})

test("Leo's plate: code changes for his repos from any chat, Emma's items for him, and the tasks he worked on", async () => {
  const { saveChat } = await import('./chats.mjs')
  const { agentJobs } = await import('./work.mjs')
  const now = new Date().toISOString()
  const card = (repo, ran) => ({ role: 'assistant', text: 'x', proposal: { id: repo, kind: 'fix', repo, ask: `Fix ${repo}`, ...(ran && { ran }) } })
  saveChat({ id: '33333333-3333-4333-8333-333333333333', title: 'Ask Claude · Nicole', createdAt: now, updatedAt: now, claudeSessionId: '', turns: [card('HiddenGem-Media', now), card('stay-on-30a')] })
  fs.writeFileSync(process.env.EMMA_FILE, JSON.stringify({ checked: now, seen: '', items: [{ space: 'spaces/C', where: 'Portal', from: 'Gillian', when: now, what: 'Recipients list.', next: 'Ship it.', owner: 'Leo' }] }))
  const leo = agentJobs('leo')
  assert.deepEqual(leo.handed.map((j) => j.title).sort(), ['Code change in HiddenGem-Media', 'Gillian · Portal'])
  const fix = leo.handed.find((j) => j.kind === 'fix')
  assert.equal(fix.ran, now)
  assert.equal(fix.from, 'Ask Claude · Nicole')
  assert.match(leo.handed.find((j) => j.kind === 'emma').ask, /^Emma flagged this for you: Gillian in Portal/)
  assert.deepEqual(Object.keys(leo.worked), ['2', '4'], 'from the work slots above')
  assert.deepEqual(agentJobs('lucas').handed.map((j) => j.title), ['Code change in stay-on-30a'])
})

/** A Work chat's brain as standingYes sees it: its chat, its events, and runFix marking the card as the real one does. */
function workChat(id, agent) {
  const at = new Date().toISOString()
  const brain = { busy: false, ran: [], emitter: new EventEmitter(), ask: () => {} }
  brain.chat = { id, title: 'Work', createdAt: at, updatedAt: at, claudeSessionId: '', agent, turns: [] }
  brain.runFix = (p) => {
    if (brain.busy) throw new Error('busy')
    brain.busy = true
    p.ran = new Date().toISOString()
    brain.ran.push(p.id)
  }
  // a turn ends: its reply (with a card) saved, then turn_end, as Brain.handle does
  brain.end = (text, proposal = null, ev = {}) => {
    brain.busy = false
    brain.chat.turns.push({ role: 'assistant', text, ...(proposal && { proposal }) })
    brain.emitter.emit('event', { type: 'turn_end', ...ev })
  }
  return brain
}
const until = async (ok) => {
  for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 10))
}
const pr = (n) => `https://github.com/AnhTuan-hgm/hgm-doc/pull/${n}`

test('standing yes: a card ending a Work turn on his Asana task runs by itself, at most 2 open PRs per agent', async () => {
  const leo = workChat('44444444-4444-4444-8444-444444444444', 'leo')
  const states = {}
  const opts = { brainFor: () => leo, check: async (url) => states[url] ?? 'OPEN' }
  const card = (id) => ({ id, kind: 'fix', repo: 'hgm-doc', ask: `Change ${id}` })
  await startWork({ ...opts, tasks: [{ gid: '5', name: 'Portal: help center search', projects: [], url: 'u5' }], inbox: [] })
  leo.end('Here is the change.', card('c1'))
  await until(() => leo.ran.length === 1)
  assert.deepEqual(leo.ran, ['c1'], 'run without his tap')
  assert.ok(leo.chat.turns.find((t) => t.proposal?.id === 'c1').proposal.ran, 'the ran mark is on the card')
  assert.equal(await openRuns('leo', opts), 1, 'a job at work counts')
  leo.end(`Opened ${pr(90)}, checks green.`)
  assert.equal(JSON.parse(fs.readFileSync(process.env.WORK_FILE, 'utf8')).runs.leo[0].pr, pr(90))

  leo.end('Next one.', card('c2'))
  assert.equal(await standingYes('leo', card('c2'), 'task', opts), 'ran')
  leo.end(`Opened ${pr(91)}.`)
  leo.end('And another.', card('c3'))
  assert.equal(await standingYes('leo', card('c3'), 'task', opts), '2 PRs open, waits for his tap')
  assert.deepEqual(leo.ran, ['c1', 'c2'])
  states[pr(90)] = 'MERGED'
  assert.equal(await standingYes('leo', card('c3'), 'task', opts), 'ran', 'a merged PR frees a place')
  leo.end('The job stopped before a PR.')
  assert.equal(await openRuns('leo', opts), 1, 'a run that opened no PR is dropped')
})

test('standing yes: booking or money on a client site, a turn that went on, or a pause leaves the card for his tap', async () => {
  const lucas = workChat('55555555-5555-4555-8555-555555555555', 'lucas')
  const opts = { brainFor: () => lucas, check: async () => 'OPEN' }
  const money = { id: 'm1', kind: 'fix', repo: 'stay-on-30a', ask: 'Show the deposit on the checkout page' }
  lucas.end('x', money)
  assert.equal(await standingYes('lucas', money, 'task', opts), 'booking or money flow, waits for his tap')
  await startWork({ ...opts, tasks: [{ gid: '6', name: 'Stay on 30a header menu', projects: [], url: 'u6' }], inbox: [] })
  lucas.end('Asked Leo first.', { id: 'm2', kind: 'fix', repo: 'stay-on-30a', ask: 'Fix the menu' }, { more: true })
  fs.writeFileSync(process.env.PAUSE_FILE, JSON.stringify({ until: new Date(Date.now() + 3600_000).toISOString() }))
  const footer = { id: 'm3', kind: 'fix', repo: 'stay-on-30a', ask: 'Fix the footer links' }
  lucas.end('x', footer)
  assert.equal(await standingYes('lucas', footer, 'task', opts), 'paused, waits for his tap')
  fs.rmSync(process.env.PAUSE_FILE)
  await new Promise((r) => setTimeout(r, 50))
  assert.deepEqual(lucas.ran, [], 'nothing ran')
})
