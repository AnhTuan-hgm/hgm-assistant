import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// loop.mjs pulls in brain.mjs, which reads CLAUDE_BIN once at import: a fake claude first, then the module (dynamic, so
// the env is set before the import runs).
let dir, loop, brainMod, chats
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-loop-'))
  process.env.HUB_ROOT = dir
  process.env.CHATS_DIR = path.join(dir, 'chats') // chats.mjs reads it per call; never the real folder
  process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
  process.env.PAUSE_FILE = path.join(dir, 'pause.json') // never the real ~/.hgm-screen files
  process.env.WORK_FILE = path.join(dir, 'work.json')
  process.env.EMMA_FILE = path.join(dir, 'emma.json')
  // Echoes each message back and resumes any session but "gone", which it cannot reopen (dies before ready).
  process.env.CLAUDE_BIN = path.join(dir, 'fake-claude')
  fs.writeFileSync(process.env.CLAUDE_BIN, `#!/usr/bin/env node
const r = process.argv.indexOf('--resume')
const session = r >= 0 ? process.argv[r + 1] : 'fake-session'
if (session === 'gone') process.exit(1)
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: session })
    started = true
    const text = JSON.parse(line).message.content[0].text
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: text, session_id: session })
  }
})
`, { mode: 0o755 })
  loop = await import('./loop.mjs')
  brainMod = await import('./brain.mjs')
  chats = await import('./chats.mjs')
})
after(() => fs.rmSync(dir, { recursive: true, force: true }))

// 2026-10-16 is a Friday on EDT (UTC-4); 2026-11-02 is a Monday on EST (UTC-5), the first weekday after the clocks change.
test('slotAt: weekdays Toronto time, /morning 09:00, /midday on the half hour 09:30 to 16:30, /eod 17:00', () => {
  const at = (iso) => loop.slotAt(new Date(iso))
  assert.equal(at('2026-10-16T13:00:00Z'), '/morning') // 09:00 EDT
  assert.equal(at('2026-10-16T13:30:00Z'), '/midday')
  assert.equal(at('2026-10-16T14:00:00Z'), '/midday')
  assert.equal(at('2026-10-16T20:30:00Z'), '/midday') // 16:30, the last one
  assert.equal(at('2026-10-16T21:00:00Z'), '/eod') // 17:00
  assert.equal(at('2026-10-16T21:30:00Z'), null)
  assert.equal(at('2026-10-16T13:15:00Z'), null)
  assert.equal(at('2026-10-16T12:30:00Z'), null) // 08:30, before the day
  assert.equal(at('2026-10-17T13:00:00Z'), null) // Saturday
  assert.equal(at('2026-11-02T14:00:00Z'), '/morning') // 09:00 EST
  assert.equal(at('2026-11-02T13:00:00Z'), null) // 08:00 EST, the EDT hour no longer
})

test('tick: one run per due minute, skipped when the brain is mid-turn', () => {
  const asked = []
  const brain = { busy: false, ask: (text, opts) => asked.push([text, opts]) }
  const state = { last: 0 }
  const nine = new Date('2026-10-16T13:00:05Z')
  assert.equal(loop.tick(nine, state, () => brain), '/morning started')
  assert.equal(loop.tick(new Date('2026-10-16T13:00:45Z'), state, () => brain), null) // same minute
  assert.equal(loop.tick(new Date('2026-10-16T13:10:00Z'), state, () => brain), null) // nothing due
  brain.busy = true
  assert.equal(loop.tick(new Date('2026-10-16T13:30:00Z'), state, () => brain), '/midday skipped: a turn is in progress')
  brain.busy = false
  assert.equal(loop.tick(new Date('2026-10-16T13:30:40Z'), state, () => brain), null) // skipped means skipped, not retried
  assert.deepEqual(asked, [['/morning', { scheduled: true }]])
})

test('a paused team (lib/pause.mjs) skips /midday, its own work and Emma\'s checks until the hour is over or Resume', async (t) => {
  t.after(() => fs.rmSync(process.env.PAUSE_FILE, { force: true }))
  const pause = await import('./pause.mjs')
  const { startWork } = await import('./work.mjs')
  const { watchEmma } = await import('./emma.mjs')
  const asked = []
  const brain = { busy: false, ask: (text) => asked.push(text) }
  const state = { last: 0 }
  const at = (iso) => loop.tick(new Date(iso), state, () => brain)
  const nobody = () => assert.fail('no agent is asked while the team is paused')

  pause.pauseTeam(pause.PAUSE_MS, Date.parse('2026-10-16T12:45:00Z')) // 08:45 to 09:45 Toronto
  assert.equal(pause.pausedUntil(Date.parse('2026-10-16T13:00:00Z')), '2026-10-16T13:45:00.000Z')
  assert.equal(at('2026-10-16T13:00:00Z'), '/morning started') // only /midday waits
  assert.equal(at('2026-10-16T13:30:00Z'), '/midday skipped: the team is paused')
  assert.deepEqual(await startWork({ brainFor: nobody, tasks: [], inbox: [], now: Date.parse('2026-10-16T13:30:00Z') }), ['paused'])
  assert.equal(await watchEmma({ now: Date.parse('2026-10-16T13:30:00Z') }), 'paused')

  assert.equal(at('2026-10-16T14:00:00Z'), '/midday started') // 10:00, the hour is over
  pause.pauseTeam(pause.PAUSE_MS, Date.parse('2026-10-16T14:10:00Z'))
  assert.equal(at('2026-10-16T14:30:00Z'), '/midday skipped: the team is paused')
  pause.pauseTeam(0, Date.parse('2026-10-16T14:40:00Z')) // Resume
  assert.equal(pause.pausedUntil(Date.parse('2026-10-16T14:40:00Z')), '')
  assert.equal(at('2026-10-16T15:00:00Z'), '/midday started')
  assert.deepEqual(asked, ['/morning', '/midday', '/midday'])
})

const until = (brain, type) => new Promise((resolve) => brain.emitter.on('event', (ev) => ev.type === type && resolve(ev)))
const daily = () => brainMod.brainForChat(chats.dailyChatId())

test('every slot lands in the one Daily chat: made once, reused live, reopened after a restart, remade when deleted', async (t) => {
  t.after(() => brainMod.closeChatBrains(chats.dailyChatId()))
  const state = { last: 0 }
  assert.equal(chats.dailyChatId(), '')

  // First slot ever: a new chat titled Daily, remembered.
  assert.equal(loop.tick(new Date('2026-10-16T13:00:00Z'), state), '/morning started')
  const id = chats.dailyChatId()
  await until(daily(), 'turn_end')
  assert.equal(chats.getChat(id).title, loop.DAILY_TITLE)
  assert.deepEqual(chats.getChat(id).turns.map((x) => x.text), ['/morning', '/morning'])

  // Next slot: same chat, same live brain, even though another chat has a page on it.
  const other = brainMod.getBrain(brainMod.createBrain().session)
  other.attach()
  t.after(() => other.close())
  const first = daily()
  assert.equal(loop.tick(new Date('2026-10-16T13:30:00Z'), state), '/midday started')
  assert.equal(daily(), first)
  await until(first, 'turn_end')
  assert.equal(chats.dailyChatId(), id)
  assert.equal(chats.getChat(id).turns.length, 4)
  assert.equal(chats.listChats().length, 1) // the other chat never replied, so it is not on disk

  // A page that has the Daily chat open gets the turn, not a second brain on the same chat.
  const page = brainMod.getBrain(brainMod.createBrain(chats.getChat(id)).session)
  page.attach()
  const shown = until(page, 'turn_start')
  assert.equal(loop.tick(new Date('2026-10-16T14:00:00Z'), state), '/midday started')
  assert.equal((await shown).text, '/midday')
  await until(page, 'turn_end')
  page.detach()
  brainMod.closeChatBrains(id)

  // After a server restart the saved chat is reopened: its claude session resumed.
  assert.equal(loop.tick(new Date('2026-10-16T14:30:00Z'), state), '/midday started')
  assert.deepEqual(await until(daily(), 'ready'), { type: 'ready', sessionId: 'fake-session' })
  await until(daily(), 'turn_end')
  assert.equal(chats.getChat(id).turns.length, 8)
  assert.equal(chats.listChats().length, 1)

  // A session claude cannot reopen: that slot errors, the next starts a fresh session in the same chat instead of
  // failing for good.
  brainMod.closeChatBrains(id)
  chats.saveChat({ ...chats.getChat(id), claudeSessionId: 'gone' })
  assert.equal(loop.tick(new Date('2026-10-16T15:00:00Z'), state), '/midday started')
  assert.match((await until(daily(), 'error')).message, /could not reopen/)
  assert.equal(loop.tick(new Date('2026-10-16T15:15:00Z'), state), null) // nothing due at a quarter past
  assert.equal(loop.tick(new Date('2026-10-16T16:00:00Z'), state), '/midday started')
  await until(daily(), 'turn_end')
  assert.equal(chats.getChat(id).claudeSessionId, 'fake-session')
  assert.equal(chats.listChats().length, 1)

  // Deleted from the sidebar: the next slot makes a new Daily chat.
  brainMod.closeChatBrains(id)
  chats.deleteChat(id)
  assert.equal(loop.tick(new Date('2026-10-16T16:30:00Z'), state), '/midday started')
  assert.notEqual(chats.dailyChatId(), id)
  await until(daily(), 'turn_end')
  assert.equal(chats.getChat(chats.dailyChatId()).title, loop.DAILY_TITLE)
})
