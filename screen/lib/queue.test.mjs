import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-queue-'))
process.env.QUEUE_FILE = path.join(dir, 'queue.json')
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.PAUSE_FILE = path.join(dir, 'pause.json')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json')
process.env.WORK_FILE = path.join(dir, 'work.json')
process.env.ORDER_FILE = path.join(dir, 'order.json')
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
process.env.CHANNEL_FILE = path.join(dir, 'channel.json')
process.env.ROOMS_FILE = path.join(dir, 'rooms.json')
process.env.STOP_FILE = path.join(dir, 'stopped.json')
process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
const { addToQueue, addTodos, dueItem, orderQueue, queueHolds, queueOf, queueSent, removeFromQueue, setPriority, settleQueue, takeQueue } = await import('./queue.mjs')
const { takeNeeds } = await import('./proposal.mjs')
const { pauseTeam } = await import('./pause.mjs')
const { saveChat } = await import('./chats.mjs')
const { startWork } = await import('./work.mjs')

const file = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf'
fs.mkdirSync(process.env.SCREEN_UPLOADS, { recursive: true })
fs.writeFileSync(path.join(process.env.SCREEN_UPLOADS, file), 'x')

let tick = 0
/** A stand-in for an agent's brain on a chat: ask() puts the line in the chat, stamped, as Brain.ask does; nothing saved. */
const fakeBrain = (chat, asked = []) => ({
  busy: false,
  chat,
  ask(text, opts) {
    asked.push({ text, ...opts })
    chat.turns.push({ role: 'you', text, at: new Date(Date.UTC(2026, 11, 1, 19) + tick++).toISOString() })
  },
})
const newChat = (id, agent) => ({ id, agent, title: 'Queue', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), claudeSessionId: '', turns: [] })
/** A turn of the agent's that ended, saved as Brain.#save leaves it (a reply, a card, a job's end, an error). */
const reply = (chat, turn = {}) => {
  chat.turns.push({ role: 'assistant', text: 'Done.', at: new Date().toISOString(), ...turn })
  chat.updatedAt = new Date().toISOString()
  saveChat(chat)
}
/** A live brain on a chat (lib/brain.mjs keeps them on globalThis): the one a turn or a job runs in. */
const live = (id, brain) => (brain ? globalThis.__hgmBrains.set(id, { subscribers: 1, ...brain }) : globalThis.__hgmBrains.delete(id))
/** An agent's own lines of the log, without the other agents' leftovers from the tests before. */
const of = (agent) => (lines) => lines.filter((l) => l.startsWith(`${agent}:`))

test('he adds, reorders and removes items, kept on disk', () => {
  addToQueue('leo', { text: 'Fix the SOP sidebar', chat: 'c1' })
  addToQueue('leo', { text: 'https://www.loom.com/share/abc' })
  addToQueue('leo', { files: [{ id: file, name: 'brief.pdf' }] })
  const [a, b, c] = queueOf('leo')
  assert.deepEqual([a.text, b.text, c.text], ['Fix the SOP sidebar', 'https://www.loom.com/share/abc', 'See what I attached.'])
  assert.deepEqual(c.files, [{ id: file, name: 'brief.pdf' }])
  assert.equal(a.chat, 'c1')
  orderQueue('leo', [c.id, a.id])
  assert.deepEqual(queueOf('leo').map((x) => x.id), [c.id, a.id, b.id], 'one he did not list keeps its place after')
  removeFromQueue('leo', a.id)
  assert.deepEqual(JSON.parse(fs.readFileSync(process.env.QUEUE_FILE, 'utf8')).leo.map((x) => x.id), [c.id, b.id])
  assert.throws(() => addToQueue('leo', { text: '  ' }), /empty/)
  assert.throws(() => addToQueue('leo', { files: [{ id: '../../etc/passwd' }] }), /unknown attachment/)
  assert.throws(() => addToQueue('nobody', { text: 'x' }), /unknown agent/)
  assert.throws(() => removeFromQueue('nobody', 'x'), /unknown agent/)
})

test('the agent takes the top item only when idle, one at a time, as a scheduled turn; in progress until its turn ends with a reply', () => {
  const asked = []
  const chat = newChat('11111111-1111-4111-8111-111111111111', 'leo')
  const brain = fakeBrain(chat, asked)
  const [top, next] = queueOf('leo')
  assert.deepEqual(queueHolds({ busy: new Set() }), { leo: 'The loop has not run since the server started.' })
  const busy = ['leo waits: Leo is busy in another chat.']
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set(['leo']) }), busy, 'busy in some chat: waits, says why')
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set(['leo']) }), [], 'the same reason is logged once')
  assert.deepEqual(queueHolds({ busy: new Set(['leo']) }), { leo: 'Leo is busy in another chat.' }, 'the line under his top item')
  assert.deepEqual(takeQueue({ brainFor: () => ({ busy: true, ask: () => assert.fail() }), busy: new Set() }), [], 'its chat mid-turn')
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set() }), ['leo: queue item started'])
  assert.deepEqual(asked, [{ text: top.text, media: [file], scheduled: true, what: 'See what I attached', why: 'their To-do list' }])
  assert.deepEqual(queueOf('leo').map((x) => [x.id, x.sent]), [[top.id, { chat: chat.id, at: chat.turns[0].at }], [next.id, undefined]], 'in progress in its chat')
  live('leo-chat', { chat, busy: true })
  assert.deepEqual(takeQueue({ brainFor: () => assert.fail('one at a time'), busy: new Set(['leo']) }), ['leo waits: Leo is busy in "Queue".'], 'its turn runs: nothing changes')
  live('leo-chat')
  reply(chat)
  assert.deepEqual(takeQueue({ brainFor: () => ({ busy: true }), busy: new Set() }), ['leo: queue item done'], 'its turn ended with a reply: it leaves the queue')
  assert.deepEqual(queueOf('leo').map((x) => x.id), [next.id])
})

test('a refused turn stays queued; nothing starts while paused or while a card of theirs waits for his tap', () => {
  const refused = { busy: false, ask: () => { throw new Error('busy') } }
  assert.deepEqual(takeQueue({ brainFor: () => refused, busy: new Set() }), ['leo: busy'])
  assert.equal(queueOf('leo').length, 1)
  const brain = { busy: false, ask: () => assert.fail('should wait') }
  pauseTeam()
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set() }), ['leo waits: The team is paused.'])
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set() }), [])
  pauseTeam(0)
  const now = new Date().toISOString()
  const card = { role: 'assistant', text: 'x', proposal: { id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x' } }
  saveChat({ id: '77777777-7777-4777-8777-777777777777', agent: 'leo', title: 'SOP sidebar', createdAt: now, updatedAt: now, claudeSessionId: '', turns: [card] })
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set() }), [`leo waits: A card of Leo's waits for your Run in "SOP sidebar".`])
  assert.equal(queueOf('leo').length, 1)
})

test('his queue comes before their own to-do', async () => {
  addToQueue('lucas', { text: 'Hero photo' })
  const brainFor = () => ({ busy: false, ask: () => assert.fail('own work waits') })
  const tasks = [{ gid: '3', name: 'Stay on 30a footer links', projects: [], url: 'u3' }]
  assert.deepEqual(await startWork({ brainFor, tasks, inbox: [] }), ['lucas: his queue first, skipped'])
})

test('a task set for a time waits for it; one with no time goes first meanwhile', () => {
  const now = Date.parse('2026-11-09T21:00:00Z') // 4 PM in Toronto
  pauseTeam(0, now)
  const at530 = '2026-11-09T22:30:00Z'
  assert.throws(() => addToQueue('mike', { text: 'x', when: '2026-11-09T20:00:00Z' }, now), /when/, 'a time already past')
  assert.throws(() => addToQueue('mike', { text: 'x', when: 'soon' }, now), /when/)
  addToQueue('mike', { text: 'Deck pricing slide at 5:30', when: at530 }, now)
  assert.equal(queueOf('mike')[0].when, new Date(at530).toISOString())
  assert.equal(dueItem(queueOf('mike'), now), null)
  assert.equal(queueHolds({ busy: new Set(), now }).mike, 'Set for Mon 5:30 PM.')
  const asked = []
  const chat = newChat('22222222-2222-4222-8222-222222222222', 'mike')
  const whys = () => asked.map((a) => [a.text, a.why]) // its why, for the AI page (lib/brain.mjs doingOf)
  const only = (a) => (a === 'mike' ? fakeBrain(chat, asked) : { busy: true }) // the other agents' leftovers from the tests above stay put
  assert.ok(takeQueue({ brainFor: only, busy: new Set(), now }).includes('mike waits: Set for Mon 5:30 PM.'))
  addToQueue('mike', { text: 'Now please' }, now)
  takeQueue({ brainFor: only, busy: new Set(), now })
  assert.deepEqual(whys(), [['Now please', 'their To-do list']], 'the one with no time goes, the 5:30 one stays')
  reply(chat)
  assert.ok(takeQueue({ brainFor: only, busy: new Set(), now: Date.parse(at530) }).includes('mike: scheduled item started'))
  assert.deepEqual(whys(), [['Now please', 'their To-do list'], ['Deck pricing slide at 5:30', 'scheduled by you']])
  reply(chat)
  assert.deepEqual(settleQueue(), ['mike: queue item done'])
  assert.deepEqual(queueOf('mike'), [])
})

test('a code change job that stops sends its item back to the top, files and all, with when and why; sent once more and cut off by a restart, it waits for him, marked', () => {
  const asked = []
  const chat = newChat('33333333-3333-4333-8333-333333333333', 'luke')
  const only = (a) => (a === 'luke' ? fakeBrain(chat, asked) : { busy: true })
  const take = () => of('luke')(takeQueue({ brainFor: only, busy: new Set() }))
  addToQueue('luke', { files: [{ id: file, name: 'header.png' }], chat: chat.id })
  addToQueue('luke', { text: 'Footer links' })
  const [item, footer] = queueOf('luke')
  assert.deepEqual(take(), ['luke: queue item started'])
  // its turn ends with a code change card: tied to it, and in progress while the card waits for his Run and its job runs
  const card = { id: 'header-card', kind: 'fix', repo: 'HiddenGem-Media', ask: 'Site header hides on scroll down.' }
  reply(chat, { text: 'One card.', proposal: card })
  assert.deepEqual(settleQueue(), [])
  assert.equal(queueOf('luke')[0].sent.card, 'header-card')
  card.ran = new Date().toISOString()
  saveChat(chat)
  live('luke-chat', { chat, busy: true, fix: card })
  assert.deepEqual(settleQueue(), [])
  live('luke-chat')
  // the job stops with nothing live (Mike's header card, 2:23 PM on 2026-12-01)
  card.done = new Date().toISOString()
  reply(chat, { text: 'Stopped.', job: 'stopped', failed: 'Stopped.' })
  assert.deepEqual(of('luke')(settleQueue()), ['luke: queue item came back, the code change for HiddenGem-Media stopped'])
  const [back] = queueOf('luke')
  assert.equal(back.id, item.id, 'at the top')
  assert.deepEqual(back.files, [{ id: file, name: 'header.png' }])
  assert.match(back.back, /^Came back \w{3} \d{1,2}:\d\d\s[AP]M: the code change for HiddenGem-Media stopped\.$/)
  assert.equal(back.sent, undefined)
  assert.equal(back.held, undefined)
  // the loop sends it once more, with its files; this time a restart cuts its turn off before it is saved
  assert.deepEqual(take(), ['luke: queue item started again'])
  assert.deepEqual(asked.map((a) => a.media), [[file], [file]])
  assert.deepEqual(of('luke')(settleQueue()), ['luke: queue item came back, the screen restarted before Luke answered; it waits for AnhTuan'])
  const [held] = queueOf('luke')
  assert.equal(held.held, true)
  assert.equal(held.tries, 2)
  assert.match(held.back, /: the screen restarted before Luke answered\.$/)
  // the loop leaves it for him and takes the next one
  assert.deepEqual(take(), ['luke: queue item started'])
  assert.equal(asked.at(-1).text, footer.text)
  assert.deepEqual(queueOf('luke').map((x) => [x.id, Boolean(x.sent)]), [[item.id, false], [footer.id, true]])
  assert.equal(queueHolds({ busy: new Set() }).luke, 'What is left came back twice and waits for you: send it yourself or take it off.')
})

test('one he sends himself is in progress by the same rule: a failed turn, a job a restart cut off or one with no PR sends it back; a PR or a cancelled card lets it go', () => {
  const chat = newChat('44444444-4444-4444-8444-444444444444', 'noah')
  const brain = fakeBrain(chat)
  const iso = new Date().toISOString()
  // his drag or arrow: his message in that chat (app/api/say), then in progress there
  const send = (text) => {
    const { id } = addToQueue('noah', { text }).at(-1)
    brain.ask(text, {})
    assert.equal(queueSent('noah', id, brain).find((x) => x.id === id).sent.chat, chat.id)
    return id
  }
  const settled = () => of('noah')(settleQueue())
  const a = send('Mood board for Aranya')
  reply(chat, { text: 'Half', failed: 'brain exited (1)' }) // Brain.#save keeps the error on what it said
  assert.deepEqual(settled(), ["noah: queue item came back, Noah's turn failed (brain exited (1))"])
  removeFromQueue('noah', a)
  const b = send('Hero copy')
  reply(chat, { text: 'One card.', proposal: { id: 'hero', kind: 'fix', repo: 'Aranya-Stays', ask: 'Hero copy.', ran: iso } })
  assert.deepEqual(settled(), ['noah: queue item came back, the screen restarted while the code change for Aranya-Stays ran'], 'ran, never ended, and no brain runs it')
  removeFromQueue('noah', b)
  const c = send('Footer')
  reply(chat, { text: 'One card.', proposal: { id: 'footer', kind: 'fix', repo: 'Aranya-Stays', ask: 'Footer.', ran: iso, done: iso } })
  reply(chat, { text: 'Done: nothing to change.', job: 'done' })
  assert.deepEqual(settled(), ['noah: queue item came back, the code change for Aranya-Stays ended without a PR'])
  removeFromQueue('noah', c)
  send('Gallery')
  reply(chat, { text: 'One card.', proposal: { id: 'gallery', kind: 'fix', repo: 'Aranya-Stays', ask: 'Gallery.', ran: iso, done: iso } })
  reply(chat, { text: 'Done. https://github.com/hgmwebteam/Aranya-Stays/pull/80', job: 'done' })
  send('Map')
  reply(chat, { text: 'One card.', proposal: { id: 'map', kind: 'fix', repo: 'Aranya-Stays', ask: 'Map.', cancelled: iso } })
  assert.deepEqual(settled(), ['noah: queue item done', 'noah: queue item done'])
  assert.deepEqual(queueOf('noah'), [])
})

test('the To-do list runs High before Low, in his order within each; his tap on the pill flips one', () => {
  for (const text of ['One', 'Two', 'Three']) addToQueue('ivy', { text })
  const [one, two, three] = queueOf('ivy')
  assert.equal(one.priority, undefined, 'his drops count as High')
  const list = () => queueOf('ivy').map((x) => `${x.text} ${x.priority ?? 'high'}`)
  setPriority('ivy', one.id, 'low')
  assert.deepEqual(list(), ['Two high', 'Three high', 'One low'], 'a Low one goes under every High one')
  setPriority('ivy', three.id, 'low')
  assert.deepEqual(list(), ['Two high', 'Three low', 'One low'], 'at the top of the Low ones')
  orderQueue('ivy', [one.id, three.id, two.id])
  assert.deepEqual(list(), ['Two high', 'One low', 'Three low'], 'his drag orders each; a High one stays above')
  setPriority('ivy', one.id, 'high')
  assert.deepEqual(list(), ['Two high', 'One high', 'Three low'], 'at the bottom of the High ones')
  assert.throws(() => setPriority('ivy', one.id, 'urgent'), /priority/)
  assert.throws(() => setPriority('nobody', one.id, 'low'), /unknown agent/)
  for (const x of queueOf('ivy')) removeFromQueue('ivy', x.id)
})

test('an agent adds to their own To-do: five a reply at most, no copy of an open item; the loop sends theirs as theirs', () => {
  const now = Date.parse('2026-12-04T17:40:00Z') // Fri 12:40 PM in Toronto
  pauseTeam(0, now)
  addToQueue('felix', { text: 'Check the Black Friday banner.' }, now)
  const block = '```todo\nhigh | check the black friday banner\nlow | Update the footer year\nFix the menu\nLOW | update the footer year.\nhigh | Tidy the alt text\nlow | A sixth\n```'
  assert.equal(addTodos('felix', takeNeeds(`Added three.\n${block}`).todos, { chat: 'felix-chat' }, now), 3)
  assert.deepEqual(
    queueOf('felix').map((x) => [x.text, x.priority ?? 'high', x.by ?? 'him']),
    [
      ['Check the Black Friday banner.', 'high', 'him'],
      ['Fix the menu', 'high', 'felix'],
      ['Tidy the alt text', 'high', 'felix'],
      ['Update the footer year', 'low', 'felix'],
    ],
  )
  assert.equal(queueOf('felix')[1].chat, 'felix-chat')
  assert.equal(addTodos('nobody', [{ priority: 'high', text: 'x' }]), 0)
  // his own item goes as his words; then theirs, as theirs, with when they added it
  removeFromQueue('felix', queueOf('felix')[0].id)
  const asked = []
  const chat = newChat('55555555-5555-4555-8555-555555555555', 'felix')
  const only = (a) => (a === 'felix' ? fakeBrain(chat, asked) : { busy: true })
  assert.deepEqual(of('felix')(takeQueue({ brainFor: only, busy: new Set(), now })), ['felix: queue item started'])
  assert.deepEqual(asked, [{ text: 'From your to-do (you added it Fri 12:40 PM): Fix the menu', media: [], scheduled: true, what: 'Fix the menu', why: 'their To-do list' }])
  reply(chat)
  assert.deepEqual(of('felix')(settleQueue()), ['felix: queue item done'])
  for (const x of queueOf('felix')) removeFromQueue('felix', x.id)
})
