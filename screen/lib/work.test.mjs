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
process.env.ORDER_FILE = path.join(dir, 'order.json')
process.env.IDEAS_FILE = path.join(dir, 'ideas.json')
process.env.IDEA_VERDICTS_FILE = path.join(dir, 'idea-verdicts.json')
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

test('work checks around the clock: every 5 minutes weekdays 09:00 to 17:00 Toronto, every 15 otherwise', () => {
  const at = (iso) => workSlotAt(new Date(iso))
  assert.equal(at('2026-10-28T13:00:00Z'), true) // Wed 09:00
  assert.equal(at('2026-10-28T13:05:00Z'), true) // Wed 09:05
  assert.equal(at('2026-10-28T20:55:00Z'), true) // Wed 16:55
  assert.equal(at('2026-10-28T13:07:00Z'), false) // Wed 09:07
  assert.equal(at('2026-10-28T21:00:00Z'), true) // Wed 17:00
  assert.equal(at('2026-10-28T21:05:00Z'), false) // Wed 17:05, after hours
  assert.equal(at('2026-10-28T12:50:00Z'), false) // Wed 08:50
  assert.equal(at('2026-10-29T07:45:00Z'), true) // Thu 03:45
  assert.equal(at('2026-10-31T14:15:00Z'), true) // Sat 10:15
  assert.equal(at('2026-10-31T14:20:00Z'), false) // Sat 10:20
  assert.equal(at('2026-11-02T14:05:00Z'), true) // Mon 09:05 after the clocks went back (EST)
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

test('an agent takes nothing new while a card of theirs waits for his Run or Send', async () => {
  const { saveChat } = await import('./chats.mjs')
  const now = new Date().toISOString()
  const draft = (sent) => ({ role: 'assistant', text: 'x', proposal: { id: 'd', kind: 'chat', space: 'spaces/B', text: 'Hi', ...(sent && { sent }) } })
  const chat = { id: '44444444-4444-4444-8444-444444444444', agent: 'emma', title: 'Work', createdAt: now, updatedAt: now, claudeSessionId: '' }
  saveChat({ ...chat, turns: [draft()] })
  const asked = []
  const brainFor = (agent) => ({ busy: false, ask: () => asked.push(agent) })
  const fresh = { tasks: [{ gid: '9', name: 'Portal: new page', projects: [], url: 'u9' }], inbox: [{ ...inbox[1], what: 'New ask.' }] }
  assert.deepEqual(await startWork({ brainFor, ...fresh }), ['leo: asana:9', 'emma: a card waits for his tap, skipped'])
  saveChat({ ...chat, turns: [draft(now)] }) // he tapped Send
  assert.deepEqual(await startWork({ brainFor, ...fresh }), ['emma: emma:spaces/B:New ask.'])
  assert.deepEqual(asked, ['leo', 'emma'])
})

test('the line he dragged to the top is taken first', () => {
  const now = Date.parse('2026-10-28T15:00:00Z')
  assert.equal(pickWork('leo', { tasks, order: ['asana:4', 'asana:2'], now }).key, 'asana:4')
  assert.equal(pickWork('leo', { tasks, order: ['asana:3'], now }).key, 'asana:2', "another agent's line is not theirs")
  const two = [inbox[1], { ...inbox[1], what: 'Second.' }]
  assert.equal(pickWork('emma', { inbox: two, order: ['emma:spaces/B:Second.'], now }).key, 'emma:spaces/B:Second.')
})

test('an idea he approved is on Leo\'s plate, taken by his next slot once, before his tasks', async () => {
  const now = Date.now()
  const idea = { title: 'Expected-by date', why: 'Clients chase due dates in Chat.' }
  fs.writeFileSync(process.env.IDEAS_FILE, JSON.stringify({ at: new Date(now).toISOString(), ideas: [idea] }))
  const { decide } = await import('./ideas.mjs')
  const { agentJobs } = await import('./work.mjs')
  decide(idea.title, 'approve', now)
  const line = agentJobs('leo').handed.find((j) => j.kind === 'idea')
  assert.equal(line.key, 'idea:Expected-by date')
  assert.equal(line.from, 'Olivia')
  assert.match(line.ask, /^AnhTuan approved Olivia's idea for the client portal \(hgm-doc\): "Expected-by date"\. Clients chase due dates in Chat\. Read the portal code/)
  assert.equal(agentJobs('lucas').handed.find((j) => j.kind === 'idea'), undefined, 'not Lucas')
  const fresh = [{ gid: '51', name: 'Portal: invoices page', projects: [], url: 'u51' }]
  const asked = []
  const brainFor = (agent) => ({ busy: false, ask: (text) => asked.push([agent, text]) })
  assert.deepEqual(await startWork({ brainFor, tasks: fresh, inbox: [] }), ['leo: idea:Expected-by date'])
  assert.match(asked[0][1], /^On your own, from your to-do \(nobody asked yet\): AnhTuan approved Olivia's idea/)
  assert.deepEqual(await startWork({ brainFor, tasks: fresh, inbox: [] }), ['leo: asana:51'], 'taken once, then his tasks')
})

test("an item's status follows its own turns in the agent's Work chat", async () => {
  const { saveChat } = await import('./chats.mjs')
  const { agentJobs } = await import('./work.mjs')
  const now = new Date().toISOString()
  const chat = { id: '66666666-6666-4666-8666-666666666666', agent: 'lucas', title: 'Work', createdAt: now, updatedAt: now, claudeSessionId: '', turns: [] }
  const brainFor = (agent, state) => {
    state.chats = { ...state.chats, [agent]: chat.id } // as workBrain keeps it
    return { busy: false, chat, ask: (text) => chat.turns.push({ role: 'you', text }) }
  }
  const one = { gid: '31', name: 'Stay on 30a hero page', projects: [], url: 'u31' }
  assert.deepEqual(await startWork({ brainFor, tasks: [one], inbox: [] }), ['lucas: asana:31'])
  const card = { id: 'f', kind: 'fix', repo: 'stay-on-30a', ask: 'Hero' }
  saveChat({ ...chat, turns: [...chat.turns, { role: 'assistant', text: 'x', proposal: card }] })
  assert.equal(agentJobs('lucas').status['asana:31'], 'needs', 'its card waits for his Run')
  const pr = { id: 'p', kind: 'push', pr: 'https://github.com/a/b/pull/7', title: 'Hero', pushed: { mergedAt: now } }
  saveChat({ ...chat, turns: [...chat.turns, { role: 'assistant', text: 'x', proposal: { ...card, ran: now } }, { role: 'assistant', text: 'PR', proposal: pr }] })
  assert.equal(agentJobs('lucas').status['asana:31'], 'done', 'its PR merged')
})
