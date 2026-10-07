import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// mock.timers is still flagged experimental on Node 22 and prints a warning; drop that one message, keep all others.
const emitWarning = process.emitWarning
process.emitWarning = (warning, ...rest) => (String(warning).includes('MockTimers') ? undefined : emitWarning.call(process, warning, ...rest))

// Fake claude: per stdin line it prints an init line (first time only), one text delta and a result, in the shapes parse.mjs reads.
const FAKE_CLAUDE = `#!/usr/bin/env node
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
    started = true
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'hello' } } })
    out({ type: 'result', subtype: 'success', result: 'hello', session_id: 'fake-session' })
  }
})
`

let dir, ok, exits
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-test-'))
  ok = path.join(dir, 'fake-claude')
  exits = path.join(dir, 'fake-exits') // dies at once with code 3
  fs.writeFileSync(ok, FAKE_CLAUDE, { mode: 0o755 })
  fs.writeFileSync(exits, '#!/bin/sh\nexit 3\n', { mode: 0o755 })
  process.env.HUB_ROOT = dir
})
after(() => fs.rmSync(dir, { recursive: true, force: true }))

// brain.mjs reads CLAUDE_BIN once at import, so each binary gets its own module instance via a query string.
const load = (bin) => {
  process.env.CLAUDE_BIN = bin
  return import(`./brain.mjs?bin=${encodeURIComponent(bin)}`)
}
// Spawns synchronously so listeners attach in the same tick; records every event; closes at the end of the test.
const make = (t, mod, onIdle = () => {}) => {
  const brain = new mod.Brain({ onIdle })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  return { brain, events }
}
const until = (brain, type) => new Promise((resolve) => brain.emitter.on('event', (ev) => ev.type === type && resolve(ev)))

test('ask() streams ready, delta and turn_end and records the session id', async (t) => {
  const { brain, events } = make(t, await load(ok))
  const done = until(brain, 'turn_end')
  brain.ask('hi')
  assert.throws(() => brain.ask('again'), /busy/)
  await done
  assert.deepEqual(events, [{ type: 'ready', sessionId: 'fake-session' }, { type: 'delta', text: 'hello' }, { type: 'turn_end', result: 'hello' }])
  assert.equal(brain.sessionId, 'fake-session')
  assert.equal(brain.busy, false)
})

test('a missing binary becomes an error event and the process survives', async (t) => {
  const { brain } = make(t, await load('/nonexistent'))
  const failed = until(brain, 'error')
  brain.ask('hi') // same tick as construction: the realistic first call
  assert.match((await failed).message, /^brain failed to start: .*ENOENT/)
  assert.equal(brain.busy, false)
  assert.equal(brain.proc, null)
})

test('a child that dies on its own is reported with its exit code', async (t) => {
  const { brain } = make(t, await load(exits))
  assert.equal((await until(brain, 'error')).message, 'brain exited (3)')
  assert.equal(brain.proc, null)
})

test('close() is silent and leaves no child behind', async (t) => {
  const { brain, events } = make(t, await load(ok))
  const child = brain.proc
  const closed = once(child, 'close')
  brain.close()
  assert.equal(brain.proc, null)
  await closed
  assert.deepEqual(events, [])
  assert.throws(() => process.kill(child.pid, 0), { code: 'ESRCH' })
})

test('a stale child cannot clobber its replacement after close() then ask()', async (t) => {
  const { brain, events } = make(t, await load(ok))
  const old = brain.proc
  const closed = once(old, 'close')
  brain.close()
  const done = until(brain, 'turn_end')
  brain.ask('hi') // respawns before the old child has exited
  const fresh = brain.proc
  await closed
  assert.ok(fresh !== old && brain.proc === fresh, "the old child's late exit must not touch the new child's state")
  await done
  assert.deepEqual(events.map((ev) => ev.type), ['ready', 'delta', 'turn_end'])
})

test('idle timer: armed at birth, cancelled by attach(), re-armed by the last detach()', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const mod = await load(exits)
  let idle = 0
  const ticked = (ms) => (t.mock.timers.tick(ms), idle) // advance the clock, report how many onIdle calls so far
  make(t, mod, () => idle++)
  assert.equal(ticked(59_999), 0)
  assert.equal(ticked(1), 1) // never attached, still reaped
  const { brain } = make(t, mod, () => idle++)
  brain.attach()
  brain.attach()
  assert.equal(ticked(120_000), 1) // attach() cancelled the birth timer
  brain.detach()
  assert.equal(ticked(120_000), 1) // one subscriber left
  brain.detach()
  assert.equal(ticked(59_999), 1)
  assert.equal(ticked(1), 2) // the last detach() re-armed it
})
