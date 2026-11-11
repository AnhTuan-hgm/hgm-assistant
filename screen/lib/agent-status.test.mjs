import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-status-'))
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.QUEUE_FILE = path.join(dir, 'queue.json')
const { saveChat } = await import('./chats.mjs')
const { agentStatus, workStatus } = await import('./agent-status.mjs')

const chat = (id, agent, turns, updatedAt = new Date().toISOString()) =>
  saveChat({ id, title: 'x', createdAt: updatedAt, updatedAt, claudeSessionId: '', agent, turns })
const fix = (extra = {}) => ({ id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x', ...extra })

test('a card waiting for his tap is review; a run, sent, answered-past or old one is not', () => {
  chat('11111111-1111-4111-8111-111111111111', 'leo', [{ role: 'you', text: 'a' }, { role: 'assistant', text: 'b', proposal: fix() }])
  chat('22222222-2222-4222-8222-222222222222', 'leo', [{ role: 'assistant', text: 'b', proposal: fix({ ran: 'yes' }) }])
  chat('33333333-3333-4333-8333-333333333333', 'lucas', [{ role: 'assistant', text: 'b', proposal: fix() }, { role: 'you', text: 'never mind' }])
  chat('44444444-4444-4444-8444-444444444444', 'lucas', [{ role: 'assistant', text: 'b', proposal: { id: 'd', space: 'spaces/A', text: 'hi', sent: 'yes' } }])
  chat('55555555-5555-4555-8555-555555555555', 'olivia', [{ role: 'assistant', text: 'b', proposal: fix() }], new Date(Date.now() - 5 * 24 * 3600_000).toISOString())
  fs.writeFileSync(process.env.EMMA_FILE, JSON.stringify({ checked: new Date().toISOString(), seen: '', items: [{ what: 'a', owner: 'AnhTuan' }, { what: 'b', owner: 'team' }] }))
  const s = agentStatus()
  assert.equal(s.leo.review, 1)
  assert.equal(s.lucas.review, 0)
  assert.equal(s.olivia.review, 0, 'older than 3 days')
  assert.ok(s.leo.latest, 'when Leo last finished a reply')
  assert.equal(s.emma.waiting, 1, 'only what is his to answer')
  assert.equal(s.sophia.busy, false)
  assert.equal(s.leo.queued, 0, 'nothing in his queue for Leo')
  assert.deepEqual(s.leo.chats, { '11111111-1111-4111-8111-111111111111': 'needs' }, 'a run card with no PR card after it has no state')
  assert.deepEqual(s.lucas.chats, { '44444444-4444-4444-8444-444444444444': 'done' })
  assert.deepEqual(s.olivia.chats, {}, 'a card older than 3 days no longer needs him')
})

test("Emma's Chat check and Olivia's ideas say what they do while they run, in no chat; a free agent says nothing", () => {
  const since = new Date().toISOString()
  Object.assign(globalThis.__hgmEmma, { running: Promise.resolve(), since })
  globalThis.__hgmIdeas = { running: Promise.resolve(), since }
  try {
    const s = agentStatus()
    assert.equal(s.emma.busy, true)
    assert.deepEqual(s.emma.doing, { what: 'Reading client and team Chat', why: "Emma's Chat check", since, chat: null })
    assert.deepEqual(s.olivia.doing, { what: 'Writing new portal ideas', why: "Olivia's portal ideas", since, chat: null })
    assert.equal(s.sophia.doing, null)
  } finally {
    globalThis.__hgmEmma.running = null
    delete globalThis.__hgmIdeas
  }
})

test('the status carries no turn count: the AI page shows none, the daily cap still holds (turn-budget.test)', () => {
  for (const a of Object.values(agentStatus())) assert.equal('turns' in a, false)
})

test("a line's status: working while its chat is busy, needs him while its card or PR waits, done once merged or sent", () => {
  const you = { role: 'you', text: 'a' }
  const said = (proposal) => ({ role: 'assistant', text: 'b', ...(proposal && { proposal }) })
  const push = (extra = {}) => ({ id: 'q', kind: 'push', pr: 'https://github.com/a/b/pull/1', title: 't', ...extra })
  assert.equal(workStatus([you, said(fix())]), 'needs', 'a card waiting for his Run')
  assert.equal(workStatus([said(fix({ ran: 'x' })), said(push())]), 'needs', 'its PR waiting for Push live')
  assert.equal(workStatus([you, said(fix())], { end: false }), '', 'another line came after it')
  assert.equal(workStatus([said(fix()), you]), '', 'he wrote after the card')
  assert.equal(workStatus([said(fix({ ran: 'x' }))], { busy: true }), 'working')
  assert.equal(workStatus([said(fix({ ran: 'x' }))], { busy: true, end: false }), '', 'the busy brain is on a later line')
  assert.equal(workStatus([said(fix({ ran: 'x' })), said(push({ pushed: { mergedAt: 'x' } }))]), 'done')
  assert.equal(workStatus([said({ id: 'd', space: 'spaces/A', text: 'hi', sent: 'x' }), you, said()]), 'done', 'his thanks after it')
  assert.equal(workStatus([said(fix({ cancelled: 'x' }))]), '')
  assert.equal(workStatus([you, said()]), '')
})
