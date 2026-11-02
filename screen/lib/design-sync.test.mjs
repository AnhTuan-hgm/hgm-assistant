import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// design-sync.mjs pulls in brain.mjs, which reads CLAUDE_BIN once at import: a fake claude first, then the module (dynamic,
// so the env is set before the import runs). Never the real ~/.hgm-screen files. The fake answers the chair's session with
// what it was handed from its notes on, and a one-shot (-p) with its prompt up to "Your part:", so each answer shows what
// the one before it said.
let dir, sync, loop, chats, brains
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-design-sync-'))
  process.env.HUB_ROOT = dir
  process.env.CHATS_DIR = path.join(dir, 'chats')
  process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
  for (const name of ['REPORTS', 'CHANNEL', 'DISMISSED', 'GROUPS', 'ROOMS', 'PAUSE', 'EMMA', 'DESIGN_SYNC', 'WORK']) process.env[`${name}_FILE`] = path.join(dir, `${name}.json`)
  process.env.CLAUDE_BIN = path.join(dir, 'fake-claude')
  fs.writeFileSync(process.env.CLAUDE_BIN, `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const say = (text) => {
  out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
  out({ type: 'result', subtype: 'success', result: text, session_id: 'fake-session' })
}
if (!process.argv.includes('--input-format')) say(process.argv[process.argv.indexOf('-p') + 1].split('\\n\\nYour part:')[0])
else {
  let buf = '', started = false
  process.stdin.setEncoding('utf8').on('data', (d) => {
    const lines = (buf + d).split('\\n')
    buf = lines.pop()
    for (const line of lines.filter(Boolean)) {
      if (!started) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
      started = true
      const text = JSON.parse(line).message.content[0].text
      say(text.slice(Math.max(0, text.indexOf('[Since your last reply]'))))
    }
  })
}
`, { mode: 0o755 })
  sync = await import('./design-sync.mjs')
  loop = await import('./loop.mjs')
  chats = await import('./chats.mjs')
  brains = await import('./brain.mjs')
})
after(() => fs.rmSync(dir, { recursive: true, force: true }))

const ROOM = '11111111-1111-4111-8111-111111111111'
const NOAH = '22222222-2222-4222-8222-222222222222'
const AVA = '33333333-3333-4333-8333-333333333333'
const iso = (h) => new Date(Date.now() - h * 3600_000).toISOString()
const chat = (id, agent, turns) => chats.saveChat({ id, title: 'x', createdAt: iso(5), updatedAt: iso(1), claudeSessionId: '', agent, turns })
const ended = (brain) => new Promise((resolve) => brain.emitter.on('event', (ev) => (ev.type === 'turn_end' || ev.type === 'error') && !ev.more && resolve(ev)))

test('Design sync: Noah says where it stands, Ava compares, Noah decides; reported to Sophia; then skipped until something moves', async () => {
  fs.writeFileSync(process.env.ROOMS_FILE, JSON.stringify([{ id: ROOM, name: 'Design', chair: 'noah', members: ['ava'], decisions: [] }]))
  chat(ROOM, 'noah', [])
  const PR = 'https://github.com/hgmwebteam/paradise-pointe/pull/3'
  chat(NOAH, 'noah', [
    { role: 'assistant', text: 'a', at: iso(4), proposal: { id: 'f', kind: 'fix', repo: 'paradise-pointe', ask: 'Weddings page hero.', ran: iso(3.5), done: iso(3) } },
    { role: 'assistant', text: 'b', at: iso(3), proposal: { id: 'g', kind: 'push', pr: PR, title: 'Weddings', pushed: { mergedAt: iso(2) } } },
  ])
  assert.deepEqual(sync.noahWork({ id: ROOM }).lines, [`- code change for paradise-pointe: Weddings page hero (job done, PR ${PR} pushed live)`])

  assert.equal(sync.startSync(), 'started')
  const brain = brains.brainForChat(ROOM) // the claude it started answers later, so this catches its first event
  await ended(brain)
  const turns = brain.chat.turns
  assert.equal(turns[0].text, sync.SYNC_ASK) // one You line, nobody typed it
  assert.match(turns[1].text, /code change for paradise-pointe/) // Noah was handed his work
  assert.match(turns[2].text, /^\*\*Ava:\*\*[^]*code change for paradise-pointe/) // Ava saw Noah's status
  assert.match(turns[3].text, /^\*\*Noah:\*\*[^]*\*\*Ava:\*\*/) // Noah decides after Ava's answer
  const [r] = JSON.parse(fs.readFileSync(process.env.REPORTS_FILE, 'utf8'))
  assert.equal(r.agent, 'noah')
  assert.equal(r.asked, 'Design sync')
  assert.ok(!r.said.startsWith('**Noah:**') && r.said.includes('**Ava:**'))
  brain.close()

  assert.equal(sync.startSync(), 'skipped: nothing new since the last sync')
  fs.writeFileSync(process.env.PAUSE_FILE, JSON.stringify({ until: iso(-1) }))
  assert.equal(sync.startSync(), 'skipped: the team is paused')
  fs.rmSync(process.env.PAUSE_FILE)
  chat(AVA, 'ava', [{ role: 'assistant', text: 'c', at: iso(1), proposal: { id: 'h', kind: 'fix', repo: 'hgm-assistant', ask: 'Tokens.' } }])
  assert.equal(sync.startSync(), "skipped: a card of Noah's or Ava's waits for his tap")
  fs.rmSync(path.join(process.env.CHATS_DIR, `${AVA}.json`))
  // his own message in the room is something new
  const room = chats.getChat(ROOM)
  chats.saveChat({ ...room, turns: [...room.turns, { role: 'you', text: 'Make the hero taller.', at: iso(0) }] })
  assert.equal(sync.startSync(Date.now(), () => ({ busy: true })), 'skipped: the Design room is busy')
})

test('the Design sync slot: every 15 minutes, weekdays 09:00 to 17:00 Toronto, once a slot', () => {
  const seen = []
  const tick = (at, state = {}) => loop.syncTick(new Date(at), state, () => (seen.push(at), 'started'))
  assert.equal(tick('2026-11-02T14:15:00Z'), 'design sync started') // Mon 09:15
  assert.equal(tick('2026-11-02T14:10:00Z'), null)
  assert.equal(tick('2026-11-02T13:45:00Z'), null) // 08:45
  assert.equal(tick('2026-11-02T22:00:00Z'), null) // 17:00
  assert.equal(tick('2026-11-07T15:00:00Z'), null) // Saturday
  const state = {}
  tick('2026-11-02T21:45:00Z', state) // 16:45
  assert.equal(tick('2026-11-02T21:45:20Z', state), null) // the same slot, the next 20-second tick
  assert.equal(seen.length, 2)
})
