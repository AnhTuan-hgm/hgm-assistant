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
process.env.CHANNEL_FILE = path.join(dir, 'channel.json')
process.env.ORDER_FILE = path.join(dir, 'order.json')
process.env.QUEUE_FILE = path.join(dir, 'queue.json')
process.env.PAUSE_FILE = path.join(dir, 'pause.json') // not his live pause: these ticks run at made-up times of today
const { WORKERS, pickWork, startWork } = await import('./work.mjs')
const { workSlotAt } = await import('./loop.mjs')

const tasks = [
  { gid: '1', name: 'Grocery run', projects: [], url: 'u1' }, // not web work: nobody's
  { gid: '2', name: 'Portal: ticket system add request', projects: [], url: 'u2' }, // Luke
  { gid: '3', name: 'Stay on 30a footer links', projects: [], url: 'u3' }, // Lucas
  { gid: '4', name: 'CRM sync to onboarding', projects: [], url: 'u4' }, // Luke
  { gid: '5', name: 'VSL page: new hero', projects: [], url: 'u5' }, // Mike
  { gid: '6', name: 'Hub screen: queue box', projects: [], url: 'u6' }, // Olivia
]
const inbox = [
  { space: 'spaces/A', where: 'TEAM', from: 'Dustin', what: 'Lunch order', next: '', owner: 'team' },
  { space: 'spaces/B', where: 'FLOHOM', from: 'Guest Relations', what: 'Cannot sign in.', next: 'Reply.', owner: 'AnhTuan' },
]

test('each agent picks the next item of their own, skips what was tried this week, and takes it again after', () => {
  const now = Date.parse('2026-10-28T15:00:00Z')
  assert.equal(pickWork('luke', { tasks, now }).key, 'asana:2')
  assert.equal(pickWork('mike', { tasks, now }).key, 'asana:5')
  assert.equal(pickWork('leo', { tasks, now }), null, "the hub task is Olivia's: his queue and handoffs are his")
  assert.equal(pickWork('olivia', { tasks, now }).key, 'asana:6')
  assert.equal(pickWork('lucas', { tasks, now }).key, 'asana:3')
  assert.match(pickWork('lucas', { tasks, now }).ask, /^Work on my Asana task "Stay on 30a footer links" \(u3\)/)
  assert.equal(pickWork('luke', { tasks, tried: { 'asana:2': new Date(now - 3600_000).toISOString() }, now }).key, 'asana:4')
  assert.equal(pickWork('luke', { tasks, tried: { 'asana:2': new Date(now - 8 * 24 * 3600_000).toISOString() }, now }).key, 'asana:2')
  const emma = pickWork('emma', { inbox, now })
  assert.equal(emma.key, 'emma:spaces/B:Cannot sign in.', 'not the team-only item')
  assert.match(emma.ask, /do the next step: Reply\./)
  assert.equal(pickWork('olivia', { tasks: tasks.slice(0, 5), inbox, now }), null, 'no hub task: nothing of hers')
  assert.ok(!WORKERS.includes('ivy'), 'Ivy takes no turn unasked (AnhTuan in Olivia\'s chat, 2026-11-24)')
  // Felix is a developer, with his to-do, but hands-on: he works only when AnhTuan asks him (Olivia's chat, 2026-12-01)
  assert.ok(!WORKERS.includes('felix'), 'Felix takes no turn unasked')
  assert.deepEqual(WORKERS, ['lucas', 'leo', 'luke', 'mike', 'olivia', 'emma'])
})

test('a work slot starts one turn per idle agent, skips a busy one, and the next slot moves on', async () => {
  const asked = []
  const brains = { leo: { busy: false }, lucas: { busy: true }, luke: { busy: false }, mike: { busy: false }, olivia: { busy: false }, emma: { busy: false } }
  for (const [id, b] of Object.entries(brains)) b.ask = (text, opts) => asked.push([id, text, opts.scheduled, opts.what, opts.why])
  const brainFor = (agent) => brains[agent]
  const lines = await startWork({ brainFor, tasks, inbox })
  assert.deepEqual(lines, ['lucas: busy, skipped', 'luke: asana:2', 'mike: asana:5', 'olivia: asana:6', 'emma: emma:spaces/B:Cannot sign in.'])
  assert.equal(asked.length, 4)
  assert.match(asked[0][1], /^On your own, from your to-do \(nobody asked yet\): Work on my Asana task "Portal/)
  assert.equal(asked[0][2], true)
  // what and why name the turn on the AI page while it runs (lib/brain.mjs doingOf): the task, or Emma's item, and whose list
  assert.deepEqual(asked[0].slice(3), ['Portal: ticket system add request', 'their own to-do'])
  assert.deepEqual(asked[3].slice(3), ['Cannot sign in', 'their own to-do'])
  const next = await startWork({ brainFor, tasks, inbox })
  assert.deepEqual(next, ['lucas: busy, skipped', 'luke: asana:4'], 'Luke moves on; Mike, Olivia and Emma have nothing new')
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

test("a developer's plate: code changes for their repos from any chat (the hub's for Olivia), Emma's items for Leo to share out, and the tasks worked on", async () => {
  const { saveChat } = await import('./chats.mjs')
  const { agentJobs } = await import('./work.mjs')
  const now = new Date().toISOString()
  const card = (repo, ran) => ({ role: 'assistant', text: 'x', proposal: { id: repo, kind: 'fix', repo, ask: `Fix ${repo}`, ...(ran && { ran }) } })
  const turns = [card('hgm-assistant', now), card('hgm-doc', now), card('HiddenGem-Media', now), card('stay-on-30a')]
  saveChat({ id: '33333333-3333-4333-8333-333333333333', title: 'Ask Claude · Nicole', createdAt: now, updatedAt: now, claudeSessionId: '', turns })
  fs.writeFileSync(process.env.EMMA_FILE, JSON.stringify({ checked: now, seen: '', items: [{ space: 'spaces/C', where: 'Portal', from: 'Gillian', when: now, what: 'Recipients list.', next: 'Ship it.', owner: 'Leo' }] }))
  const leo = agentJobs('leo')
  assert.deepEqual(leo.handed.map((j) => j.title), ['Gillian · Portal'])
  assert.match(leo.handed[0].ask, /^Emma flagged this for you: Gillian in Portal/)
  const olivia = agentJobs('olivia')
  assert.deepEqual(olivia.handed.map((j) => j.title), ['Fix hgm-assistant'], 'the hub is hers')
  assert.equal(olivia.handed[0].ran, now)
  assert.equal(olivia.handed[0].from, 'Ask Claude · Nicole')
  assert.deepEqual(Object.keys(leo.worked), ['2', '4', '5', '6'], 'from the work slots above')
  assert.deepEqual(agentJobs('luke').handed.map((j) => j.title), ['Fix hgm-doc'])
  assert.deepEqual(agentJobs('mike').handed.map((j) => j.title), ['Fix HiddenGem-Media'])
  assert.deepEqual(agentJobs('lucas').handed.map((j) => j.title), ['Fix stay-on-30a'])
})

test('a code change line says what it changes, then what its job did: its opening bold line, else its PR title', async () => {
  const { saveChat } = await import('./chats.mjs')
  const { agentJobs } = await import('./work.mjs')
  const now = new Date().toISOString()
  const ask = 'Social Media Management text on home and Services. Add the card to both pages, like the other services.'
  const card = (ran) => ({ role: 'assistant', text: 'x', proposal: { id: 'c', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask, ...(ran && { ran }) } })
  const save = (turns) => saveChat({ id: '55555555-5555-4555-8555-555555555555', agent: 'sophia', title: 'x', createdAt: now, updatedAt: now, claudeSessionId: '', turns })
  const title = () => agentJobs('mike').handed.find((j) => j.key.startsWith('5555')).title
  save([card()])
  assert.equal(title(), 'Social Media Management text on home and Services', 'waiting for his Run')
  save([card(now)])
  assert.equal(title(), 'Social Media Management text on home and Services', 'its job still running')
  const pr = { id: 'p', kind: 'push', pr: 'https://github.com/a/b/pull/9', title: 'site: Social Media Management card on home and /services' }
  const job = (text, summary = '') => ({ role: 'assistant', text, ...(summary && { steps: text.indexOf(summary) }), proposal: pr })
  const summary = '**Added the Social Media Management card to home and Services.** PR #9.'
  save([card(now), job(`**Mike:** Reading the repo.\n\n${summary}`, summary)])
  assert.equal(title(), 'Added the Social Media Management card to home and Services')
  save([card(now), job('**Mike:** **PR #9 is up.** The card shows on both pages.')])
  assert.equal(title(), 'PR #9 is up', 'the name label it streams under is not the bold line')
  save([card(now), job('**Mike:** Made the change and opened the PR.')])
  assert.equal(title(), 'site: Social Media Management card on home and /services')
  // a report in the job shape (lib/agents.mjs JOB_REPLY): the line after its Done
  save([card(now), job('**Mike:** **Done**\n**Social Media Management card on home and Services.**\nhttps://github.com/a/b/pull/9')])
  assert.equal(title(), 'Social Media Management card on home and Services')
  // its time: none while it runs; once done, from Run to its done stamp, with the range its card carried (lib/estimate.mjs)
  const line = () => agentJobs('mike').handed.find((j) => j.key.startsWith('5555'))
  const usual = { low: 8, high: 15, n: 6, sized: true }
  save([{ ...card(now), proposal: { ...card(now).proposal, usual } }])
  assert.equal(line().took, undefined)
  assert.deepEqual(line().usual, usual)
  const done = new Date(Date.parse(now) + 12 * 60_000).toISOString()
  save([{ ...card(now), proposal: { ...card(now).proposal, usual, done } }, job('**Mike:** Made the change and opened the PR.')])
  assert.equal(line().took, 12)
})

test('an agent takes nothing new while a card of theirs waits for his Run or Send', async () => {
  const { saveChat } = await import('./chats.mjs')
  const now = new Date().toISOString()
  const draft = (sent) => ({ role: 'assistant', text: 'x', proposal: { id: 'd', kind: 'chat', space: 'spaces/B', text: 'Hi', ...(sent && { sent }) } })
  const chat = { id: '44444444-4444-4444-8444-444444444444', agent: 'emma', title: 'Work', createdAt: now, updatedAt: now, claudeSessionId: '' }
  saveChat({ ...chat, turns: [draft()] })
  const asked = []
  const brainFor = (agent) => ({ busy: false, ask: () => asked.push(agent) })
  // 2 or 3 AM Toronto today, so Lucas, with no task here, has no research slot (pickWork)
  const night = Date.parse(`${now.slice(0, 10)}T07:00:00Z`)
  const fresh = { tasks: [{ gid: '9', name: 'Portal: new page', projects: [], url: 'u9' }], inbox: [{ ...inbox[1], what: 'New ask.' }], now: night }
  assert.deepEqual(await startWork({ brainFor, ...fresh }), ['luke: asana:9', 'emma: a card waits for his tap, skipped'])
  saveChat({ ...chat, turns: [draft(now)] }) // he tapped Send
  assert.deepEqual(await startWork({ brainFor, ...fresh }), ['emma: emma:spaces/B:New ask.'])
  assert.deepEqual(asked, ['luke', 'emma'])
})

test('a card holds its agent for 12 hours: one 1 hour old does, one 13 hours old no longer does and stays on his to-do', async () => {
  const { saveChat } = await import('./chats.mjs')
  const { myTodo } = await import('./todo.mjs')
  const WORK = '99999999-9999-4999-8999-999999999999'
  fs.writeFileSync(process.env.WORK_FILE, JSON.stringify({ chats: { mike: WORK } })) // Mike's Work chat (workBrain)
  const night = Date.parse(`${new Date().toISOString().slice(0, 10)}T07:00:00Z`) // 2 or 3 AM Toronto: no research slot for Lucas
  const card = (hours) => {
    const at = new Date(night - hours * 3600_000).toISOString()
    const proposal = { id: 'm', kind: 'fix', repo: 'HiddenGem-Media', ask: 'Deck hero.' }
    saveChat({ id: WORK, agent: 'mike', title: 'Work', createdAt: at, updatedAt: at, claudeSessionId: '', turns: [{ role: 'assistant', text: 'x', at, proposal }] })
  }
  const pointers = [] // the Work chat each turn is given
  const brainFor = (agent, state) => (pointers.push(state.chats?.[agent]), { busy: false, ask: () => {} })
  const slot = { brainFor, tasks: [{ gid: '10', name: 'VSL page: new footer', projects: [], url: 'u10' }], inbox: [], now: night }
  card(1)
  assert.deepEqual(await startWork(slot), ['mike: a card waits for his tap, skipped'])
  card(13)
  assert.deepEqual(await startWork(slot), ['mike: asana:10'])
  // not in the Work chat the card ends, which would put it off his to-do: a new Work chat, and the card keeps its Run
  assert.deepEqual(pointers, [undefined])
  assert.ok(myTodo(night).some((i) => i.key === `${WORK}-card-m`))
})

test('an ask for him that ends their Work chat holds nobody, and stays on his to-do: the next turn starts a new Work chat', async () => {
  const { saveChat } = await import('./chats.mjs')
  const { myTodo } = await import('./todo.mjs')
  const WORK = '88888888-8888-4888-8888-888888888888'
  fs.writeFileSync(process.env.WORK_FILE, JSON.stringify({ chats: { mike: WORK } }))
  const night = Date.parse(`${new Date().toISOString().slice(0, 10)}T07:00:00Z`) // no research slot for Lucas
  const at = new Date(night - 3600_000).toISOString() // an hour old, when a card would still hold him
  // Olivia's daily review, 2026-11-30: Mike's 12:05 PM ask left My to-do once his 12:36 PM Work turn ran in the same chat
  const needs = ['Add Sally Farag in Sanity Studio, Display order 15.']
  saveChat({ id: WORK, agent: 'mike', title: 'Work', createdAt: at, updatedAt: at, claudeSessionId: '', turns: [{ role: 'assistant', text: 'x', at, needs }] })
  const pointers = []
  const brainFor = (agent, state) => (pointers.push(state.chats?.[agent]), { busy: false, ask: () => {} })
  const tasks = [{ gid: '11', name: 'VSL page: new header', projects: [], url: 'u11' }]
  assert.deepEqual(await startWork({ brainFor, tasks, inbox: [], now: night }), ['mike: asana:11'])
  assert.deepEqual(pointers, [undefined])
  assert.ok(myTodo(night).some((i) => i.key === `${WORK}-n0`))
})

test("Emma's item keeps its key when she rewords it, so once tried it is not taken again", async () => {
  const { emmaKey } = await import('./agents.mjs')
  const one = { ...inbox[1], when: '2026-10-30T18:15:22.885967Z', what: 'Guest Relations cannot sign in to the portal.' }
  const again = { ...inbox[1], when: '2026-10-30T18:15:22Z', what: 'FLOHOM guest relations still locked out of sign-in.' }
  assert.equal(emmaKey(one), 'emma:spaces/B:2026-10-30T18:15:22')
  assert.equal(emmaKey(again), emmaKey(one))
  const now = Date.parse('2026-10-30T19:00:00Z')
  assert.equal(pickWork('emma', { inbox: [again], tried: { [emmaKey(one)]: new Date(now - 3600_000).toISOString() }, now }), null)
})

test('with nothing on his list Lucas studies a PMS API, every 30 minutes of the working day', () => {
  const now = Date.parse('2026-11-02T15:00:00Z') // Mon 10:00 Toronto
  const cloudbeds = { 'research:cloudbeds:2026-11-02': new Date(now - 60 * 60_000).toISOString() } // the day's first, at 09:00
  const ago = (min) => ({ ...cloudbeds, research: new Date(now - min * 60_000).toISOString() })
  assert.equal(pickWork('lucas', { tasks, now }).key, 'asana:3', 'his task first')
  assert.match(pickWork('lucas', { tried: cloudbeds, now }).ask, /Guesty, Hospitable, Cloudbeds/)
  assert.equal(pickWork('lucas', { tried: ago(10), now }), null)
  const research = pickWork('lucas', { tried: ago(30), now })
  assert.deepEqual([research.key, research.what, research.why], ['research', 'PMS API research', 'nothing on their list'])
  assert.equal(pickWork('lucas', { now: Date.parse('2026-11-03T03:00:00Z') }), null, 'not at night')
  assert.equal(pickWork('luke', { now }), null, 'only Lucas')
})

test("each weekday Lucas's first research goes to Cloudbeds, and it counts toward the 30 minutes", () => {
  const tried = {}
  const take = (iso) => {
    const now = Date.parse(iso)
    const job = pickWork('lucas', { tried, now })
    if (job) tried[job.key] = new Date(now).toISOString() // as startWork stamps it
    return job
  }
  const first = take('2026-11-02T14:00:00Z') // Mon 09:00 Toronto
  assert.equal(first.key, 'research:cloudbeds:2026-11-02')
  assert.match(first.ask, /goes to Cloudbeds .*hgmwebteam\/Template---Cloudbeds .*registry\/ai-sites\.md/)
  assert.equal(take('2026-11-02T14:10:00Z'), null, 'the Cloudbeds turn counts toward the 30 minutes')
  const next = take('2026-11-02T14:30:00Z')
  assert.equal(next.key, 'research', 'the next due pick that day is the usual one')
  assert.match(next.ask, /Guesty, Hospitable, Cloudbeds/)
  assert.equal(take('2026-11-02T15:00:00Z').key, 'research')
  assert.equal(take('2026-11-03T14:00:00Z').key, 'research:cloudbeds:2026-11-03', 'Tuesday: Cloudbeds again')
  assert.equal(take('2026-11-03T14:30:00Z').key, 'research')
})

test('the line he dragged to the top is taken first', () => {
  const now = Date.parse('2026-10-28T15:00:00Z')
  assert.equal(pickWork('luke', { tasks, order: ['asana:4', 'asana:2'], now }).key, 'asana:4')
  assert.equal(pickWork('luke', { tasks, order: ['asana:3'], now }).key, 'asana:2', "another agent's line is not theirs")
  const two = [inbox[1], { ...inbox[1], what: 'Second.' }]
  assert.equal(pickWork('emma', { inbox: two, order: ['emma:spaces/B:Second.'], now }).key, 'emma:spaces/B:Second.')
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
