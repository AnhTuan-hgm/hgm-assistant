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
process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
const { addToQueue, dueItem, orderQueue, queueHolds, queueOf, removeFromQueue, takeQueue } = await import('./queue.mjs')
const { pauseTeam } = await import('./pause.mjs')
const { saveChat } = await import('./chats.mjs')
const { startWork } = await import('./work.mjs')

const file = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf'
fs.mkdirSync(process.env.SCREEN_UPLOADS, { recursive: true })
fs.writeFileSync(path.join(process.env.SCREEN_UPLOADS, file), 'x')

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

test('the agent takes the top item only when idle, one at a time, as a scheduled turn', () => {
  const asked = []
  const brain = { busy: false, ask: (text, opts) => asked.push({ text, ...opts }) }
  const [top, next] = queueOf('leo')
  assert.deepEqual(queueHolds({ busy: new Set() }), { leo: 'The loop has not run since the server started.' })
  const busy = ['leo waits: Leo is busy in another chat.']
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set(['leo']) }), busy, 'busy in some chat: waits, says why')
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set(['leo']) }), [], 'the same reason is logged once')
  assert.deepEqual(queueHolds({ busy: new Set(['leo']) }), { leo: 'Leo is busy in another chat.' }, 'the line under his top item')
  assert.deepEqual(takeQueue({ brainFor: () => ({ busy: true, ask: () => assert.fail() }), busy: new Set() }), [], 'its chat mid-turn')
  assert.deepEqual(takeQueue({ brainFor: () => brain, busy: new Set() }), ['leo: queue item started'])
  assert.deepEqual(asked, [{ text: top.text, media: [file], scheduled: true, why: 'your Queue' }])
  assert.deepEqual(queueOf('leo').map((x) => x.id), [next.id], 'taken off the queue')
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
  const brain = { busy: false, ask: (text, opts) => asked.push([text, opts.why]) } // its why, for the AI page (lib/brain.mjs doingOf)
  assert.ok(takeQueue({ brainFor: (a) => (a === 'mike' ? brain : { busy: true }), busy: new Set(), now }).includes('mike waits: Set for Mon 5:30 PM.'))
  addToQueue('mike', { text: 'Now please' }, now)
  const only = (a) => (a === 'mike' ? brain : { busy: true }) // the other agents' leftovers from the tests above stay put
  takeQueue({ brainFor: only, busy: new Set(), now })
  assert.deepEqual(asked, [['Now please', 'your Queue']], 'the one with no time goes, the 5:30 one stays')
  assert.ok(takeQueue({ brainFor: only, busy: new Set(), now: Date.parse(at530) }).includes('mike: scheduled item started'))
  assert.deepEqual(asked, [['Now please', 'your Queue'], ['Deck pricing slide at 5:30', 'scheduled by you']])
  assert.deepEqual(queueOf('mike'), [])
})
