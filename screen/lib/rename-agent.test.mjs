import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-rename-'))
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.QUEUE_FILE = path.join(dir, 'queue.json')
process.env.ORDER_FILE = path.join(dir, 'order.json')
process.env.WORK_FILE = path.join(dir, 'work.json')
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
const { renameAgent } = await import('./rename-agent.mjs')
const { getChat, saveChat } = await import('./chats.mjs')
const { queueOf } = await import('./queue.mjs')
const { orderOf } = await import('./order.mjs')
const { recentReports } = await import('./reports.mjs')

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data))

test("Ethan's chats, queue, order, Work chat and reports move to Mike once; nobody else's change", () => {
  assert.deepEqual(renameAgent('ethan', 'mike'), [], 'nothing saved yet')
  const at = new Date().toISOString()
  const chat = (id, agent) => ({ id, title: 'Work', createdAt: at, updatedAt: at, claudeSessionId: 's', turns: [{ role: 'you', text: 'Ethan, the VSL hero' }], ...(agent && { agent }) })
  const ethans = '11111111-1111-4111-8111-111111111111'
  saveChat(chat(ethans, 'ethan'))
  saveChat(chat('22222222-2222-4222-8222-222222222222', 'henry'))
  saveChat(chat('33333333-3333-4333-8333-333333333333'))
  write(process.env.QUEUE_FILE, { ethan: [{ id: 'q1', text: 'Fix the VSL hero', files: [], chat: ethans, at }], leo: [] })
  write(process.env.ORDER_FILE, { ethan: ['asana:5'], henry: ['asana:2'] })
  write(process.env.WORK_FILE, { tried: { 'asana:5': at }, turns: { 'asana:5': { chat: ethans, turn: 0 } }, chats: { ethan: ethans, henry: 'x' } })
  write(process.env.REPORTS_FILE, [{ id: 'r1', at, agent: 'ethan', said: 'PR open', read: false }, { id: 'r2', at, agent: 'leo', said: 'ok', read: true }])

  assert.deepEqual(renameAgent('ethan', 'mike'), [`chat ${ethans}`, 'queue', 'order', 'Work chat', 'reports'])
  assert.equal(getChat(ethans).agent, 'mike')
  assert.equal(getChat(ethans).turns[0].text, 'Ethan, the VSL hero', 'what was said stays as it was')
  assert.equal(getChat('22222222-2222-4222-8222-222222222222').agent, 'henry')
  assert.equal(getChat('33333333-3333-4333-8333-333333333333').agent, undefined)
  assert.deepEqual(queueOf('mike').map((x) => x.id), ['q1'])
  assert.deepEqual(Object.keys(read(process.env.QUEUE_FILE)), ['leo', 'mike'])
  assert.deepEqual(orderOf('mike'), ['asana:5'])
  assert.deepEqual(orderOf('henry'), ['asana:2'])
  const work = read(process.env.WORK_FILE)
  assert.deepEqual(work.chats, { henry: 'x', mike: ethans })
  assert.deepEqual(work.turns, { 'asana:5': { chat: ethans, turn: 0 } })
  assert.deepEqual(recentReports().map((r) => r.agent), ['mike', 'leo'])

  assert.deepEqual(renameAgent('ethan', 'mike'), [], 'run again, nothing to move')
})
