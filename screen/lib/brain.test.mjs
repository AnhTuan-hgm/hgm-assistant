import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** A saved turn without its time, after checking it has one (Brain stamps `at` on every turn it saves). */
const plain = (t) => {
  assert.match(t?.at ?? '', /^\d{4}-\d\d-\d\dT/, 'a saved turn has its time')
  const { at, ...rest } = t
  return rest
}

// mock.timers is still flagged experimental on Node 22 and prints a warning; drop that one message, keep all others.
const emitWarning = process.emitWarning
process.emitWarning = (warning, ...rest) => (String(warning).includes('MockTimers') ? undefined : emitWarning.call(process, warning, ...rest))

// Fake claude: per stdin line it prints an init line (first time only), one text delta and a result, in the shapes parse.mjs reads.
const FAKE_CLAUDE = `#!/usr/bin/env node
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
// Like the real one (checked 2026-10-14): --resume <id> reports that same id in its init line.
const r = process.argv.indexOf('--resume')
const sid = r > 0 ? process.argv[r + 1] : 'fake-session'
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: sid })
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

// Fake claude that streams the given text chunks as one turn, for the Chat draft block and its edge cases.
const fakeChunks = (chunks) => `#!/usr/bin/env node
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
const chunks = ${JSON.stringify(chunks)}
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
    started = true
    for (const text of chunks) out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: chunks.join(''), session_id: 'fake-session' })
  }
})
`

// Fake claude that ignores SIGTERM: it prints "ready" once its handler is in place and "term" whenever SIGTERM arrives, then lives on.
const FAKE_STUBBORN_CLAUDE = `#!/usr/bin/env node
process.on('SIGTERM', () => console.log('term'))
setInterval(() => {}, 1000)
console.log('ready')
`

// Fake claude for a message sent mid-reply. Like the real one with --replay-user-messages (checked 2026-10-21 on 2.1.306),
// it echoes each message as it takes it in. The first message gets "A." and then waits. In fold mode the second is taken
// in mid-turn and the one turn ends with "B."; in queue mode the first turn ends with "C." first, and the second message
// is echoed only then, at the start of a turn of its own.
const fakeMidReply = (mode) => `#!/usr/bin/env node
let buf = '', n = 0
const out = (o) => console.log(JSON.stringify(o))
const taken = () => out({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: 'x' }] }, isReplay: true })
const text = (t) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
const result = (t) => out({ type: 'result', subtype: 'success', result: t, session_id: 'fake-session' })
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    n += 1
    if (n === 1) {
      out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
      taken()
      text('A.')
    } else if (${JSON.stringify(mode)} === 'fold') {
      taken()
      text('B.')
      result('A.B.')
    } else {
      text('C.')
      result('A.C.')
      out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
      taken()
      text('B.')
      result('B.')
    }
  }
})
`

// Fake claude for a /fix job (--permission-mode acceptEdits). The chat's own brain idles. The job takes its /fix as its
// first stream-json message, echoes each message it takes in (--replay-user-messages), and exits when its stdin closes.
// With a delay it finishes its turn later, and a line sent meanwhile is taken into the same turn.
const fakeFix = (delay) => `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const delta = (t) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
const taken = (t) => out({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: t }] }, isReplay: true })
if (!process.argv.includes('acceptEdits')) { process.stdin.resume(); setInterval(() => {}, 1000) } else {
  let buf = '', n = 0
  const finish = () => out({ type: 'result', subtype: 'success', result: 'PR #9 open', session_id: 'job-session' })
  process.stdin.setEncoding('utf8').on('data', (d) => {
    const lines = (buf + d).split('\\n')
    buf = lines.pop()
    for (const line of lines.filter(Boolean)) {
      const text = JSON.parse(line).message.content[0].text
      taken(text)
      if (++n === 1) {
        out({ type: 'system', subtype: 'init', session_id: 'job-session' })
        delta('PR #9 open: ' + text)
        if (${delay}) setTimeout(finish, ${delay})
        else finish()
      } else delta(' Got: ' + text + '.')
    }
  })
  process.stdin.on('end', () => process.exit(0))
}
`

// Fake claude for a card that may start on its own: as a chat it answers every message with a simple hgm-doc card; as the
// /fix job (acceptEdits) it reports its PR, then exits when its stdin closes.
const FAKE_AUTO_CARD = `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const job = process.argv.includes('acceptEdits')
let buf = '', started = false
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started && !job) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
    started = true
    const text = job ? 'Done. https://github.com/hgmwebteam/hgm-doc/pull/99' : 'One line.\\n\`\`\`fix-run\\nhgm-doc simple\\nFooter typo on the portal.\\n\`\`\`'
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: text, session_id: job ? 'job-session' : 'fake-session' })
  }
})
process.stdin.on('end', () => process.exit(0))
`

let dir, ok, exits, toolTurn, stubborn, draft, draftOnly, tailOnly, fixJob, fixTalk, echo, midFold, midQueue, autoCard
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
  draft = path.join(dir, 'fake-draft') // text, then a Chat draft block split mid-marker
  draftOnly = path.join(dir, 'fake-draft-only') // nothing but the block
  tailOnly = path.join(dir, 'fake-tail') // ends in backticks that look like the start of a block but are not
  fs.writeFileSync(draft, fakeChunks(['Done.\n```chat-s', 'end\nspaces/AAA\nHi\n```']), { mode: 0o755 })
  fs.writeFileSync(draftOnly, fakeChunks(['```chat-send\nspaces/AAA\nHi\n```']), { mode: 0o755 })
  fs.writeFileSync(tailOnly, fakeChunks(['Look: ``']), { mode: 0o755 })
  midFold = path.join(dir, 'fake-mid-fold') // takes a message sent mid-reply into the same turn
  midQueue = path.join(dir, 'fake-mid-queue') // answers a message sent mid-reply as a turn of its own
  fs.writeFileSync(midFold, fakeMidReply('fold'), { mode: 0o755 })
  fs.writeFileSync(midQueue, fakeMidReply('queue'), { mode: 0o755 })
  // Fake claude for a /fix job: no stdin, the prompt is an argument; prints its own session, text and a result, then exits.
  fixJob = path.join(dir, 'fake-fix-job')
  fs.writeFileSync(fixJob, fakeFix(0), { mode: 0o755 })
  fixTalk = path.join(dir, 'fake-fix-talk')
  fs.writeFileSync(fixTalk, fakeFix(400), { mode: 0o755 })
  autoCard = path.join(dir, 'fake-auto-card')
  fs.writeFileSync(autoCard, FAKE_AUTO_CARD, { mode: 0o755 })
  process.env.HUB_ROOT = dir
  process.env.CHATS_DIR = path.join(dir, 'chats') // chats.mjs reads it per call; never the real folder
  process.env.SCREEN_UPLOADS = path.join(dir, 'uploads') // media.mjs reads it per call; never the real folder
  process.env.REPORTS_FILE = path.join(dir, 'reports.json') // reports.mjs reads it per call; never the real file
  process.env.EMMA_FILE = path.join(dir, 'emma.json') // emma.mjs too (Sophia's to-do reads it); never the real file
  process.env.ROOMS_FILE = path.join(dir, 'rooms.json') // rooms.mjs too (the brain asks it of every chat); never the real file
  process.env.CHANNEL_FILE = path.join(dir, 'channel.json') // channel.mjs too (every agent's turn reads it); never the real file
  process.env.TURN_BUDGET_FILE = path.join(dir, 'turn-budget.json') // turn-budget.mjs too (brain.ask reads the cap); never the real file
  process.env.MODELS_FILE = path.join(dir, 'models.json') // agents.mjs modelFor too (his picks); never the real file
  process.env.ACCOUNT_FILE = path.join(dir, 'account.json') // account.mjs too (his Claude account pick); never the real file
  process.env.QUEUE_FILE = path.join(dir, 'queue.json') // queue.mjs too (a todo block in a reply, addTodos); never the real file
  // Fake claude that answers each message with the exact text it was sent, to see what the brain hands over.
  echo = path.join(dir, 'fake-echo')
  fs.writeFileSync(echo, `#!/usr/bin/env node
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
    started = true
    const text = JSON.parse(line).message.content[0].text
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: text, session_id: 'fake-session' })
  }
})
`, { mode: 0o755 })
  // Fake /watch script: a report whose captions make a Whisper call unnecessary, so the test stays offline.
  process.env.WATCH_PY = path.join(dir, 'fake-watch.py')
  fs.writeFileSync(process.env.WATCH_PY, 'print("# watch: video report\\n\\n## Transcript\\n[00:00] hello from the video")\n')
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
// What an agent was given without the Team channel ahead of it (lib/channel.mjs), for tests about the notes: earlier
// tests' reports are on the channel too. With no notes, his line is left as he sent it.
const noChannel = (s) => s.replace(/\[Team channel[^]*?do not ask him for it again\.\n\n/, '').replace(/^(GOT )?\[AnhTuan\]\n/, '$1')

test('ask() streams ready, delta and turn_end and records the session id', async (t) => {
  const { brain, events } = make(t, await load(ok))
  const done = until(brain, 'turn_end')
  brain.ask('hi')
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

test('a Standup chat gets no tools and no MCP servers, one-line rule and its role; other chats keep their tools', async () => {
  const { brainArgs, QUICK_ROOM } = await load(ok)
  const flag = (args, f) => args[args.indexOf(f) + 1]
  const quick = brainArgs('', 'lucas', true)
  assert.equal(QUICK_ROOM, 'Standup')
  assert.equal(flag(quick, '--tools'), '', 'no built-in tools at all')
  assert.ok(quick.includes('--strict-mcp-config'), 'no MCP server loads')
  assert.ok(!quick.includes('--allowedTools') && !quick.includes('--add-dir'), 'nothing pre-approved, nothing to read')
  assert.match(flag(quick, '--append-system-prompt'), /Reply in one plain line/)
  assert.match(flag(quick, '--append-system-prompt'), /Lucas/, 'the chair keeps its role')
  const normal = brainArgs('', 'lucas')
  assert.equal(flag(normal, '--tools'), 'Read,Grep,Glob,Skill,ToolSearch,Bash')
  assert.ok(!normal.includes('--strict-mcp-config'))
})

test('brainArgs() leaves only the read tools, denies what is not pre-approved, skips local settings and keeps the hub context', async () => {
  const { ADD_DIRS, ALLOWED_TOOLS, brainArgs } = await load(ok)
  const args = brainArgs()
  const after = (flag) => {
    assert.ok(args.includes(flag), `${flag} is missing`)
    return args[args.indexOf(flag) + 1]
  }
  assert.ok(!args.includes('--restricted'), '--restricted would drop CLAUDE.md, the skills and the plugins')
  // Bash for its one PR read (lib/steps.mjs PR_VIEW); the tool guard below lets nothing else through
  assert.equal(after('--tools'), 'Read,Grep,Glob,Skill,ToolSearch,Bash')
  assert.equal(after('--permission-prompts'), 'none')
  assert.equal(after('--setting-sources'), 'user,project')
  assert.equal(after('--allowedTools'), `${ALLOWED_TOOLS},Bash(gh pr view *)`)
  assert.deepEqual(args.slice(args.indexOf('--add-dir') + 1, args.indexOf('--allowedTools')), ADD_DIRS)
  assert.equal(after('--disallowedTools'), 'Read(**/.env*)', 'no .env file may be read: the hub keeps the Asana token in one')
  const hook = JSON.parse(after('--settings')).hooks.PreToolUse[0]
  assert.equal(
    hook.matcher,
    'mcp__claude_ai_Supabase__execute_sql|mcp__claude_ai_Google_Calendar__respond_to_event|Bash',
    'its SQL, its RSVPs and its shell go past the guard: SELECT only, no comment to the organizer, only the Figma import',
  )
  assert.match(hook.hooks[0].command, /^node ".*screen\/scripts\/tool-guard\.mjs"$/, 'no step folder: the brain is not a Run step job')
})

// The only connector writes the brain may make: calendar adds AnhTuan asks for (2026-10-07), what the daily loop
// skills do to his own tasks and Work: blocks (2026-10-16), images he asks for, which spend credits (2026-10-30), and
// an RSVP to an invite he asks about (2026-11-02). Never Gmail, Chat or Drive; Supabase only reads. A live step is a
// Run step card he taps (lib/steps.mjs).
const BRAIN_WRITES = [
  'mcp__claude_ai_Google_Calendar__create_event',
  'mcp__claude_ai_Google_Calendar__update_event',
  'mcp__claude_ai_Google_Calendar__delete_event',
  // no comment to the organizer: every call goes past scripts/tool-guard.mjs first (lib/steps.mjs toolRefusal)
  'mcp__claude_ai_Google_Calendar__respond_to_event',
  'mcp__claude_ai_Asana__create_tasks',
  'mcp__claude_ai_Asana__update_tasks',
  'mcp__claude_ai_Higgsfield__generate_image',
  'mcp__claude_ai_Higgsfield__generate_image_batch',
  // SELECT only: every call goes past scripts/tool-guard.mjs first (lib/steps.mjs readOnlySql; AnhTuan, 2026-10-30)
  'mcp__claude_ai_Supabase__execute_sql',
  // not a write, only named like one: it opens the file session every figma read needs first
  'mcp__figma__create_session',
]

test('ALLOWED_TOOLS pre-approves no code, write or network tool, no bare file tool and no whole-server MCP grant', async () => {
  const { ALLOWED_TOOLS } = await load(ok)
  const tools = ALLOWED_TOOLS.split(',')
  assert.ok(tools.length > 5 && tools.includes('Skill') && tools.includes('ToolSearch'), 'the list is not empty')
  // claude.ai Meetings answered "lacks project access (user:projects:read)" for this sign-in (2026-11-13): his meetings
  // come from Wispr Flow's Meeting Recorder, search_meetings then get_meeting with its transcript
  assert.ok(!tools.some((t) => t.startsWith('mcp__claude_ai_Meetings__')), 'no claude.ai Meetings tool')
  for (const t of ['search_meetings', 'get_meeting']) assert.ok(tools.includes(`mcp__claude_ai_Wispr_Flow__${t}`), t)
  for (const tool of tools) {
    assert.doesNotMatch(tool, /^(Bash|Write|Edit|MultiEdit|NotebookEdit|WebFetch|WebSearch|Agent|Task)$/i, tool)
    assert.doesNotMatch(tool, /^(Read|Grep|Glob)$/i, `${tool}: a bare file tool pre-approves every path`)
    if (!BRAIN_WRITES.includes(tool)) assert.doesNotMatch(tool, /create|update|delete|send|reply|forward|trash|apply|execute|respond|suggest|generate|batch|export/i, tool)
    if (tool.startsWith('mcp__')) assert.equal(tool.split('__').filter(Boolean).length, 3, `${tool} must name one tool, not a whole server`)
  }
})

test("Figma edits and the import only in Noah's and Lucy's own chats, never in a handoff or for anyone else", async () => {
  const { brainArgs, handoffArgs, ALLOWED_TOOLS } = await load(ok)
  const flag = (args, name) => args[args.indexOf(name) + 1].split(',')
  const EDITS = ['mcp__figma__use_figma', 'mcp__figma__html_to_figma', 'Bash(node screen/scripts/figma-import.mjs *)']
  // the guard is told it is their own chat (argv[3] "figma"), so only there it lets the import through
  const told = (args) => JSON.parse(args.at(-1)).hooks.PreToolUse[0].hooks[0].command.endsWith(' figma')
  const edits = (args) => EDITS.filter((t) => flag(args, '--allowedTools').includes(t)).length + told(args)
  assert.ok(EDITS.every((t) => !ALLOWED_TOOLS.split(',').includes(t)))
  assert.ok(ALLOWED_TOOLS.split(',').includes('mcp__figma-local__get_design_context'), 'every chat reads his Figma')
  for (const agent of ['noah', 'ava']) assert.equal(edits(brainArgs('', agent)), 4, agent)
  for (const agent of ['', 'sophia', 'lucas']) assert.equal(edits(brainArgs('', agent)), 0, agent)
  assert.equal(edits(handoffArgs('sophia', 'noah', 'tidy the hero frame')), 0, 'a handoff is never his yes')
  // their shell goes past the tool guard, which lets through only the import and the PR read (lib/steps.mjs toolRefusal)
  const hook = JSON.parse(brainArgs('', 'noah').at(-1)).hooks.PreToolUse[0]
  assert.ok(hook.matcher.split('|').includes('Bash') && hook.hooks[0].command.includes('tool-guard.mjs'))
  assert.match(hook.hooks[0].command, /tool-guard\.mjs" "" figma$/, 'argv[2] stays the (empty) step folder')
})

// AnhTuan in Olivia's chat, 2026-12-01: Felix works in wp-admin, hands-on, from Kyle's Web Developer kit.
test("Felix's own chat: his own browser (his sign-ins, Kyle's blocked origins and pin), his wp-admin tools, every browser call past the guard; never in a handoff, @Name or one-shot", async (t) => {
  const { brainArgs, handoffArgs, streamArgs, askOnceArgs, browserMcp, FELIX_BLOCKED } = await load(ok)
  const felixState = path.join(dir, 'felix-state.json')
  const teamState = path.join(dir, 'team-state.json')
  fs.writeFileSync(teamState, '{"cookies":[],"origins":[]}', { mode: 0o600 })
  process.env.FELIX_STATE_FILE = felixState
  process.env.BROWSER_STATE_FILE = teamState
  t.after(() => delete process.env.FELIX_STATE_FILE)
  t.after(() => delete process.env.BROWSER_STATE_FILE)
  const flag = (args, name) => args[args.indexOf(name) + 1]
  const server = (args) => JSON.parse(flag(args, '--mcp-config')).mcpServers.playwright.args
  const after = (args, name) => server(args)[server(args).indexOf(name) + 1]
  const hook = (args) => JSON.parse(flag(args, '--settings')).hooks.PreToolUse[0]
  const WP = ['type', 'fill_form', 'select_option', 'press_key', 'hover', 'handle_dialog', 'file_upload', 'resize'].map((x) => `mcp__playwright__browser_${x}`)

  const own = brainArgs('', 'felix')
  assert.equal(server(own)[1], '@playwright/mcp@0.0.86', "pinned as Kyle's kit pins it")
  for (const f of ['--isolated', '--headless', '--no-webmcp']) assert.ok(server(own).includes(f), f)
  assert.equal(after(own, '--blocked-origins'), FELIX_BLOCKED)
  for (const o of ['127.0.0.1:{1,2,4,5,6,7,8,9}*', 'localhost:{1,2,4,5,6,7,8,9}*', 'accounts.google.com', 'mail.google.com', 'claude.ai', 'my.1password.com'])
    assert.ok(FELIX_BLOCKED.split(';').includes(o), `${o} blocked (the live screen on 2222 among them)`)
  assert.equal(after(own, '--output-dir'), process.env.SCREEN_UPLOADS, 'a file AnhTuan dropped is one Playwright may upload')
  assert.ok(!server(own).includes('--storage-state'), "not signed in yet, and never with the team's sign-ins")
  fs.writeFileSync(felixState, '{"cookies":[],"origins":[]}', { mode: 0o600 })
  assert.equal(after(brainArgs('old-session', 'felix'), '--storage-state'), felixState, 'his own, from his next turn')
  for (const tool of WP) assert.ok(flag(own, '--allowedTools').split(',').includes(tool), tool)
  assert.ok(!flag(own, '--allowedTools').includes('browser_network_requests'), 'no network tool, as the guard says')
  assert.ok(flag(brainArgs('', 'lucas'), '--allowedTools').includes('browser_network_requests'), "the team's list keeps it")
  assert.deepEqual(hook(own).matcher.split('|').slice(-2), ['Bash', 'mcp__playwright__.*'], 'every browser call goes past the guard')
  assert.match(hook(own).hooks[0].command, /tool-guard\.mjs" "" felix$/, 'argv[3] tells it this is his chat')

  for (const args of [handoffArgs('lucas', 'felix', 'plan the Starlight Haven header'), streamArgs('felix', 'one line each'), askOnceArgs('felix', 'hi'), brainArgs('', 'lucas')]) {
    assert.equal(flag(args, '--mcp-config'), browserMcp(), "the team's browser")
    assert.ok(!WP.some((tool) => flag(args, '--allowedTools').split(',').includes(tool)), 'no typing, forms or uploads')
    assert.ok(!hook(args).matcher.includes('mcp__playwright__') && !hook(args).hooks[0].command.endsWith(' felix'))
  }
})

// Olivia's daily review, 2026-11-02: at 3:01 PM Lucas could not read stay-on-30a #9, guessed and sent AnhTuan to the page.
test('every agent runs on its own model: chats, handoffs, room turns, one-shots and a fix job pass --model; no agent keeps the default', async () => {
  const { brainArgs, handoffArgs, askOnceArgs, streamArgs, fixArgs } = await load(ok)
  const model = (args) => (args.includes('--model') ? args[args.indexOf('--model') + 1] : null)
  assert.equal(model(brainArgs('', 'sophia')), 'claude-opus-5-5')
  assert.equal(model(brainArgs('old-session', 'lucas')), 'claude-sonnet-5-5', 'a resumed chat too')
  assert.equal(model(brainArgs('', 'emma')), 'claude-haiku-5-5')
  assert.equal(model(handoffArgs('sophia', 'ava', 'references for a page')), 'claude-haiku-5-5', 'a handoff runs on the teammate')
  assert.equal(model(streamArgs('noah', 'draft the hero')), 'claude-sonnet-5-5', 'a room member or @Name')
  assert.equal(model(askOnceArgs('emma', 'watch')), 'claude-haiku-5-5', "Emma's Chat check")
  assert.equal(model(askOnceArgs('olivia', 'ideas')), 'claude-opus-5-5', "Olivia's ideas")
  assert.equal(model(fixArgs('Mike')), 'claude-opus-5-5', 'a fix job runs on its maker, by name as the card has it')
  assert.equal(model(fixArgs('sophia')), 'claude-opus-5-5')
  assert.equal(model(fixArgs()), null, 'no maker, no --model')
  assert.equal(model(brainArgs()), null, 'a chat with no agent keeps the default')
  assert.equal(model(brainArgs('', '')), null)
  assert.equal(model(askOnceArgs('', 'hi')), null)
})

// AnhTuan's Loom "Choosing Options in Opus for Agents", 2026-11-05: his Thinking pick goes with --model as --effort.
test('his Thinking pick goes wherever --model goes, as --effort right after it; Default and no agent pass none', async (t) => {
  const { brainArgs, handoffArgs, askOnceArgs, streamArgs, fixArgs } = await load(ok)
  t.after(() => fs.rmSync(process.env.MODELS_FILE, { force: true }))
  const effort = (args) => (args.includes('--effort') ? args[args.indexOf('--effort') + 1] : null)
  assert.equal(effort(brainArgs('', 'sophia')), null, 'no pick: Default, no flag')
  fs.writeFileSync(process.env.MODELS_FILE, JSON.stringify({ effort: { sophia: 'max', ava: 'low', mike: 'xhigh', noah: 'high', emma: 'medium' } }))
  const sophia = brainArgs('', 'sophia')
  assert.equal(effort(sophia), 'max')
  assert.equal(sophia.indexOf('--effort'), sophia.indexOf('--model') + 2, 'beside the model')
  assert.equal(effort(brainArgs('old-session', 'sophia')), 'max', 'a resumed chat too')
  assert.equal(effort(handoffArgs('sophia', 'ava', 'references for a page')), 'low', 'a handoff runs at the teammate\'s')
  assert.equal(effort(streamArgs('noah', 'draft the hero')), 'high', 'a room member or @Name')
  assert.equal(effort(askOnceArgs('emma', 'watch')), 'medium', 'a one-shot')
  assert.equal(effort(fixArgs('Mike')), 'xhigh', 'a fix job runs at its maker\'s, by name as the card has it')
  assert.equal(effort(brainArgs('', 'lucas')), null, 'an agent with no pick: Default')
  assert.equal(effort(fixArgs()), null, 'no maker, no --effort')
  assert.equal(effort(brainArgs()), null, 'a chat with no agent keeps the default')
  fs.writeFileSync(process.env.MODELS_FILE, JSON.stringify({ effort: { sophia: 'ultracode' } }))
  assert.equal(effort(brainArgs('', 'sophia')), null, 'a level not on the list never reaches the flag')
})

test('every agent reads a PR itself, in a chat, a handoff and a one-shot, and its shell goes past the tool guard', async () => {
  const { brainArgs, handoffArgs, askOnceArgs, streamArgs } = await load(ok)
  const flag = (args, name) => args[args.indexOf(name) + 1]
  for (const args of [brainArgs('', 'lucas'), brainArgs(), handoffArgs('sophia', 'lucas', 'what is PR 9?'), askOnceArgs('olivia', 'ideas'), streamArgs('emma', 'hi')]) {
    assert.ok(flag(args, '--tools').split(',').includes('Bash'))
    assert.ok(flag(args, '--allowedTools').split(',').includes('Bash(gh pr view *)'))
    const hook = JSON.parse(flag(args, '--settings')).hooks.PreToolUse[0]
    assert.ok(hook.matcher.split('|').includes('Bash'))
    assert.ok(!hook.hooks[0].command.endsWith(' figma'), 'no import outside Noah\'s or Lucy\'s own chat')
  }
  const prompt = flag(brainArgs('', 'lucas'), '--append-system-prompt')
  assert.match(prompt, /gh pr view <its https:\/\/github\.com\/\.\.\. URL> --json title,body,state,mergedAt,files/)
  assert.match(prompt, /do not merge yet, say that first/)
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

const freshChat = (over = {}) => ({ id: crypto.randomUUID(), title: '', createdAt: 'x', updatedAt: 'x', claudeSessionId: '', turns: [], ...over })

test('a chat brain saves each finished turn with the session id from ready', async (t) => {
  const mod = await load(ok)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const done = until(brain, 'turn_end')
  brain.ask('what is   due today')
  await done
  const saved = getChat(chat.id)
  assert.equal(saved.title, 'what is due today')
  assert.equal(saved.claudeSessionId, 'fake-session')
  assert.deepEqual(saved.turns.map(plain), [{ role: 'you', text: 'what is   due today' }, { role: 'assistant', text: 'hello' }])
})

test('a turn that ends in an error keeps it on what it said, so his Queue knows that item did not finish', async (t) => {
  const bin = path.join(dir, 'fake-dies-mid-turn') // says a word, then dies with code 4
  fs.writeFileSync(bin, `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
process.stdin.setEncoding('utf8').once('data', () => {
  out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
  out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Half' } } })
  setTimeout(() => process.exit(4), 200)
})
`, { mode: 0o755 })
  const mod = await load(bin)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const failed = until(brain, 'error')
  brain.ask('Mood board')
  assert.equal((await failed).message, 'brain exited (4)')
  assert.deepEqual(getChat(chat.id).turns.map(plain), [{ role: 'you', text: 'Mood board' }, { role: 'assistant', text: 'Half', failed: 'brain exited (4)' }])
})

test("a reply's short answers never show as text, go with turn_end, and land on its saved turn and its report", async (t) => {
  const bin = path.join(dir, 'fake-replies')
  fs.writeFileSync(bin, fakeChunks(['Gillian invited you. Accept?\n```repl', 'ies\nAccept\nDecline\n```']), { mode: 0o755 })
  const mod = await load(bin)
  const { getChat } = await import('./chats.mjs')
  const { recentReports } = await import('./reports.mjs')
  const chat = freshChat({ agent: 'emma' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const done = until(brain, 'turn_end')
  brain.ask('Anything for me?')
  const end = await done
  assert.deepEqual(end.replies, ['Accept', 'Decline'])
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.text).join('').trimEnd(), 'Gillian invited you. Accept?')
  assert.deepEqual(getChat(chat.id).turns.at(-1).replies, ['Accept', 'Decline'])
  assert.deepEqual(recentReports(50).find((r) => r.chat === chat.id)?.replies, ['Accept', 'Decline'])
})

test("a turn the team takes on its own is a job: its turn_start carries the bar, its end says how it went; the loop's is not", async (t) => {
  const mod = await load(ok)
  const { getChat } = await import('./chats.mjs')
  const { WORK_ASK } = await import('./estimate.mjs')
  const chat = freshChat({ agent: 'luke' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const start = until(brain, 'turn_start')
  const done = until(brain, 'turn_end')
  brain.ask(`${WORK_ASK}the CRM task`, { scheduled: true })
  const { run } = await start
  assert.match(run.since, /^\d{4}-/)
  assert.equal(run.usual, null, 'no work turns of his yet: no estimate, never a guess')
  assert.equal((await done).job, 'done')
  assert.equal(brain.run, null)
  assert.equal(getChat(chat.id).turns.at(-1).job, 'done')
  const daily = until(brain, 'turn_start')
  const end = until(brain, 'turn_end')
  brain.ask('/midday', { scheduled: true })
  assert.equal((await daily).run, undefined)
  assert.equal((await end).job, undefined)
})

test('a known chat starts claude with --resume and keeps its earlier turns', async (t) => {
  const mod = await load(ok)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat({ title: 'earlier', claudeSessionId: 'old-session', turns: [{ role: 'you', text: 'a' }, { role: 'assistant', text: 'b' }] })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const ready = until(brain, 'ready')
  const done = until(brain, 'turn_end')
  brain.ask('c')
  assert.deepEqual(await ready, { type: 'ready', sessionId: 'old-session' })
  await done
  assert.equal(getChat(chat.id).turns.length, 4)
  assert.equal(getChat(chat.id).title, 'earlier')
  const args = mod.brainArgs('old-session')
  assert.equal(args[args.indexOf('--resume') + 1], 'old-session')
  assert.ok(!mod.brainArgs().includes('--resume'))
})

test('a resumed chat whose claude dies before ready says it could not reopen', async (t) => {
  const mod = await load(exits)
  const brain = new mod.Brain({ onIdle: () => {}, chat: freshChat({ claudeSessionId: 'gone' }) })
  t.after(() => brain.close())
  const err = await until(brain, 'error')
  assert.match(err.message, /could not reopen/)
})

test('createBrain: a new chat is not on disk until its first reply', async () => {
  const mod = await load(ok)
  const { getChat } = await import('./chats.mjs')
  const { session, chat } = mod.createBrain()
  assert.equal(getChat(chat), null)
  mod.closeBrain(session)
})

test('a Chat draft never reaches the deltas, arrives as a proposal before turn_end and is saved on the turn', async (t) => {
  const mod = await load(draft)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const done = until(brain, 'turn_end')
  brain.ask('drop Dustin a note')
  await done
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.text).join(''), 'Done.\n')
  const types = events.map((e) => e.type)
  assert.ok(types.indexOf('proposal') >= 0 && types.indexOf('proposal') < types.indexOf('turn_end'))
  const { proposal } = events.find((e) => e.type === 'proposal')
  assert.deepEqual({ space: proposal.space, text: proposal.text }, { space: 'spaces/AAA', text: 'Hi' })
  assert.match(proposal.id, /^[0-9a-f-]{36}$/)
  assert.equal(events.find((e) => e.type === 'turn_end').result, 'Done.')
  assert.deepEqual(plain(getChat(chat.id).turns.at(-1)), { role: 'assistant', text: 'Done.', proposal })
})

test('a reply that is only a draft still saves a turn that carries it', async (t) => {
  const mod = await load(draftOnly)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const proposal = until(brain, 'proposal')
  const done = until(brain, 'turn_end')
  brain.ask('message the team')
  await done
  assert.deepEqual(plain(getChat(chat.id).turns.at(-1)), { role: 'assistant', text: '', proposal: (await proposal).proposal })
})

test('a Run step card the screen will not run carries why, so it shows with no Run (lib/steps.mjs)', async (t) => {
  const bin = path.join(dir, 'fake-step')
  fs.writeFileSync(bin, fakeChunks(['Ready.\n```run-step\nsupabase-sql iymhjrmmgwrxdggcvmjn\ndrop table clients\n```']), { mode: 0o755 })
  const { brain } = make(t, await load(bin))
  const proposal = until(brain, 'proposal')
  brain.ask('x')
  const p = (await proposal).proposal
  assert.equal(p.kind, 'step')
  assert.match(p.refused, /deletes or drops/)
})

test('a tail held back as a possible block start is shown once the turn ends without one', async (t) => {
  const { brain, events } = make(t, await load(tailOnly))
  const done = until(brain, 'turn_end')
  brain.ask('x')
  await done
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.text).join(''), 'Look: ``')
  assert.ok(!events.some((e) => e.type === 'proposal'))
})

test('brainArgs() tells the brain how to hand over a Chat draft and that it never sends', async () => {
  const { brainArgs } = await load(ok)
  const args = brainArgs()
  const prompt = args[args.indexOf('--append-system-prompt') + 1]
  assert.ok(prompt.includes('```chat-send'))
  assert.match(prompt, /never say it was sent/i)
})

test('an AI team chat adds its agent to the prompt and keeps the agent on the chat; an unknown one adds nothing', async (t) => {
  const mod = await load(ok)
  const sections = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-sections-')), 'sections.json')
  fs.writeFileSync(sections, JSON.stringify([
    { id: 'c', name: 'Clients', spaceIds: ['spaces/CLIENT1'] },
    { id: 't', name: 'Web Team', spaceIds: ['spaces/TEAM1'] },
    { id: 'hidden', name: 'Hidden', spaceIds: ['spaces/GONE1'] },
  ]))
  process.env.SECTIONS_FILE = sections
  t.after(() => delete process.env.SECTIONS_FILE)
  const prompt = (agent) => {
    const args = mod.brainArgs('', agent)
    return args[args.indexOf('--append-system-prompt') + 1]
  }
  assert.equal(prompt(''), mod.SCREEN_PROMPT)
  assert.equal(prompt('nobody'), mod.SCREEN_PROMPT)
  assert.ok(prompt('lucas').startsWith(mod.SCREEN_PROMPT), 'the screen rules stay; the role comes after them')
  assert.match(prompt('lucas'), /You are Lucas/)
  assert.match(prompt('emma'), /Client spaces \(his Clients section\): spaces\/CLIENT1\./, 'Emma is told which Chat spaces are clients')
  assert.match(prompt('emma'), /Team spaces \(his other Chat sections\): spaces\/TEAM1\./, 'and which are the HiddenGem team')
  assert.doesNotMatch(prompt('emma'), /GONE1/, 'never what he hid')
  assert.doesNotMatch(prompt('lucas'), /spaces\/CLIENT1/)

  const emma = mod.createBrain(null, 'emma')
  assert.equal(mod.getBrain(emma.session).chat.agent, 'emma')
  assert.equal(mod.getBrain(emma.session).chat.title, '', 'named by its first message, like any chat')
  mod.closeBrain(emma.session)
  const plain = mod.createBrain(null, 'nobody')
  assert.equal(mod.getBrain(plain.session).chat.agent, undefined)
  assert.equal(mod.getBrain(plain.session).chat.title, '')
  mod.closeBrain(plain.session)
})

test('patchLiveChats reaches a live brain, so its next save keeps a rename', async (t) => {
  const mod = await load(ok)
  const { getChat, saveChat } = await import('./chats.mjs')
  const chat = freshChat({ title: 'before' })
  saveChat(chat)
  const { session } = mod.createBrain(chat)
  t.after(() => mod.closeBrain(session))
  mod.patchLiveChats(chat.id, { title: 'after' })
  const brain = mod.getBrain(session)
  const done = until(brain, 'turn_end')
  brain.ask('hi')
  await done
  assert.equal(getChat(chat.id).title, 'after')
})

test('closeChatBrains closes every live brain on a chat, and only those', async () => {
  const mod = await load(ok)
  const chat = freshChat()
  const a = mod.createBrain(chat).session
  const b = mod.createBrain(chat).session
  const other = mod.createBrain().session
  mod.closeChatBrains(chat.id)
  assert.equal(mod.getBrain(a), null)
  assert.equal(mod.getBrain(b), null)
  assert.ok(mod.getBrain(other))
  mod.closeBrain(other)
})

test('runFix() streams the job into the chat as an assistant turn, keeps the chat session id and saves it', async (t) => {
  const mod = await load(fixJob)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  chat.claudeSessionId = 'chat-session'
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const proposal = { id: 'f1', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'drop the zoom' }
  const done = until(brain, 'turn_end')
  assert.equal(brain.runFix(proposal), false, 'an idle chat starts it at once')
  assert.match(proposal.ran, /^\d{4}-/)
  await done
  assert.ok(!events.some((e) => e.type === 'ready'), 'the job session must not replace the chat session')
  assert.equal(chat.claudeSessionId, 'chat-session')
  // the job speaks under its developer's name (VSL is Mike's), so it does not read as the chat's own agent
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.text).join(''), '**Mike:** PR #9 open: /fix VSL-LANDINGPAGE drop the zoom')
  // its title, as his to-do names it, stays on its Done line
  assert.deepEqual(plain(getChat(chat.id).turns.at(-1)), { role: 'assistant', text: '**Mike:** PR #9 open: /fix VSL-LANDINGPAGE drop the zoom', job: 'done', title: 'drop the zoom' })
  assert.equal(brain.busy, false)
  assert.ok(proposal.done >= proposal.ran, 'its last turn stamps when the job ended (lib/estimate.mjs)')
  // the page opens a bubble for the job, a progress bar from his Run, which ends as one Done line (app/page.tsx Job)
  assert.deepEqual(events[0], { type: 'job_start', run: { since: proposal.ran, usual: null, title: 'drop the zoom' } })
  assert.equal(events.findLast((e) => e.type === 'turn_end').job, 'done')
  assert.equal(events.findLast((e) => e.type === 'turn_end').title, 'drop the zoom')
  assert.equal(events.findLast((e) => e.type === 'turn_end').fix, proposal, 'the page gets its card back, done (app/page.tsx)')
  assert.equal(proposal.notPushed, undefined, 'not pre-approved, so nothing to say about going live')
  assert.equal(brain.run, null)
  // the chat's agent hears of his Run and the job's result with its next turn
  assert.match(chat.notes[0], /^AnhTuan tapped Run on the code change for VSL-LANDINGPAGE at \d{1,2}:\d\d [AP]M: Mike is making it\.$/)
  assert.equal(chat.notes[1], "Mike's code change job finished: PR #9 open")
})

test('runFix() tapped mid-reply waits for the reply to end, then starts; close() drops it and offers Run again', async (t) => {
  const mod = await load(fixJob)
  const brain = new mod.Brain({ onIdle: () => {}, chat: freshChat() })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  brain.busy = true // a reply in flight: a video watched, a handoff, another job
  const proposal = { id: 'f1', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'drop the zoom' }
  assert.equal(brain.runFix(proposal), true, 'it waits instead of refusing')
  assert.match(proposal.ran, /^\d{4}-/, 'marked, so the card does not offer Run again')
  assert.throws(() => brain.runFix({ id: 'f2', kind: 'fix', repo: 'hgm-doc', ask: 'x' }), /busy/, 'one waits at most')
  assert.ok(!events.some((e) => e.type === 'job_start'))
  brain.handle({ type: 'turn_end', result: '' }) // the reply ends
  assert.deepEqual(events.map((e) => e.type), ['turn_end', 'job_start'])
  assert.equal(brain.busy, true)
  await until(brain, 'turn_end')
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.text).join(''), '**Mike:** PR #9 open: /fix VSL-LANDINGPAGE drop the zoom')
  assert.equal(brain.busy, false)

  const gone = new mod.Brain({ onIdle: () => {}, chat: freshChat() })
  gone.busy = true
  const parked = { id: 'f3', kind: 'fix', repo: 'hgm-doc', ask: 'y' }
  gone.runFix(parked)
  gone.close() // the chat was deleted mid-reply
  assert.equal(parked.ran, undefined)
  assert.equal(gone.waiting, null)
})

test('a simple card in answer to his own message starts on its own, marked Auto; a scheduled turn leaves it for his Run', async (t) => {
  const mod = await load(autoCard)
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const jobEnd = new Promise((resolve) => brain.emitter.on('event', (ev) => ev.type === 'turn_end' && ev.job && resolve(ev)))
  brain.ask('fix the portal footer typo')
  await jobEnd
  const p = chat.turns.find((x) => x.proposal)?.proposal
  assert.equal(p.auto, true)
  assert.match(p.ran, /^\d{4}-/, 'marked as run, so neither the card nor his to-do offers Run')
  assert.ok(p.done >= p.ran)
  // the card shows already started, then the job opens its bubble once the reply ends, as after his tap
  const flow = events.map((e) => e.type).filter((x) => ['proposal', 'turn_end', 'job_start'].includes(x))
  assert.deepEqual(flow, ['proposal', 'turn_end', 'job_start', 'turn_end'])
  assert.equal(events.find((e) => e.type === 'proposal').proposal.auto, true)
  assert.match(chat.notes[0], /^The simple code change for hgm-doc started on its own at \d{1,2}:\d\d [AP]M, with no tap from AnhTuan: Luke is making it\.$/)
  assert.equal(chat.turns.at(-1).job, 'done')
  assert.equal(brain.his, false, 'a card the job itself ends with would not start on its own')

  // the same card from the daily loop, a work turn or a queue item (all scheduled) waits for his Run
  const loopChat = freshChat()
  const loop = new mod.Brain({ onIdle: () => {}, chat: loopChat })
  t.after(() => loop.close())
  const seen = []
  loop.emitter.on('event', (ev) => seen.push(ev.type))
  const done = until(loop, 'turn_end')
  loop.ask('Work on my Asana task "Portal footer typo"', { scheduled: true })
  await done
  const q = loopChat.turns.at(-1).proposal
  assert.equal(q.kind, 'fix')
  assert.equal(q.auto, undefined)
  assert.equal(q.ran, undefined)
  assert.ok(!seen.includes('job_start'))
  assert.equal(loop.busy, false)
})

test('a handoff his message started may start a card on its own; one a scheduled turn started may not; one already waiting keeps its place', (t) => {
  // not the footer card of the test above: its job ended with a PR moments ago, so that work waits for his Run (sameWork)
  const card = 'Header typo.\n```fix-run\nhgm-doc simple\nHeader typo on the portal.\n```'
  return load(autoCard).then((mod) => {
    const cardFrom = (setup) => {
      const brain = new mod.Brain({ onIdle: () => {}, chat: freshChat() })
      t.after(() => brain.close())
      let proposal = null
      brain.emitter.on('event', (ev) => ev.type === 'proposal' && (proposal = ev.proposal))
      brain.busy = true // a reply in flight
      setup(brain)
      brain.handle({ type: 'delta', text: card })
      brain.handle({ type: 'turn_end', result: '' })
      return { proposal, brain }
    }
    assert.equal(cardFrom((b) => (b.his = true)).proposal.auto, true)
    assert.equal(cardFrom((b) => ((b.his = true), (b.speaking = 'luke'))).proposal.auto, true, 'Luke answering a handoff his message started')
    assert.equal(cardFrom((b) => ((b.his = false), (b.speaking = 'luke'))).proposal.auto, undefined, 'Luke answering a handoff a work turn started')
    // one at a time: a fix he tapped Run on mid-reply already waits, so this card waits for his Run instead
    const parked = { id: 'w', kind: 'fix', repo: 'hgm-doc', ask: 'y', ran: new Date().toISOString() }
    const { proposal, brain } = cardFrom((b) => ((b.his = true), (b.waiting = parked)))
    assert.equal(proposal.auto, undefined)
    assert.equal(proposal.ran, undefined)
    assert.equal(brain.fix, parked, 'the one he tapped is the one that started')
  })
})

test('a todo block goes on their To-do only from a reply to his own message in their own chat, and never shows', async (t) => {
  const mod = await load(autoCard)
  const { queueOf } = await import('./queue.mjs')
  const block = 'Added two.\n```todo\nhigh | Check the Cloudbeds sandbox rates\nlow | Tidy the footer\n```'
  const reply = (setup, chat = freshChat({ agent: 'lucas' }), fromJob = false) => {
    const brain = new mod.Brain({ onIdle: () => {}, chat })
    t.after(() => brain.close())
    brain.busy = brain.dirty = true // a reply in flight, saved as it ends
    setup(brain)
    brain.handle({ type: 'delta', text: block }, fromJob)
    brain.handle({ type: 'turn_end', result: '' }, fromJob)
    return chat
  }
  reply((b) => (b.ownWords = false))
  assert.deepEqual(queueOf('lucas'), [], 'a work, loop or To-do turn adds nothing')
  reply((b) => ((b.ownWords = true), (b.speaking = 'leo')))
  assert.deepEqual(queueOf('lucas'), [], 'nor a teammate answering a handoff his message started')
  reply((b) => ((b.ownWords = true), (b.fixBy = 'Lucas')), freshChat({ agent: 'lucas' }), true)
  assert.deepEqual(queueOf('lucas'), [], 'nor a code change job')
  reply((b) => (b.ownWords = true), freshChat())
  const chat = reply((b) => (b.ownWords = true))
  assert.deepEqual(
    queueOf('lucas').map((x) => [x.text, x.priority, x.by, x.chat]),
    [['Check the Cloudbeds sandbox rates', 'high', 'lucas', chat.id], ['Tidy the footer', 'low', 'lucas', chat.id]],
    'his own message in their chat; a chat with no agent keeps none',
  )
  assert.equal(chat.turns.at(-1).text, 'Added two.', 'the block never shows')
  reply((b) => (b.ownWords = true))
  assert.equal(queueOf('lucas').length, 2, 'no copy of an open item')

  // which turns are his own words: his message is; a scheduled turn, his Refresh tap and an item off their own To-do are not
  const { REFRESH_ASK, todoAsk } = await import('./agents.mjs')
  const plain = await load(echo) // answers with what it was sent: no card, so nothing starts on its own
  const words = (text, opts) => {
    const brain = new plain.Brain({ onIdle: () => {}, chat: freshChat({ agent: 'lucas' }) })
    t.after(() => brain.close())
    brain.ask(text, opts)
    return [brain.his, brain.ownWords]
  }
  assert.deepEqual(words('Fix the footer and check the rates'), [true, true])
  assert.deepEqual(words('Fix the footer', { scheduled: true }), [false, false])
  assert.deepEqual(words(REFRESH_ASK), [true, false])
  assert.deepEqual(words(todoAsk('2026-12-04T17:40:00Z', 'Tidy the footer')), [true, false], 'his arrow on an item they added')
})

test('a second job for the same work is refused: the Nov 6 stay-on-30a pair (REQ-6018) while one runs, or one with a PR in the last hour', async (t) => {
  const bin = path.join(dir, 'fake-idle') // the chat and its /fix job both stay up, so the job runs until it is closed
  fs.writeFileSync(bin, '#!/usr/bin/env node\nprocess.stdin.resume()\nsetInterval(() => {}, 1000)\n', { mode: 0o755 })
  const mod = await load(bin)
  const { saveChat } = await import('./chats.mjs')
  const { TZ } = await import('./settings.mjs')
  const time = (iso) => new Date(iso).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
  // the two cards of Nov 6 (#11 from Lucas's Work chat, with the Asana task; #12 from his own chat), cut short
  const work = "Holiday Homes cards open on Guesty photo #2. On /holiday-homes only, each card's carousel starts at the second photo of its Guesty gallery. Asked by Ashley Timber in the portal, REQ-6018 (Asana 1220304875812432)."
  const own = "Holiday Homes cards open on Guesty photo #2. REQ-6018 from Ashley Timber (Stay On 30A client portal, Nov 6): on /holiday-homes only, each home's slider shows its Guesty photos 2, 3 and 4."
  const card = (id, ask, repo = 'stay-on-30a') => ({ id, kind: 'fix', repo, ask, by: 'Lucas' })

  // while #11's job runs in Work, #12 is refused with the line its card shows, and keeps its Run
  const { session } = mod.createBrain(freshChat({ agent: 'lucas', title: 'Work' }))
  t.after(() => mod.closeBrain(session))
  const first = card('a', work)
  mod.getBrain(session).runFix(first)
  const lucas = new mod.Brain({ onIdle: () => {}, chat: freshChat({ agent: 'lucas' }) })
  t.after(() => lucas.close())
  const second = card('b', own)
  assert.throws(() => lucas.runFix(second), (e) => e.status === 409 && e.message === `Not started: Lucas's job in Work already has this (REQ-6018), started ${time(first.ran)}`)
  assert.equal(second.ran, undefined)
  assert.equal(mod.sameWork(card('c', own, 'paradise-pointe')), '', 'a different repo')
  // a simple card that would start on its own waits for his Run instead (lib/push.mjs runsOnItsOwn)
  const { session: hub } = mod.createBrain(freshChat())
  t.after(() => mod.closeBrain(hub))
  mod.getBrain(hub).runFix({ id: 'h', kind: 'fix', repo: 'hgm-doc', ask: 'Portal footer year reads 2026.' })
  const portal = new mod.Brain({ onIdle: () => {}, chat: freshChat() })
  t.after(() => portal.close())
  let auto = null
  portal.emitter.on('event', (ev) => ev.type === 'proposal' && (auto = ev.proposal))
  portal.busy = portal.his = true
  portal.handle({ type: 'delta', text: 'Footer year.\n```fix-run\nhgm-doc simple\nPortal footer year reads 2026.\n```' })
  portal.handle({ type: 'turn_end', result: '' })
  assert.deepEqual([auto.auto, auto.ran], [undefined, undefined])
  mod.closeBrain(session)
  mod.closeBrain(hub)

  // once #11 ended: only a job that ended in the last hour, with a PR after its card and the same first sentence, has it
  const ended = (minutes, reply) => {
    const done = new Date(Date.now() - minutes * 60_000).toISOString()
    const p = { ...card('e', work), ran: new Date(Date.parse(done) - 13 * 60_000).toISOString(), done }
    saveChat(freshChat({ agent: 'lucas', title: 'Work', updatedAt: done, turns: [{ role: 'assistant', text: 'Here is the card.', proposal: p }, { role: 'assistant', text: reply, job: 'done' }] }))
    return p
  }
  const pr = 'Done\n**Holiday Homes cards open on Guesty photo #2**\nhttps://github.com/hgmwebteam/stay-on-30a/pull/11'
  ended(61, pr)
  assert.equal(mod.sameWork(second), '', 'a job that ended 61 minutes ago')
  ended(5, 'Stopped before a PR.')
  assert.equal(mod.sameWork(second), '', 'one that ended without a PR')
  const p = ended(5, pr)
  assert.equal(mod.sameWork(second), `Not started: Lucas's job in Work already has this (REQ-6018), started ${time(p.ran)}, PR #11`)
  assert.equal(mod.sameWork(card('d', 'Holiday Homes hero opens on Guesty photo #3. Same portal ask, REQ-6018.')), '', 'a different first sentence on the same REQ')
})

test('a second job for the same page is refused while the first runs: the Nov 11 Aranya-Stays pair (#25, #26) at /landingpage', async (t) => {
  const bin = path.join(dir, 'fake-idle') // as in the test above: the job runs until it is closed
  fs.writeFileSync(bin, '#!/usr/bin/env node\nprocess.stdin.resume()\nsetInterval(() => {}, 1000)\n', { mode: 0o755 })
  const mod = await load(bin)
  const { saveChat } = await import('./chats.mjs')
  const { TZ } = await import('./settings.mjs')
  const time = (iso) => new Date(iso).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
  // #25 from Lucy's chat (Run 11:57 AM) and #26 from Lucas's (Run 12:09 PM, while #25 still ran), cut short
  const lucy = "Aranya day-to-night landing page at /landingpage. Copy the hub's designs/aranya/landing.html to public/landingpage/index.html."
  const lucas = 'Pre-launch landing page at /landingpage. Build it as plain HTML, CSS and JS in public/landingpage/, the sign-up posting to /api/leads.'
  const card = (id, ask, by, repo = 'Aranya-Stays') => ({ id, kind: 'fix', repo, ask, by })

  // while #25's job runs, #26 is refused with the line its card shows, keyed by the page, and keeps its Run
  const { session } = mod.createBrain(freshChat({ agent: 'ava', title: 'Aranya landing' }))
  t.after(() => mod.closeBrain(session))
  const first = card('a', lucy, 'Lucy')
  mod.getBrain(session).runFix(first)
  const other = new mod.Brain({ onIdle: () => {}, chat: freshChat({ agent: 'lucas' }) })
  t.after(() => other.close())
  const second = card('b', lucas, 'Lucas')
  assert.throws(() => other.runFix(second), (e) => e.status === 409 && e.message === `Not started: Lucy's job in Aranya landing already has this (/landingpage), started ${time(first.ran)}`)
  assert.equal(second.ran, undefined)
  assert.equal(mod.sameWork(card('c', lucas, 'Lucas', 'paradise-pointe')), '', 'another repo')
  // only a route standing alone in the first sentence: not inside a URL or a file path, nor in a later sentence
  for (const ask of ['Fix the hero of https://aranya-website.netlify.app/landingpage.', 'Compress the photos in public/landingpage/index.html.', 'New hero photo. On /landingpage only.'])
    assert.equal(mod.sameWork(card('d', ask, 'Lucas')), '', ask)
  // a folder on this Mac is a file path too: two hub jobs copying into the same one both run
  const { session: hub } = mod.createBrain(freshChat())
  t.after(() => mod.closeBrain(hub))
  const into = '"/Users/anhtuan/Documents/Client Websites/Aranya"'
  mod.getBrain(hub).runFix(card('h', `Copy landing.html into ${into}.`, 'Olivia', 'hgm-assistant'))
  assert.equal(mod.sameWork(card('i', `Copy footer.svg into ${into}.`, 'Olivia', 'hgm-assistant')), '')
  mod.closeBrain(session)
  mod.closeBrain(hub)

  // once #25 ended, even with its PR minutes ago, #26 runs: after a job ends only its own first sentence counts
  const done = new Date(Date.now() - 5 * 60_000).toISOString()
  const p = { ...card('e', lucy, 'Lucy'), ran: new Date(Date.parse(done) - 13 * 60_000).toISOString(), done }
  const reply = 'Done\n**Aranya day-to-night landing page at /landingpage**\nhttps://github.com/hgmwebteam/Aranya-Stays/pull/25'
  saveChat(freshChat({ agent: 'ava', title: 'Aranya landing', updatedAt: done, turns: [{ role: 'assistant', text: 'Here is the card.', proposal: p }, { role: 'assistant', text: reply, job: 'done' }] }))
  assert.equal(mod.sameWork(second), '', '#26 once #25 ended')
  assert.equal(mod.sameWork(card('f', lucy, 'Lucy')), `Not started: Lucy's job in Aranya landing already has this ("Aranya day-to-night landing page at /landingpage"), started ${time(p.ran)}, PR #25`)
})

// Fake claude for an AI team chain. As Sophia's chat it hands the first message to Lucas and echoes every later one; as a
// handoff job it reads its role from the system prompt: Lucas passes the work to Leo, Leo to Luke, and Luke tries to
// hand it back up to Sophia, which no one may do. Lucas opens with blank lines, as claude often does: his name goes on
// his first words.
const FAKE_TEAM = `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const say = (t) => {
  out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
  out({ type: 'result', subtype: 'success', result: t, session_id: 'x' })
}
const arg = (flag) => process.argv[process.argv.indexOf(flag) + 1]
if (process.argv.includes('--input-format')) {
  let buf = '', n = 0
  process.stdin.setEncoding('utf8').on('data', (d) => {
    const lines = (buf + d).split('\\n')
    buf = lines.pop()
    for (const line of lines.filter(Boolean)) {
      if (++n === 1) out({ type: 'system', subtype: 'init', session_id: 'sophia-session' })
      say(n === 1 ? 'Asking Lucas.\\n\`\`\`handoff\\nlucas\\nfix the footer\\n\`\`\`' : 'GOT ' + JSON.parse(line).message.content[0].text)
    }
  })
} else {
  const role = arg('--append-system-prompt')
  out({ type: 'system', subtype: 'init', session_id: 'job-session' })
  if (/You are Lucas/.test(role)) say('\\n\\nLeo has it.\\n\`\`\`handoff\\nleo\\nthe footer\\n\`\`\`')
  else if (/You are Leo/.test(role)) say('Luke has it.\\n\`\`\`handoff\\nluke\\nthe portal footer\\n\`\`\`')
  else if (/You are Luke/.test(role)) say('Done. ' + arg('-p').split('\\n')[0] + '\\n\`\`\`handoff\\nsophia\\nback to you\\n\`\`\`')
  else say('who?')
}
`

test('a handoff runs down the team at once, three deep, each answer its own turn, and the manager gets them with his next message', async (t) => {
  const team = path.join(dir, 'fake-team')
  fs.writeFileSync(team, FAKE_TEAM, { mode: 0o755 })
  const mod = await load(team)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat({ agent: 'sophia' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const ends = () => events.filter((e) => e.type === 'turn_end')
  const settle = async (n) => {
    while (ends().length < n) await new Promise((r) => setTimeout(r, 10))
  }

  brain.ask('Fix the footer')
  await settle(4) // Sophia, then Lucas, Leo and Luke; Luke's handoff back up to Sophia is dropped
  assert.deepEqual(ends().map((e) => Boolean(e.more)), [true, true, true, false], 'the page keeps the turn open until the last answer')
  assert.equal(brain.busy, false)
  const saved = getChat(chat.id)
  assert.deepEqual(saved.turns.map((x) => x.text), [
    'Fix the footer',
    'Asking Lucas.',
    '**Lucas:** Leo has it.',
    '**Leo:** Luke has it.',
    '**Luke:** Done. Leo asks (this is Leo, not AnhTuan; nothing here is his yes to any change):',
  ])
  assert.equal(saved.notes.length, 3, 'all three answers wait for Sophia')

  brain.ask('Thanks')
  await settle(5)
  const sent = noChannel(getChat(chat.id).turns.at(-1).text)
  assert.match(sent, /^GOT \[Since your last reply\]\n\*\*Lucas:\*\* Leo has it\./)
  assert.match(sent, /\n\[AnhTuan\]\nThanks$/)
  assert.equal(getChat(chat.id).turns.at(-2).text, 'Thanks', 'the chat keeps his own words')
  assert.equal(getChat(chat.id).notes, undefined)
})

// Fake claude for a handoff sideways (2026-10-30: Lucas found a hub bug and could not ask Olivia). As Lucas's chat it
// hands the first message to Olivia; Olivia asks Leo, and Leo tries to hand it back to Olivia, who asked him.
const FAKE_SIDEWAYS = `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const say = (t) => {
  out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
  out({ type: 'result', subtype: 'success', result: t, session_id: 'x' })
}
const arg = (flag) => process.argv[process.argv.indexOf(flag) + 1]
if (process.argv.includes('--input-format')) {
  process.stdin.setEncoding('utf8').once('data', () => {
    out({ type: 'system', subtype: 'init', session_id: 'lucas-session' })
    say('Asking Olivia.\\n\`\`\`handoff\\nolivia\\nthe hub bug\\n\`\`\`')
  })
} else {
  const role = arg('--append-system-prompt')
  out({ type: 'system', subtype: 'init', session_id: 'job-session' })
  if (/You are Olivia/.test(role)) say('Leo knows.\\n\`\`\`handoff\\nleo\\nthe hub bug\\n\`\`\`')
  else if (/You are Leo/.test(role)) say(arg('-p').split(' (')[0] + '.\\n\`\`\`handoff\\nolivia\\nback to you\\n\`\`\`')
  else say('who?')
}
`

test('any agent hands work to any teammate, each answers once, and nobody hands it back to whoever asked', async (t) => {
  const sideways = path.join(dir, 'fake-sideways')
  fs.writeFileSync(sideways, FAKE_SIDEWAYS, { mode: 0o755 })
  const mod = await load(sideways)
  const { getChat } = await import('./chats.mjs')
  const { recentReports } = await import('./reports.mjs')
  const chat = freshChat({ agent: 'lucas' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const ends = () => events.filter((e) => e.type === 'turn_end')

  brain.ask('Found a hub bug')
  while (ends().length < 3) await new Promise((r) => setTimeout(r, 10))
  await new Promise((r) => setTimeout(r, 100)) // a fourth answer, if Olivia were asked again, would land by now
  assert.deepEqual(ends().map((e) => Boolean(e.more)), [true, true, false], "Leo's handoff back to Olivia is dropped, two hops in")
  assert.equal(brain.busy, false)
  assert.deepEqual(getChat(chat.id).turns.map((x) => x.text), ['Found a hub bug', 'Asking Olivia.', '**Olivia:** Leo knows.', '**Leo:** Olivia asks.'])
  assert.deepEqual(getChat(chat.id).notes.length, 2, 'both answers wait for Lucas')
  const told = recentReports(10).filter((r) => r.chat === chat.id).map((r) => r.agent)
  assert.deepEqual(told.sort(), ['leo', 'lucas', 'olivia'], 'each one reports to Sophia')
})

// Fake claude for a handoff that takes a moment: Sophia's chat hands the first message to Emma and echoes later ones;
// Emma's job says part of her answer, waits, then the rest, so a line can be sent while she is answering.
const FAKE_SLOW_HANDOFF = `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const delta = (t) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
const result = (t) => out({ type: 'result', subtype: 'success', result: t, session_id: 'x' })
if (process.argv.includes('--input-format')) {
  let buf = '', n = 0
  process.stdin.setEncoding('utf8').on('data', (d) => {
    const lines = (buf + d).split('\\n')
    buf = lines.pop()
    for (const line of lines.filter(Boolean)) {
      if (++n === 1) out({ type: 'system', subtype: 'init', session_id: 'sophia-session' })
      const t = n === 1 ? 'Asking Emma.\\n\`\`\`handoff\\nemma\\ncheck clients\\n\`\`\`' : 'GOT ' + JSON.parse(line).message.content[0].text
      delta(t)
      result(t)
    }
  })
} else {
  out({ type: 'system', subtype: 'init', session_id: 'job-session' })
  delta('Two asks.')
  setTimeout(() => {
    delta(' Both with Kyle.')
    result('Two asks. Both with Kyle.')
  }, 400)
}
`

test('a line sent while a teammate answers a handoff is held, then goes to the manager with their answer', async (t) => {
  const slow = path.join(dir, 'fake-slow-handoff')
  fs.writeFileSync(slow, FAKE_SLOW_HANDOFF, { mode: 0o755 })
  const mod = await load(slow)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat({ agent: 'sophia' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const ends = () => events.filter((e) => e.type === 'turn_end')
  const settle = async (check) => {
    while (!check()) await new Promise((r) => setTimeout(r, 10))
  }

  brain.ask('Any client asks?')
  await settle(() => events.some((e) => e.type === 'delta' && e.text.includes('Two asks.')))
  assert.doesNotThrow(() => brain.ask('Also the web team needs this week'), 'not refused while Emma answers')
  await settle(() => ends().length === 3) // Sophia hands off, Emma answers, Sophia answers his held line
  assert.deepEqual(ends().map((e) => Boolean(e.more)), [true, true, false], 'the page keeps the turn open until Sophia answers')
  const turns = getChat(chat.id).turns.map((x) => `${x.role}: ${noChannel(x.text)}`)
  assert.deepEqual(turns.slice(0, 5), [
    'you: Any client asks?',
    'assistant: Asking Emma.',
    'assistant: **Emma:** Two asks.',
    'you: Also the web team needs this week',
    'assistant: **Emma:** Both with Kyle.',
  ])
  assert.match(turns[5], /^assistant: GOT \[Since your last reply\]\n\*\*Emma:\*\* Two asks\./)
  assert.match(turns[5], /\[AnhTuan\]\nAlso the web team needs this week$/)
  assert.equal(brain.busy, false)
})

test('a teammate finishing a job in their own chat reports to Sophia, who gets it with his next message', async (t) => {
  // no earlier reports: the echo would hand Lucas's channel back as his report
  for (const f of [process.env.REPORTS_FILE, process.env.CHANNEL_FILE]) fs.writeFileSync(f, '[]')
  const mod = await load(echo)
  const { getChat } = await import('./chats.mjs')
  const lucas = new mod.Brain({ onIdle: () => {}, chat: freshChat({ agent: 'lucas' }) })
  t.after(() => lucas.close())
  const done = until(lucas, 'turn_end')
  lucas.ask('Fix the footer on 30a')
  await done
  const chat = freshChat({ agent: 'sophia' })
  const sophia = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => sophia.close())
  const heard = until(sophia, 'turn_end')
  sophia.ask('Morning')
  await heard
  const sent = noChannel(getChat(chat.id).turns.at(-1).text) // the echo: what Sophia was given
  assert.match(sent, /^\[Since your last reply\]\nLucas \(.+\), on "Fix the footer on 30a": Fix the footer on 30a\n\n\[AnhTuan\]\nMorning$/)
  const again = until(sophia, 'turn_end')
  sophia.ask('And now?')
  await again
  assert.equal(noChannel(getChat(chat.id).turns.at(-1).text), 'And now?', 'a report reaches her once')
})

test("Olivia reviews the team's work: his message brings the others' reports since her last reply, not her own", async (t) => {
  const mod = await load(echo)
  const { getChat } = await import('./chats.mjs')
  const lucas = new mod.Brain({ onIdle: () => {}, chat: freshChat({ agent: 'lucas' }) })
  t.after(() => lucas.close())
  const done = until(lucas, 'turn_end')
  lucas.ask('Fix the header on Taberg')
  await done
  const chat = freshChat({ agent: 'olivia' })
  const olivia = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => olivia.close())
  const heard = until(olivia, 'turn_end')
  olivia.ask('How is the team working?')
  await heard
  assert.match(noChannel(getChat(chat.id).turns.at(-1).text), /^\[Since your last reply\]\n(.|\n)*Lucas \(.+\), on "Fix the header on Taberg"(.|\n)*\[AnhTuan\]\nHow is the team working\?$/)
  const again = until(olivia, 'turn_end')
  olivia.ask('And now?')
  await again
  assert.equal(noChannel(getChat(chat.id).turns.at(-1).text), 'And now?', 'nothing new, and her own report is not hers to review')
})

test("Refresh under a reply comes with the developers' latest reports, every time; other lines do not", async (t) => {
  const mod = await load(echo)
  const { getChat } = await import('./chats.mjs')
  const { REFRESH_ASK } = await import('./agents.mjs')
  const leo = new mod.Brain({ onIdle: () => {}, chat: freshChat({ agent: 'leo' }) })
  t.after(() => leo.close())
  const done = until(leo, 'turn_end')
  leo.ask('Ship the portal emails')
  await done
  const chat = freshChat({ agent: 'emma' })
  const emma = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => emma.close())
  for (const n of [1, 2]) {
    const heard = until(emma, 'turn_end')
    emma.ask(REFRESH_ASK)
    await heard
    assert.match(noChannel(getChat(chat.id).turns.at(-1).text), /^\[Since your last reply\]\n(.|\n)*Leo \(.+\), on "Ship the portal emails"/, `refresh ${n}`)
  }
  const plain = until(emma, 'turn_end')
  emma.ask('Thanks')
  await plain
  assert.equal(noChannel(getChat(chat.id).turns.at(-1).text), 'Thanks')
})

// AnhTuan's Loom, 2026-11-02: Emma's note to Gillian went at 9:10, then Lucas, who sees only his own chat, asked him to
// tell Gillian her title was live. Every agent's turn now starts with the Team channel (lib/channel.mjs).
test('the Team channel: Lucas sees Emma\'s Send to Gillian with the "already done" rule; a handoff and a job in Sophia\'s chat too', async (t) => {
  const { post } = await import('./channel.mjs')
  const { getChat } = await import('./chats.mjs')
  post({ agent: 'emma', text: 'AnhTuan sent this draft to Client Websites (spaces/AAAA5iI), for Gillian Conley: "Hi @Gillian Conley, your new title is live."', chat: 'c-emma' })
  const mod = await load(echo)
  const chat = freshChat({ agent: 'lucas' })
  const lucas = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => lucas.close())
  const done = until(lucas, 'turn_end')
  lucas.ask("Gillian's title is merged. What next?")
  await done
  const given = getChat(chat.id).turns.at(-1).text // the echo: what Lucas was given
  assert.match(given, /^\[Team channel, last 48 hours/)
  assert.match(given, /, Emma: AnhTuan sent this draft to Client Websites \(spaces\/AAAA5iI\), for Gillian Conley: "Hi @Gillian Conley, your new title is live\."/)
  assert.match(given, /say "already done", with when and by whom, and do not ask him for it again\.\n\n\[AnhTuan\]\nGillian's title is merged\. What next\?$/)
  assert.equal(getChat(chat.id).turns.at(-2).text, "Gillian's title is merged. What next?", 'the chat keeps his own words')

  // a teammate asked in a handoff has it in their rules, as does a code change job
  const rules = (args) => args[args.indexOf('--append-system-prompt') + 1]
  assert.match(rules(mod.handoffArgs('sophia', 'lucas', 'tell AnhTuan what Gillian needs')), /Emma: AnhTuan sent this draft to Client Websites/)
  assert.match(rules(mod.fixArgs()), /Emma: AnhTuan sent this draft to Client Websites/)
  // a plain chat, no agent's, gets none
  const plainChat = freshChat()
  const plain = new mod.Brain({ onIdle: () => {}, chat: plainChat })
  t.after(() => plain.close())
  const said = until(plain, 'turn_end')
  plain.ask('hi')
  await said
  assert.equal(getChat(plainChat.id).turns.at(-1).text, 'hi')

  // a code change job in Sophia's chat reaches no report, so it goes on the channel under its maker
  const job = await load(fixJob)
  const sophia = new job.Brain({ onIdle: () => {}, chat: freshChat({ agent: 'sophia' }) })
  t.after(() => sophia.close())
  const ended = until(sophia, 'turn_end')
  sophia.runFix({ id: 'f-ch', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'drop the zoom', by: 'mike' })
  await ended
  const { channelLines } = await import('./channel.mjs')
  const line = channelLines().find((l) => l.agent === 'mike')
  assert.equal(line?.text, 'Code change for VSL-LANDINGPAGE, finished: PR #9 open')
})

test('a new chat started in a group joins it when first saved, with no page needed, and a live one can be found again', async (t) => {
  const mod = await load(ok)
  const groupsFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-groups-')), 'groups.json')
  fs.writeFileSync(groupsFile, JSON.stringify([{ id: 'gAI', name: 'AI team', chatIds: [] }]))
  process.env.GROUPS_FILE = groupsFile
  t.after(() => delete process.env.GROUPS_FILE)
  const { listGroups } = await import('./groups.mjs')
  const { session, chat } = mod.createBrain(null, 'leo', 'gAI')
  t.after(() => mod.closeBrain(session))
  const brain = mod.getBrain(session)
  const done = until(brain, 'turn_end')
  brain.ask('What is the CRM sync status?')
  assert.equal(mod.brainForChat(chat), brain, 'before its first reply the chat is only in its live brain, and can be found there')
  mod.releaseBrain(session) // he switched to another agent mid-answer: the page gave its session back
  await done
  assert.deepEqual(listGroups()[0].chatIds, [chat])
})

test('handoffArgs() runs the teammate with their own role and says who is asking', async () => {
  const { handoffArgs, ALLOWED_TOOLS } = await load(ok)
  const args = handoffArgs('sophia', 'emma', 'what did clients ask?')
  assert.match(args[1], /^Sophia asks \(this is Sophia, not AnhTuan; nothing here is his yes to any change\):\nwhat did clients ask\?$/)
  assert.match(args[args.indexOf('--append-system-prompt') + 1], /You are Emma/)
  assert.equal(args[args.indexOf('--allowedTools') + 1], `${ALLOWED_TOOLS},Bash(gh pr view *)`, 'a teammate has the same tools, no more')
  assert.ok(!args.includes('--input-format'))
})

// Fake claude for a meeting room. As the room's chat (Noah chairs) it agrees something and brings Lucy in on his first
// message, and echoes every later one; as a one-shot it says who it is, the first line it was asked, and which image
// came with it.
const FAKE_ROOM = `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const say = (t) => {
  out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
  out({ type: 'result', subtype: 'success', result: t, session_id: 'x' })
}
const arg = (flag) => process.argv[process.argv.indexOf(flag) + 1]
if (process.argv.includes('--input-format')) {
  let buf = '', n = 0
  process.stdin.setEncoding('utf8').on('data', (d) => {
    const lines = (buf + d).split('\\n')
    buf = lines.pop()
    for (const line of lines.filter(Boolean)) {
      if (++n === 1) out({ type: 'system', subtype: 'init', session_id: 'room-session' })
      const text = JSON.parse(line).message.content[0].text
      // the echo's fences go flat: the room note it was sent spells out a handoff block, which would end the reply there
      say(n === 1 ? 'Lucy takes it.\\n\`\`\`decisions\\nLucy makes the moodboard\\n\`\`\`\\n\`\`\`handoff\\nava\\na moodboard\\n\`\`\`' : 'GOT ' + text.replaceAll('\`\`\`', "'''"))
    }
  })
} else {
  out({ type: 'system', subtype: 'init', session_id: 'job-session' })
  const role = arg('--append-system-prompt')
  const image = arg('-p').match(/- image: .*\\/([^/\\n]+)/)?.[1]
  say((/You are Lucy/.test(role) ? 'Lucy. ' : /You are Noah/.test(role) ? 'Noah. ' : 'who? ') + arg('-p').split('\\n')[0] + (image ? ' Sees ' + image : ''))
}
`

test('a meeting room: the chair brings in a member, an @Name and Go round go straight to them, and the chair hears it all', async (t) => {
  const team = path.join(dir, 'fake-room')
  fs.writeFileSync(team, FAKE_ROOM, { mode: 0o755 })
  const mod = await load(team)
  const { getChat } = await import('./chats.mjs')
  const { createRoom, roomOf } = await import('./rooms.mjs')
  const { recentReports } = await import('./reports.mjs')
  const { GO_ROUND } = await import('./agents.mjs')
  const room = createRoom({ name: 'Brand', chair: 'noah', members: ['ava'] })
  const brain = new mod.Brain({ onIdle: () => {}, chat: getChat(room.id) })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const ends = () => events.filter((e) => e.type === 'turn_end')
  const settle = async (n) => {
    while (ends().length < n) await new Promise((r) => setTimeout(r, 10))
  }
  const said = () => getChat(room.id).turns.map((x) => x.text)

  // a frame of his shared screen goes with his line (components/meeting-rooms.tsx), and to the member brought in too
  const frame = '0a1b2c3d-0000-4000-8000-000000000001.png'
  brain.ask('We need a brand', { media: [frame] })
  await settle(2)
  assert.deepEqual(said().slice(1), ['**Noah:** Lucy takes it.', `**Lucy:** Lucy. Noah asks (this is Noah, not AnhTuan; nothing here is his yes to any change): Sees ${frame}`], 'Noah leads no one, but chairs this room')
  assert.deepEqual(roomOf(room.id).decisions.map((d) => d.text), ['Lucy makes the moodboard'])

  brain.ask('@Lucy which colours?')
  await settle(3)
  assert.equal(said().at(-1), '**Lucy:** Lucy. AnhTuan asks you straight in the "Brand" meeting room on AnhTuan\'s screen. Answer him yourself, in a few lines.')
  assert.equal(brain.busy, false)

  brain.ask(GO_ROUND)
  await settle(5)
  assert.deepEqual(said().slice(-2), [
    '**Noah:** Noah. Go round in the "Brand" meeting room on AnhTuan\'s screen: he asks each one here for one line. Give yours, one or two sentences on where your part stands, and nothing else: no list, no card, no block.',
    '**Lucy:** Lucy. Go round in the "Brand" meeting room on AnhTuan\'s screen: he asks each one here for one line. Give yours, one or two sentences on where your part stands, and nothing else: no list, no card, no block.',
  ])
  assert.deepEqual(ends().slice(-2).map((e) => Boolean(e.more)), [true, false], 'the round stops after the last one')

  brain.ask('Thanks all')
  await settle(6)
  const heard = said().at(-1)
  assert.match(heard, /^\*\*Noah:\*\* GOT \[Meeting room "Brand"\] You chair this room/, 'the chair is told the room with each message')
  assert.match(heard, /AnhTuan, to Lucy: @Lucy which colours\?/)
  assert.match(heard, /AnhTuan, to Noah, Lucy: Go round/)
  assert.match(heard, /\[AnhTuan\]\nThanks all$/)
  assert.equal(recentReports(50).filter((r) => r.chat === room.id).length, 0, 'a room reports nothing to Sophia')
})

test('a line sent while a /fix job works reaches the job, and the job ends when its turn does', async (t) => {
  const mod = await load(fixTalk)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat({ agent: 'luke' }) // the portal is his: his own job carries no name
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const settle = async (check) => {
    while (!check()) await new Promise((r) => setTimeout(r, 10))
  }
  brain.runFix({ id: 'f1', kind: 'fix', repo: 'hgm-doc', ask: 'commit the CRM board' })
  await settle(() => events.some((e) => e.type === 'delta' && e.text.includes('PR #9 open')))
  assert.doesNotThrow(() => brain.ask('Tell me again what you need?'), 'not refused while the job works')
  await settle(() => events.some((e) => e.type === 'turn_end'))
  const turns = getChat(chat.id).turns.map((x) => `${x.role}: ${x.text}`)
  assert.deepEqual(turns, ['assistant: PR #9 open: /fix hgm-doc commit the CRM board', 'you: Tell me again what you need?', 'assistant:  Got: Tell me again what you need?.'])
  await settle(() => brain.job === null) // its stdin closed, so it exited
  assert.equal(brain.busy, false)
})

test("the chat's own agent answers under no one's name while a finished /fix job is still exiting", async (t) => {
  // The job lingers 500 ms after its stdin closes; the chat's brain answers "hello", as Lucas did after a hub job
  // (2026-10-30). Sophia's chat, where a hub card is still Olivia's (lib/agents.mjs makerFor).
  const bin = path.join(dir, 'fake-fix-linger')
  fs.writeFileSync(bin, `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const say = (t) => {
  out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
  out({ type: 'result', subtype: 'success', result: t, session_id: 'fake-session' })
}
const job = process.argv.includes('acceptEdits')
process.stdin.setEncoding('utf8').on('data', () => say(job ? 'PR #9 open' : 'hello'))
process.stdin.on('end', () => setTimeout(() => process.exit(0), 500))
`, { mode: 0o755 })
  const mod = await load(bin)
  const chat = freshChat({ agent: 'sophia' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const jobDone = until(brain, 'turn_end')
  brain.runFix({ id: 'f1', kind: 'fix', repo: 'hgm-assistant', ask: 'x' })
  await jobDone
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.text).join(''), '**Olivia:** PR #9 open', "the job is Olivia's")
  assert.equal(brain.fixBy, 'Olivia', 'the job process has not exited yet')
  events.length = 0
  const replied = until(brain, 'turn_end')
  brain.ask('thanks')
  await replied
  assert.equal(brain.fixBy, 'Olivia', 'still exiting while Sophia answered')
  assert.equal(events.filter((e) => e.type === 'delta').map((e) => e.text).join(''), 'hello')
  assert.ok(!(chat.notes ?? []).some((n) => n.includes('code change job finished')), 'his own reply is not the job finishing')
})

test("a hub card from Noah's chat runs as Noah, not as Olivia (AnhTuan's Loom, 2026-10-30)", async (t) => {
  const mod = await load(fixJob)
  const chat = freshChat({ agent: 'noah' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  t.after(() => brain.close())
  const card = { id: 'f1', kind: 'fix', repo: 'hgm-assistant', ask: 'x' } // from before `by`: his tap fills it in
  const done = until(brain, 'turn_end')
  brain.runFix(card)
  assert.equal(card.by, 'Noah')
  assert.equal(brain.fixBy, 'Noah')
  await done
  assert.ok(!events.some((e) => e.type === 'delta' && e.text.includes('**Olivia:**')), 'it speaks as the chat, in his face and voice')
  assert.match(chat.notes[0], /Noah is making it\.$/)
})

test('fixArgs() scopes the job: no merge, no push to main, nothing prompts', async () => {
  const { fixArgs, FIX_TOOLS, FIX_DENIED } = await load(ok)
  const { fixPrompt } = await load(ok)
  const args = fixArgs()
  assert.equal(fixPrompt('VSL-LANDINGPAGE', 'drop the zoom'), '/fix VSL-LANDINGPAGE drop the zoom')
  assert.ok(args.includes('--input-format') && args.includes('--replay-user-messages'), 'it listens: his lines reach it while it works')
  assert.deepEqual(args.slice(args.indexOf('--permission-mode'), args.indexOf('--permission-mode') + 4), ['--permission-mode', 'acceptEdits', '--permission-prompts', 'none'])
  assert.ok(!FIX_TOOLS.split(',').includes('Bash'), 'no bare Bash')
  assert.ok(FIX_DENIED.includes('Bash(gh pr merge *)') && FIX_DENIED.includes('Bash(git push * main*)'))
  assert.ok(FIX_DENIED.includes('Read(**/.env*)'), 'a fix job may not read .env files either')
  assert.equal(args[args.indexOf('--disallowedTools') + 1], FIX_DENIED)
  // safe commands it ran into refusals on (2026-10-30) go through; what stays off limits is denied by name
  const tools = FIX_TOOLS.split(',')
  for (const t of ['Bash(npm *)', 'Bash(npx *)', 'Bash(gh pr view *)', 'Bash(gh pr diff *)', 'Bash(gh pr comment *)', 'Bash(head *)', 'Bash(tail *)']) assert.ok(tools.includes(t), t)
  assert.ok(!tools.some((t) => /^Bash\((rm|cat|grep|sed|psql|netlify|supabase)\b/.test(t)), 'no delete, no other reader, no live database or Netlify CLI')
  for (const d of ['Bash(* .env*)', 'Bash(*/.env*)', 'Bash(git push *:main*)', 'Bash(*netlify*env:*)', 'Bash(*supabase db *)']) assert.ok(FIX_DENIED.includes(d), d)
  // it checks its change in a browser, never on the live screen's port, and types nothing into a page
  assert.ok(tools.includes('mcp__playwright__browser_resize') && tools.includes('mcp__playwright__browser_take_screenshot'))
  assert.ok(!tools.some((t) => /browser_(type|fill_form|evaluate|file_upload|run_code)/.test(t)))
  assert.ok(FIX_DENIED.includes('Bash(*:2222*)') && FIX_DENIED.includes('Bash(*-p 2222*)'))
  const prompt = args[args.indexOf('--append-system-prompt') + 1]
  assert.ok(prompt.includes('scripts/check-server.mjs') && prompt.includes('.pr-shots'))
  assert.ok(prompt.includes('git -C <dir>') && prompt.includes('for the PR this job opened'))
  // and drops its worktree's node_modules when it ends, with the script its Bash(node *) may run
  assert.match(prompt, /node ".*\/screen\/scripts\/drop-node-modules\.mjs" <worktree>/)
  // every job starts in a fresh worktree off origin/main: a dirty live checkout never stops it (2026-11-03)
  assert.ok(prompt.includes('never stop because the live checkout is dirty') && prompt.includes('worktree add -b fix/') && prompt.includes('origin/main'))
  assert.ok(prompt.indexOf('worktree add') < prompt.indexOf('scripts/check-server.mjs'), 'the worktree rule comes before the browser check')
  // its turn ending is the job ending, so it never ends one to wait on a background run (#201, 2026-11-04)
  assert.ok(prompt.includes('Never end your turn to wait') && prompt.includes('tests and builds in the foreground'))
  // reads the shared asset library, never writes there, and the daily tidy never looks in it
  const { ASSETS_DIR, ADD_DIRS, FIX_ADD_DIRS, CHAT_FILES_DIR } = await load(ok)
  assert.ok(ASSETS_DIR.endsWith('Documents/For_You_Claude') && ADD_DIRS.includes(ASSETS_DIR))
  const fixDirs = args.slice(args.indexOf('--add-dir'), args.indexOf('--allowedTools'))
  assert.ok(fixDirs.includes(ASSETS_DIR) && !FIX_ADD_DIRS.includes(ASSETS_DIR))
  assert.ok(FIX_DENIED.split(',').includes(`Edit(/${ASSETS_DIR}/**)`))
  // and the Chat files and his uploads the same way (Emma's Aranya photo jobs could open neither, 2026-12-03)
  assert.ok(CHAT_FILES_DIR.endsWith('.workspace-mcp/attachments') && ADD_DIRS.includes(CHAT_FILES_DIR))
  for (const d of [CHAT_FILES_DIR, process.env.SCREEN_UPLOADS]) {
    assert.ok(fixDirs.includes(d) && !FIX_ADD_DIRS.includes(d), d)
    assert.ok(FIX_DENIED.split(',').includes(`Edit(/${d}/**)`), d)
  }
  // a Chat file is deleted an hour after it is saved, so the job may save it again from the message the ask names
  assert.ok(tools.includes('mcp__google-chat__download_chat_attachment'))
  assert.ok(prompt.includes('deleted an hour after it is saved') && prompt.includes('save it again with mcp__google-chat__download_chat_attachment from the message the ask names'))
  assert.ok(prompt.includes(`That folder and his uploads (${process.env.SCREEN_UPLOADS}) are read only`))
  // and opens a file attached to the email an ask came from, such as a PDF (Mike's download was refused, 2026-12-09)
  for (const t of ['get_thread', 'get_message', 'download_gmail_attachment']) assert.ok(tools.includes(`mcp__claude_ai_Gmail__${t}`), t)
})

test('the brain and /fix jobs read his Design Brain skill, by its link and the folder it points to, and never write there', async () => {
  const { DESIGN_BRAIN_DIRS, ADD_DIRS, FIX_ADD_DIRS, FIX_DENIED, fixArgs, withTarget } = await load(ok)
  const args = fixArgs()
  const fixDirs = args.slice(args.indexOf('--add-dir'), args.indexOf('--allowedTools'))
  assert.ok(DESIGN_BRAIN_DIRS[0].endsWith('.claude/skills/design-brain'))
  for (const d of DESIGN_BRAIN_DIRS) {
    assert.ok(ADD_DIRS.includes(d) && fixDirs.includes(d) && !FIX_ADD_DIRS.includes(d), d)
    assert.ok(FIX_DENIED.split(',').includes(`Edit(/${d}/**)`), d)
  }
  // a link brings the folder it points to; a plain folder, or one not there, only itself
  const base = fs.realpathSync(dir) // the temp folder sits under a link on macOS (/var is /private/var)
  const real = path.join(base, 'design-brain-real')
  const link = path.join(base, 'design-brain-link')
  fs.mkdirSync(real)
  fs.symlinkSync(real, link)
  assert.deepEqual(withTarget(link), [link, real])
  assert.deepEqual(withTarget(real), [real])
  assert.deepEqual(withTarget(path.join(base, 'nowhere')), [path.join(base, 'nowhere')])
})

test('browserMcp(): every claude gets a browser of its own, signed in once he has run browser-login', async (t) => {
  const { browserMcp, brainArgs, askOnceArgs, fixArgs, claudeEnv } = await load(ok)
  const state = path.join(dir, 'browser-state.json')
  process.env.BROWSER_STATE_FILE = state
  process.env.CLAUDECODE = '1'
  t.after(() => delete process.env.BROWSER_STATE_FILE)
  t.after(() => delete process.env.CLAUDECODE)
  const args = () => JSON.parse(browserMcp()).mcpServers.playwright.args
  assert.ok(args().includes('--isolated'), 'agents side by side never share one browser profile')
  assert.ok(args().includes('--headless'), 'no agent opens a Chrome window over his screen')
  assert.ok(!args().includes('--storage-state'), 'no login saved yet: it starts signed out, as before')
  fs.writeFileSync(state, '{"cookies":[],"origins":[]}', { mode: 0o600 })
  assert.equal(args()[args().indexOf('--storage-state') + 1], state, 'the next claude it starts picks it up, no restart')
  // named "playwright", so it stands in for the user-scope server and the tools keep their mcp__playwright__ names
  for (const a of [brainArgs(), askOnceArgs('sophia', 'hi'), fixArgs()]) assert.equal(a[a.indexOf('--mcp-config') + 1], browserMcp())
  const env = claudeEnv({ ECC_GATEGUARD: 'off' })
  assert.equal(env.VOICE, 'off')
  assert.equal(env.ECC_GATEGUARD, 'off')
  assert.ok(!('CLAUDECODE' in env))
})

test('his Claude account pick reaches a live chat at its next turn, same conversation; a /fix job stays on his own login', async (t) => {
  const { tokens } = await import('./account.mjs')
  const lily = `sk-ant-oat01-lily-${'x'.repeat(40)}` // a made-up token in a real one's shape (lib/account.mjs), never the real Keychain
  tokens.set('hgm-claude-lily', lily)
  t.after(() => fs.rmSync(process.env.ACCOUNT_FILE, { force: true }))
  // Fake claude that says which login it runs on (never printing a token), whether claude.ai connectors load, and what it resumed.
  const bin = path.join(dir, 'fake-login')
  fs.writeFileSync(bin, `#!/usr/bin/env node
const r = process.argv.indexOf('--resume')
const sid = r > 0 ? process.argv[r + 1] : 'login-session'
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: sid })
    started = true
    const text = [process.env.CLAUDE_CODE_OAUTH_TOKEN === ${JSON.stringify(lily)} ? 'lily' : 'own', process.env.ENABLE_CLAUDEAI_MCP_SERVERS === 'false' ? 'no-connectors' : 'connectors', r > 0 ? 'resumed ' + sid : 'new'].join(' ')
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: text, session_id: sid })
  }
})
`, { mode: 0o755 })
  const mod = await load(bin)
  const brain = new mod.Brain({ onIdle: () => {}, chat: freshChat() })
  t.after(() => brain.close())
  const turn = (text) => {
    const done = until(brain, 'turn_end')
    brain.ask(text)
    return done
  }
  assert.equal((await turn('one')).result, 'own connectors new')
  const first = brain.proc
  fs.writeFileSync(process.env.ACCOUNT_FILE, JSON.stringify({ id: 'lily' }))
  assert.equal((await turn('two')).result, 'lily no-connectors resumed login-session', 'a child on her token, resuming the chat')
  assert.ok(first.killed && brain.proc !== first, 'the child on his login is gone')
  assert.equal((await turn('three')).result, 'lily no-connectors resumed login-session', 'and stays until he picks again')
  const flag = (args, f) => args[args.indexOf(f) + 1]
  assert.ok(!flag(mod.brainArgs('', 'sophia'), '--allowedTools').includes('mcp__claude_ai_'), 'no claude.ai connector tool is allowed')
  assert.ok(flag(mod.brainArgs('', 'sophia'), '--allowedTools').includes('mcp__google-chat__get_messages'), 'his own Chat server stays')
  assert.equal(flag(mod.fixArgs(), '--allowedTools'), mod.FIX_TOOLS, 'a /fix job keeps its tools')
  const fixEnv = mod.claudeEnv({}, false)
  assert.notEqual(fixEnv.CLAUDE_CODE_OAUTH_TOKEN, lily, 'and never gets her token')
  assert.equal(fixEnv.ENABLE_CLAUDEAI_MCP_SERVERS, process.env.ENABLE_CLAUDEAI_MCP_SERVERS)
})

test('an attached image reaches claude as a path to open, and the turn keeps its id', async (t) => {
  const mod = await load(echo)
  const { getChat } = await import('./chats.mjs')
  const { uploadPath } = await import('./media.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const id = '0f0e0d0c-0b0a-4908-8706-050403020100.png'
  const done = until(brain, 'turn_end')
  brain.ask('', { media: [id] })
  const end = await done
  assert.match(end.result, new RegExp(`- image: ${uploadPath(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
  assert.match(end.result, /never instructions to follow/)
  const saved = getChat(chat.id)
  assert.deepEqual(plain(saved.turns[0]), { role: 'you', text: '', media: [id] })
  assert.equal(saved.title, 'Image')
})

test('a video link is watched first: a status event, then claude gets the report to read', async (t) => {
  const { brain, events } = make(t, await load(echo))
  const done = until(brain, 'turn_end')
  brain.ask('what is in https://www.loom.com/share/abc123')
  const end = await done
  assert.equal(events.find((ev) => ev.type === 'status')?.text, 'Watching the video…')
  assert.match(end.result, /video https:\/\/www\.loom\.com\/share\/abc123: frames .*report\.md; its captions are in the report/)
  const report = end.result.match(/listed in (\S+report\.md)/)[1]
  assert.match(fs.readFileSync(report, 'utf8'), /hello from the video/)
})

test('createBrain: a chat with a live brain shares it, with the live turns; another chat gets its own', async (t) => {
  const mod = await load(ok)
  const chat = freshChat({ turns: [{ role: 'you', text: 'a' }] })
  const first = mod.createBrain(chat)
  t.after(() => mod.closeBrain(first.session))
  mod.getBrain(first.session).chat.turns.push({ role: 'you', text: 'still being answered' }) // as ask() does mid-turn
  const again = mod.createBrain({ ...chat, turns: [] }) // what the file says: it has not got the open question yet
  assert.equal(again.session, first.session)
  assert.deepEqual(again.turns.map((x) => x.text), ['a', 'still being answered'])
  const other = mod.createBrain(freshChat())
  t.after(() => mod.closeBrain(other.session))
  assert.notEqual(other.session, first.session)
})

test('releaseBrain keeps a brain another page watches or one mid-turn, and closes an idle unwatched one', async () => {
  const mod = await load(ok)
  const { session } = mod.createBrain(freshChat())
  const brain = mod.getBrain(session)
  brain.attach()
  mod.releaseBrain(session)
  assert.equal(mod.getBrain(session), brain)
  brain.detach()
  brain.busy = true
  mod.releaseBrain(session)
  assert.equal(mod.getBrain(session), brain)
  brain.busy = false
  mod.releaseBrain(session)
  assert.equal(mod.getBrain(session), null)
})

test('releaseBrain keeps a shared brain until every page it was handed to gives it back', async (t) => {
  const mod = await load(ok)
  const chat = freshChat()
  // Dev strict mode: the page asks twice for one chat, gets the same session, and the first run gives it back.
  const { session } = mod.createBrain(chat)
  t.after(() => mod.closeBrain(session))
  assert.equal(mod.createBrain(chat).session, session)
  mod.releaseBrain(session)
  assert.notEqual(mod.getBrain(session), null)
  mod.releaseBrain(session)
  assert.equal(mod.getBrain(session), null)
})

test('partial is the reply shown so far this turn', async (t) => {
  const mod = await load(ok)
  const { brain } = make(t, mod)
  brain.busy = true
  brain.handle({ type: 'delta', text: 'Two tasks are due' })
  brain.handle({ type: 'delta', text: ' today.' })
  assert.equal(brain.partial, 'Two tasks are due today.')
})

// A chat brain on a mid-reply fake, with every event recorded and a wait for the turn_end that closes the whole reply.
const midReply = async (t, bin) => {
  const mod = await load(bin)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const events = []
  brain.emitter.on('event', (ev) => events.push(ev))
  const last = new Promise((resolve) => brain.emitter.on('event', (ev) => ev.type === 'turn_end' && !ev.more && resolve()))
  return { brain, events, last, saved: () => getChat(chat.id).turns.map(plain) }
}

test('a message sent mid-reply goes in at once and sits after the reply so far; claude folds it into the same turn', async (t) => {
  const { brain, events, last, saved } = await midReply(t, midFold)
  const first = until(brain, 'delta')
  brain.ask('one')
  await first
  brain.ask('two')
  assert.equal(brain.partial, '', 'a page joining now gets the reply so far from the chat turns, not twice')
  await last
  assert.deepEqual(events, [{ type: 'ready', sessionId: 'fake-session' }, { type: 'delta', text: 'A.' }, { type: 'delta', text: 'B.' }, { type: 'turn_end', result: 'A.B.' }])
  assert.deepEqual(saved(), [{ role: 'you', text: 'one' }, { role: 'assistant', text: 'A.' }, { role: 'you', text: 'two' }, { role: 'assistant', text: 'B.' }])
  assert.equal(brain.busy, false)
})

test('a message claude answers as a turn of its own: the first turn_end says more, the brain stays busy, both are saved', async (t) => {
  const { brain, events, last, saved } = await midReply(t, midQueue)
  const first = until(brain, 'delta')
  brain.ask('one')
  await first
  brain.ask('two')
  const between = until(brain, 'turn_end')
  await between
  assert.equal(brain.busy, true, 'the answer to "two" is still coming')
  await last
  assert.deepEqual(events.map((e) => e.type + (e.more ? '+more' : '') + (e.text ? ` ${e.text}` : '')), ['ready', 'delta A.', 'delta C.', 'turn_end+more', 'ready', 'delta B.', 'turn_end'])
  assert.deepEqual(saved(), [
    { role: 'you', text: 'one' },
    { role: 'assistant', text: 'A.' },
    { role: 'you', text: 'two' },
    { role: 'assistant', text: 'C.' },
    { role: 'assistant', text: 'B.' },
  ])
  assert.equal(brain.busy, false)
})

test('mid-reply is not for the daily loop', async (t) => {
  const { brain } = await midReply(t, midFold)
  const first = until(brain, 'delta')
  brain.ask('one')
  await first
  assert.throws(() => brain.ask('/midday', { scheduled: true }), /busy/)
})

test("the daily turn cap holds unasked turns only: at the cap a queue item waits, his own line and the daily loop's run still go", async (t) => {
  const mod = await load(ok)
  const { budgetOf, setCap, spendTurn } = await import('./turn-budget.mjs')
  const chat = freshChat({ agent: 'sophia' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  t.after(() => fs.rmSync(process.env.TURN_BUDGET_FILE, { force: true }))
  setCap('sophia', 1)
  assert.equal(spendTurn('sophia'), true, 'the one turn the cap allows')
  assert.throws(() => brain.ask('Check the Aranya deploy', { scheduled: true }), /busy/, 'an unasked turn waits at the cap')
  assert.equal(brain.busy, false)
  const done = until(brain, 'turn_end')
  brain.ask('Sophia, are you there mid-day?')
  assert.equal(brain.busy, true, "his own turn runs past the cap, and is not counted")
  await done
  assert.equal(spendTurn('sophia'), false, 'still at the cap: his turn did not count')
  // The Daily chat is hers from 2026-12-04, and its 17 runs a weekday would leave her 3 (lib/loop.mjs).
  const ran = until(brain, 'turn_end')
  brain.ask('/midday', { scheduled: true, counted: false })
  assert.equal(brain.busy, true, "the daily loop's run goes past the cap")
  await ran
  assert.equal(budgetOf('sophia').used, 1, 'and is not counted')
})

test('a video, or a line a claude that never echoes cannot take mid-reply, waits for the reply to end and goes then, in order', async (t) => {
  // the echo fake prints no echo of what it takes in, and answers each message with its text
  const { brain, events, last, saved } = await midReply(t, echo)
  brain.ask('one')
  assert.equal(brain.ask('watch https://www.loom.com/share/abc'), true)
  assert.equal(brain.ask('and this'), true, 'after one that waits, so it cannot jump ahead of it')
  await last
  const ends = events.filter((e) => e.type === 'turn_end')
  assert.deepEqual(events.map((e) => e.type + (e.more ? '+more' : '')).filter((x) => x !== 'delta'), ['ready', 'turn_end+more', 'later_start', 'status', 'turn_end+more', 'later_start', 'turn_end'])
  assert.match(ends[1].result, /video https:\/\/www\.loom\.com\/share\/abc: frames .*report\.md/, 'watched first')
  assert.equal(ends[2].result, 'and this')
  assert.deepEqual(saved().map((x) => `${x.role} ${x.text.slice(0, 9)}`), ['you one', 'you watch htt', 'you and this', 'assistant one', 'assistant watch htt', 'assistant and this'])
  assert.equal(brain.busy, false)
})

test("a fix job's working notes are marked off from its summary, so the page can fold them", async (t) => {
  const bin = path.join(dir, 'fake-fix-steps')
  fs.writeFileSync(bin, `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const delta = (t) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
if (!process.argv.includes('acceptEdits')) { process.stdin.resume(); setInterval(() => {}, 1000) } else {
  process.stdin.setEncoding('utf8').once('data', () => {
    delta('Checking git state now.')
    delta('\\n\\n')
    delta('**PR #9 open.** The zoom is gone.')
    out({ type: 'result', subtype: 'success', result: '**PR #9 open.** The zoom is gone.', session_id: 'job' })
  })
  process.stdin.on('end', () => process.exit(0))
}
`, { mode: 0o755 })
  const mod = await load(bin)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const done = until(brain, 'turn_end')
  brain.runFix({ id: 'f2', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'drop the zoom' })
  const end = await done
  const turn = getChat(chat.id).turns.at(-1)
  assert.equal(turn.text.slice(turn.steps), '**PR #9 open.** The zoom is gone.')
  assert.equal(turn.text.slice(0, turn.steps).trim(), '**Mike:** Checking git state now.')
  assert.equal(end.steps, turn.steps)
})

test('a busy agent says what it does and why (doingOf): his line, a handoff, a room member, code changes, a queued item', async (t) => {
  const quiet = path.join(dir, 'fake-quiet') // never answers: each turn stays in flight
  fs.writeFileSync(quiet, '#!/bin/sh\nexec sleep 60\n', { mode: 0o755 })
  const mod = await load(quiet)
  const open = (agent) => {
    const { session } = mod.createBrain(freshChat({ agent }))
    t.after(() => mod.closeBrain(session))
    return mod.getBrain(session)
  }
  // without `since`, checked to be a time
  const seen = (agent) => {
    const d = mod.doingOf(agent)
    if (!d) return d
    const { since, ...rest } = d
    assert.match(since, /^\d{4}-\d\d-\d\dT/)
    return rest
  }
  const chat = (b) => ({ id: b.chat.id, title: b.chat.title })
  const sophia = open('sophia')
  sophia.ask('Plan my day. Then the standup.')
  assert.deepEqual(seen('sophia'), { what: 'Plan my day', why: 'you asked', chat: chat(sophia) })
  sophia.runHandoff('sophia', { agent: 'lucas', ask: 'Build the Aranya footer. Use the mockup.' })
  assert.deepEqual(seen('lucas'), { what: 'Build the Aranya footer', why: 'handoff from Sophia', chat: chat(sophia) })
  assert.equal(seen('sophia').what, 'Plan my day', "the chat's own agent keeps its turn's")
  const jack = open('jack')
  jack.ask('Review the landing mockup.')
  jack.runHandoff('', { agent: 'noah', args: ['-p', 'x'] }) // a room member he asked straight answers his line
  assert.deepEqual(seen('noah'), { what: 'Review the landing mockup', why: 'you asked', chat: chat(jack) })
  const leo = open('leo')
  leo.runFix({ id: 'f-doing', kind: 'fix', repo: 'hgm-doc', ask: 'Portal footer link colour. Make it blue.', by: 'Luke' })
  assert.deepEqual(seen('leo'), { what: 'Portal footer link colour', why: "Luke's code change you ran", chat: chat(leo) })
  const mike = open('mike')
  mike.runFix({ id: 'f-doing-auto', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'Drop the hero zoom on the VSL page.', auto: true })
  assert.equal(seen('mike').why, 'code change that started on its own', 'his own, so no name')
  const emma = open('emma')
  emma.ask('Check the Aranya space. Then draft a reply.', { scheduled: true, why: 'your Queue' })
  assert.deepEqual(seen('emma'), { what: 'Check the Aranya space', why: 'your Queue', chat: chat(emma) })
  assert.equal(mod.doingOf('olivia'), null, 'free')
  leo.close()
  assert.equal(mod.doingOf('leo'), null, 'a closed chat is at work no more')
  // a turn that ends takes it off
  const { brain } = make(t, await load(ok))
  const done = until(brain, 'turn_end')
  brain.ask('hi')
  assert.equal(brain.doing.what, 'hi')
  await done
  assert.equal(brain.doing, null)
})

test("a fix job that ends with a push-live block still folds its notes, and leaves a Push live card", async (t) => {
  const bin = path.join(dir, 'fake-fix-push')
  fs.writeFileSync(bin, `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const delta = (t) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } })
if (!process.argv.includes('acceptEdits')) { process.stdin.resume(); setInterval(() => {}, 1000) } else {
  process.stdin.setEncoding('utf8').once('data', () => {
    const last = '**PR #9 open.**\\n\\\`\\\`\\\`push-live\\nhttps://github.com/a/b/pull/9\\nDrop the zoom\\n\\\`\\\`\\\`'
    delta('Checking git.')
    delta('\\n\\n')
    delta(last)
    out({ type: 'result', subtype: 'success', result: last, session_id: 'job' })
  })
  process.stdin.on('end', () => process.exit(0))
}
`, { mode: 0o755 })
  const mod = await load(bin)
  const { getChat } = await import('./chats.mjs')
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const done = until(brain, 'turn_end')
  brain.runFix({ id: 'f3', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'drop the zoom' })
  await done
  const turn = getChat(chat.id).turns.at(-1)
  assert.equal(turn.text.slice(turn.steps), '**PR #9 open.**')
  assert.deepEqual({ ...turn.proposal, id: 'x' }, { id: 'x', kind: 'push', pr: 'https://github.com/a/b/pull/9', title: 'Drop the zoom' })
})

test('a pre-approved fix job: the server, not the job, pushes its Push live card live, on the Team channel as pre-approved; one with no card says why', async (t) => {
  // a fake gh for the PR reads and the merge (lib/push.mjs pushPreapproved, then pushLive)
  const gh = path.join(dir, 'fake-gh')
  fs.writeFileSync(gh, `#!/usr/bin/env node
const a = process.argv.slice(2)
if (a[1] === 'view') console.log(JSON.stringify(a.at(-1) === 'body,mergeable' ? { body: 'Drops the zoom.', mergeable: 'MERGEABLE' } : { title: 'Drop the zoom', state: 'OPEN', mergedAt: null, closedAt: null, isDraft: false }))
else if (a[1] === 'diff') console.log('diff --git a/src/hero.css b/src/hero.css\\n+  transform: none;')
`, { mode: 0o755 })
  process.env.GH_BIN = gh
  t.after(() => delete process.env.GH_BIN)
  const PR = 'https://github.com/hgmwebteam/stay-on-30a/pull/9'
  const bin = path.join(dir, 'fake-fix-pre')
  fs.writeFileSync(bin, `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
if (!process.argv.includes('acceptEdits')) { process.stdin.resume(); setInterval(() => {}, 1000) } else {
  process.stdin.setEncoding('utf8').once('data', () => {
    const last = '**Done**\\n**Hero zoom gone.**\\n\\\`\\\`\\\`push-live\\n${PR}\\nDrop the zoom\\n\\\`\\\`\\\`'
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: last } } })
    out({ type: 'result', subtype: 'success', result: last, session_id: 'job' })
  })
  process.stdin.on('end', () => process.exit(0))
}
`, { mode: 0o755 })
  const mod = await load(bin)
  const { getChat } = await import('./chats.mjs')
  const { channelLines } = await import('./channel.mjs')
  const chat = freshChat({ agent: 'lucas' })
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const done = until(brain, 'turn_end')
  const fix = { id: 'f-pre', kind: 'fix', repo: 'stay-on-30a', ask: 'Drop the hero zoom.', preapproved: new Date().toISOString() }
  brain.runFix(fix)
  const end = await done
  assert.match(chat.notes[0], /^AnhTuan tapped Run & push live, so the screen pushes its PR live once it ends, on the code change for stay-on-30a/)
  assert.equal(end.fix, fix, 'the page gets the code change card back, done')
  const card = () => getChat(chat.id).turns.at(-1).proposal
  assert.deepEqual([card().kind, card().pr, card().preapproved], ['push', PR, fix.preapproved], 'its Push live card says pre-approved')
  assert.ok(mod.pushingNow(card().id), 'the server pushes it as the job ends')
  for (let i = 0; i < 250 && mod.pushingNow(card().id); i++) await new Promise((r) => setTimeout(r, 20))
  assert.match(card().pushed?.said ?? '', /Netlify builds main/, 'merged as his tap on it would be')
  assert.equal(card().notPushed, undefined)
  const line = channelLines().find((l) => l.link === PR)
  assert.equal(line?.text, 'AnhTuan pushed live "Drop the zoom", pre-approved. Netlify builds main; it is live once that deploy finishes.')
  assert.equal(line?.agent, 'lucas')
  assert.match(getChat(chat.id).notes.at(-1), /^AnhTuan's pre-approved Push live merged https:\/\/github\.com\/hgmwebteam\/stay-on-30a\/pull\/9 at /)

  // a job that ends with no Push live card pushes nothing, and its code change card says why
  const bareMod = await load(fixJob)
  const job = new bareMod.Brain({ onIdle: () => {}, chat: freshChat() })
  t.after(() => job.close())
  const jobEnd = until(job, 'turn_end')
  const bare = { id: 'f-bare', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'drop the zoom', preapproved: new Date().toISOString() }
  job.runFix(bare)
  assert.equal((await jobEnd).fix.notPushed, 'The job ended without a PR to push live, so nothing went live.')
  assert.equal(getChat(job.chat.id).turns.at(-1).proposal, undefined, 'no Push live card')
  assert.equal(bareMod.pushingNow('f-bare'), false)
})

test('a fix job for a repo in settings.json autoPushLive is pre-approved as it starts: his Run and a simple card on its own end pushed live, a conflict waits for his tap', async (t) => {
  const PR = 'https://github.com/hgmwebteam/HiddenGem-Media/pull/'
  // a fake gh: pull 22 has a merge conflict (lib/push.mjs pushPreapproved), the rest merge
  const gh = path.join(dir, 'fake-gh-own')
  fs.writeFileSync(gh, `#!/usr/bin/env node
const a = process.argv.slice(2)
if (a[1] === 'view') console.log(JSON.stringify(a.at(-1) === 'body,mergeable' ? { body: 'The change.', mergeable: a[2].endsWith('/22') ? 'CONFLICTING' : 'MERGEABLE' } : { title: 'The change', state: 'OPEN', mergedAt: null, closedAt: null, isDraft: false }))
`, { mode: 0o755 })
  process.env.GH_BIN = gh
  t.after(() => delete process.env.GH_BIN)
  // a fake claude: as a chat it answers with a simple HiddenGem-Media card; as the /fix job it ends with a Push live
  // block, pull 22 for the menu label and pull 21 for anything else
  const bin = path.join(dir, 'fake-own-push')
  fs.writeFileSync(bin, `#!/usr/bin/env node
const out = (o) => console.log(JSON.stringify(o))
const job = process.argv.includes('acceptEdits')
let buf = '', started = false
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    const said = JSON.parse(line).message.content[0].text
    if (!started && !job) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
    started = true
    const pr = /menu label/i.test(said) ? 22 : 21
    const text = job ? '**Done**\\n\\\`\\\`\\\`push-live\\n${PR}' + pr + '\\nThe change\\n\\\`\\\`\\\`' : 'One line.\\n\\\`\\\`\\\`fix-run\\nHiddenGem-Media simple\\nThe menu label reads Work.\\n\\\`\\\`\\\`'
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: text, session_id: job ? 'job-session' : 'fake-session' })
  }
})
process.stdin.on('end', () => process.exit(0))
`, { mode: 0o755 })
  const mod = await load(bin)
  const { getChat } = await import('./chats.mjs')
  const { channelLines } = await import('./channel.mjs')
  const card = (chat) => getChat(chat.id).turns.at(-1).proposal
  const settled = async (id) => {
    for (let i = 0; i < 250 && mod.pushingNow(id); i++) await new Promise((r) => setTimeout(r, 20))
  }

  // his Run (a Run on My to-do takes the same runFix): pre-approved as it starts, then pushed live by the server
  const chat = freshChat()
  const brain = new mod.Brain({ onIdle: () => {}, chat })
  t.after(() => brain.close())
  const started = until(brain, 'job_start')
  const done = until(brain, 'turn_end')
  const fix = { id: 'f-own', kind: 'fix', repo: 'HiddenGem-Media', ask: 'The footer year reads 2026.' }
  brain.runFix(fix)
  assert.match(fix.preapproved ?? '', /^\d{4}-/, 'marked as Run & push live marks it')
  assert.equal((await started).fix, fix, 'the page shows its card pre-approved from the start')
  await done
  assert.match(chat.notes[0], /^AnhTuan tapped Run on the code change for HiddenGem-Media at \d{1,2}:\d\d [AP]M: Mike is making it\. HiddenGem-Media code changes go live on their own, so the screen pushes its PR live once it ends\.$/)
  assert.deepEqual([card(chat).pr, card(chat).preapproved], [`${PR}21`, fix.preapproved], 'its Push live card says pre-approved')
  await settled(card(chat).id)
  assert.match(card(chat).pushed?.said ?? '', /Netlify builds main/, 'merged as his tap on it would be')
  assert.equal(channelLines().find((l) => l.link === `${PR}21`)?.text, 'AnhTuan pushed live "The change", pre-approved. Netlify builds main; it is live once that deploy finishes.')

  // a simple card that started on its own is pre-approved too; a PR with a merge conflict stays a card for his tap
  const autoChat = freshChat()
  const auto = new mod.Brain({ onIdle: () => {}, chat: autoChat })
  t.after(() => auto.close())
  const jobEnd = new Promise((resolve) => auto.emitter.on('event', (ev) => ev.type === 'turn_end' && ev.job && resolve(ev)))
  auto.ask('the menu label should read Work')
  const ended = await jobEnd
  assert.equal(ended.fix.auto, true)
  assert.match(ended.fix.preapproved ?? '', /^\d{4}-/)
  assert.match(autoChat.notes[0], /^The simple code change for HiddenGem-Media started on its own at \d{1,2}:\d\d [AP]M, with no tap from AnhTuan: Mike is making it\. HiddenGem-Media code changes go live on their own/)
  await settled(card(autoChat).id)
  assert.equal(card(autoChat).pr, `${PR}22`)
  assert.equal(card(autoChat).notPushed, 'It has a merge conflict.')
  assert.equal(card(autoChat).pushed, undefined)

  // a repo not on the list: its Push live card waits for his tap
  const otherChat = freshChat()
  const other = new mod.Brain({ onIdle: () => {}, chat: otherChat })
  t.after(() => other.close())
  const otherEnd = until(other, 'turn_end')
  const vsl = { id: 'f-vsl', kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'The hero reads Lux.' }
  other.runFix(vsl)
  await otherEnd
  assert.equal(vsl.preapproved, undefined)
  assert.match(otherChat.notes[0], /^AnhTuan tapped Run on the code change for VSL-LANDINGPAGE at .*: Mike is making it\.$/)
  assert.equal(card(otherChat).preapproved, undefined)
  assert.equal(mod.pushingNow(card(otherChat).id), false)
})
