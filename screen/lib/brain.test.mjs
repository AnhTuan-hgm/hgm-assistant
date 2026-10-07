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

// Fake claude for a turn that talks, calls a tool, then talks again. Every content block opens with a content_block_start, and the
// second text block is a new message, so its index restarts at 0 (shapes checked against claude 2.1.292 on 2026-10-07).
const FAKE_TOOL_CLAUDE = `#!/usr/bin/env node
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
const start = (index, block) => out({ type: 'stream_event', event: { type: 'content_block_start', index, content_block: block } })
const text = (t) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
    started = true
    start(0, { type: 'text', text: '' })
    text('A.')
    start(1, { type: 'tool_use', id: 'x', name: 'Read', input: {} })
    start(0, { type: 'text', text: '' })
    text('B.')
    out({ type: 'result', subtype: 'success', result: 'B.', session_id: 'fake-session' })
  }
})
`

// Fake claude that ignores SIGTERM: it prints "ready" once its handler is in place and "term" whenever SIGTERM arrives, then lives on.
const FAKE_STUBBORN_CLAUDE = `#!/usr/bin/env node
process.on('SIGTERM', () => console.log('term'))
setInterval(() => {}, 1000)
console.log('ready')
`

let dir, ok, exits, toolTurn, stubborn
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-test-'))
  ok = path.join(dir, 'fake-claude')
  exits = path.join(dir, 'fake-exits') // dies at once with code 3
  toolTurn = path.join(dir, 'fake-tool-turn') // talks, calls a tool, talks again
  stubborn = path.join(dir, 'fake-stubborn') // survives SIGTERM
  fs.writeFileSync(ok, FAKE_CLAUDE, { mode: 0o755 })
  fs.writeFileSync(exits, '#!/bin/sh\nexit 3\n', { mode: 0o755 })
  fs.writeFileSync(toolTurn, FAKE_TOOL_CLAUDE, { mode: 0o755 })
  fs.writeFileSync(stubborn, FAKE_STUBBORN_CLAUDE, { mode: 0o755 })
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

test('a tool call between two text blocks leaves one paragraph break, and nothing precedes the first text', async (t) => {
  const { brain, events } = make(t, await load(toolTurn))
  const done = until(brain, 'turn_end')
  brain.ask('hi')
  await done
  assert.deepEqual(events, [
    { type: 'ready', sessionId: 'fake-session' },
    { type: 'delta', text: 'A.' },
    { type: 'delta', text: '\n\n' },
    { type: 'delta', text: 'B.' },
    { type: 'turn_end', result: 'B.' },
  ])
})

test('every turn drops its own leading separator (textSeen resets per ask)', async (t) => {
  const { brain, events } = make(t, await load(toolTurn))
  for (const question of ['one', 'two']) {
    const done = until(brain, 'turn_end')
    brain.ask(question)
    await done
  }
  const texts = events.filter((ev) => ev.type === 'delta').map((ev) => ev.text)
  assert.deepEqual(texts, ['A.', '\n\n', 'B.', 'A.', '\n\n', 'B.'])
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

test('close() sends SIGKILL 5 s later to a child that ignores SIGTERM', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { brain } = make(t, await load(stubborn))
  const child = brain.proc
  t.after(() => child.kill('SIGKILL')) // whatever happens below, no stubborn child outlives the test
  const says = (word) => new Promise((resolve) => child.stdout.on('data', (d) => String(d).includes(word) && resolve()))
  await says('ready') // the SIGTERM handler is in place, so the kill below cannot win the race against it
  const termed = says('term')
  brain.close()
  await termed // SIGTERM arrived and was ignored
  assert.equal(child.exitCode, null)
  assert.equal(child.signalCode, null)
  t.mock.timers.tick(5000)
  await once(child, 'exit', { signal: AbortSignal.timeout(3000) })
  assert.equal(child.signalCode, 'SIGKILL')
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

test('brainArgs() leaves only the read tools, denies what is not pre-approved, skips local settings and keeps the hub context', async () => {
  const { ADD_DIRS, ALLOWED_TOOLS, brainArgs } = await load(ok)
  const args = brainArgs()
  const after = (flag) => {
    assert.ok(args.includes(flag), `${flag} is missing`)
    return args[args.indexOf(flag) + 1]
  }
  assert.ok(!args.includes('--restricted'), '--restricted would drop CLAUDE.md, the skills and the plugins')
  assert.equal(after('--tools'), 'Read,Grep,Glob,Skill,ToolSearch')
  assert.equal(after('--permission-prompts'), 'none')
  assert.equal(after('--setting-sources'), 'user,project')
  assert.equal(after('--allowedTools'), ALLOWED_TOOLS)
  assert.deepEqual(args.slice(args.indexOf('--add-dir') + 1, args.indexOf('--allowedTools')), ADD_DIRS)
})

test('ALLOWED_TOOLS pre-approves no code, write or network tool, no bare file tool and no whole-server MCP grant', async () => {
  const { ALLOWED_TOOLS } = await load(ok)
  const tools = ALLOWED_TOOLS.split(',')
  assert.ok(tools.length > 5 && tools.includes('Skill') && tools.includes('ToolSearch'), 'the list is not empty')
  for (const tool of tools) {
    assert.doesNotMatch(tool, /^(Bash|Write|Edit|MultiEdit|NotebookEdit|WebFetch|WebSearch|Agent|Task)$/i, tool)
    assert.doesNotMatch(tool, /^(Read|Grep|Glob)$/i, `${tool}: a bare file tool pre-approves every path`)
    if (tool !== 'mcp__claude_ai_Google_Calendar__create_event') assert.doesNotMatch(tool, /create|update|delete|send|reply|forward|trash|apply|execute|respond|suggest/i, tool)
    if (tool.startsWith('mcp__')) assert.equal(tool.split('__').filter(Boolean).length, 3, `${tool} must name one tool, not a whole server`)
  }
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
