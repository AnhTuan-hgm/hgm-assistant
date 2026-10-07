# hgm-screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local Next.js page that listens to AnhTuan, sends the words to a long-lived `claude -p` process running inside the hub, streams the answer back as text and ElevenLabs speech, and shows the transcript.

**Architecture:** Three small server pieces (a brain registry wrapping spawned `claude` processes, an SSE route that relays brain events, a TTS route that proxies ElevenLabs with the key from Keychain) and one client page (state machine, Chrome speech recognition, sentence-level audio queue). Pure helpers (`parse`, `sentences`) are plain ES modules with Node test-runner tests; everything else is verified by a smoke script and curl.

**Tech Stack:** Next.js 16 (App Router, Node runtime, Turbopack dev), TypeScript, Tailwind v4, Node 22 built-in test runner, `claude` CLI 2.1.x already installed at `~/.local/bin/claude`, ElevenLabs REST API, Chrome `webkitSpeechRecognition`.

**Spec:** `docs/superpowers/specs/2026-10-06-hgm-screen-design.md`

## Global Constraints

- App lives in `screen/` inside the hgm-assistant repo; dev server on port **3100**.
- The brain is `claude -p --input-format stream-json --output-format stream-json --verbose --include-partial-messages`, working directory = hub root (`screen/..`), env `VOICE=off`, with `CLAUDECODE` and `CLAUDE_CODE_ENTRYPOINT` removed from the environment.
- Allowed tools, exactly: `mcp__claude_ai_Google_Calendar,mcp__claude_ai_Gmail__search_threads,mcp__claude_ai_Gmail__get_thread,mcp__claude_ai_Asana__get_my_tasks,mcp__claude_ai_Asana__get_task,mcp__claude_ai_Asana__get_task_stories,mcp__claude_ai_Asana__search_tasks,mcp__claude_ai_Wispr_Flow,Read,Grep,Glob,Skill,ToolSearch`. No write tools.
- ElevenLabs key comes from macOS Keychain (`security find-generic-password -s elevenlabs-api-key -w`), read on the server only. It is never written to a file or sent to the browser.
- Defaults: voice `EXAVITQu4vr4xnSDxMaL` (Sarah), model `eleven_flash_v2_5`, output `mp3_44100_128`. Env `ELEVEN_VOICE_ID` and `ELEVEN_MODEL` override.
- Copy is sentence case. Dark, calm screen. Brand blue `#0066DE` is an accent only.
- No new runtime dependencies beyond what `create-next-app` installs.
- Commits: normal prose, end with `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Commit as `-c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media"`.
- Hub paths contain spaces; always quote.

---

### Task 1: Scaffold the app

**Files:**
- Create: `screen/` via create-next-app (package.json, app/, tsconfig.json, .gitignore, etc.)
- Modify: `screen/package.json` (scripts)

**Interfaces:**
- Produces: `npm run dev` serving http://localhost:3100; `npm test` running `node --test lib/`; `npm run smoke` running `node scripts/brain-smoke.mjs`.

- [ ] **Step 1: Scaffold**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
npx --yes create-next-app@latest screen --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --disable-git --yes
```

Expected: `screen/` exists with `app/page.tsx`, `package.json`, `tsconfig.json` (with `"allowJs": true`, which the JS modules below rely on), `.gitignore`.

- [ ] **Step 2: Set scripts**

Edit `screen/package.json` so the `scripts` block reads:

```json
"scripts": {
  "dev": "next dev -p 3100",
  "build": "next build",
  "start": "next start -p 3100",
  "lint": "eslint .",
  "test": "node --test lib/",
  "smoke": "node scripts/brain-smoke.mjs"
}
```

- [ ] **Step 3: Verify the dev server answers**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen"
(npm run dev > /tmp/hgm-screen-dev.log 2>&1 &) ; sleep 8
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3100/
pkill -f "next dev -p 3100"
```

Expected: `200`.

- [ ] **Step 4: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "Scaffold the talking screen app in screen/

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Stream-json line parser

**Files:**
- Create: `screen/lib/parse.mjs`
- Test: `screen/lib/parse.test.mjs`

**Interfaces:**
- Produces: `parseLine(line: string) → { type: 'ready', sessionId } | { type: 'delta', text } | { type: 'turn_end', result } | { type: 'error', message } | null`.

- [ ] **Step 1: Write the failing test**

`screen/lib/parse.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLine } from './parse.mjs'

test('init line becomes ready with the session id', () => {
  const line = JSON.stringify({ type: 'system', subtype: 'init', session_id: 'c08348d9' })
  assert.deepEqual(parseLine(line), { type: 'ready', sessionId: 'c08348d9' })
})

test('text delta becomes delta', () => {
  const line = JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'stream ' } } })
  assert.deepEqual(parseLine(line), { type: 'delta', text: 'stream ' })
})

test('successful result becomes turn_end', () => {
  const line = JSON.stringify({ type: 'result', subtype: 'success', result: 'stream check ok', session_id: 'c08348d9' })
  assert.deepEqual(parseLine(line), { type: 'turn_end', result: 'stream check ok' })
})

test('error result becomes error', () => {
  const line = JSON.stringify({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'boom' })
  assert.deepEqual(parseLine(line), { type: 'error', message: 'boom' })
})

test('noise and junk return null', () => {
  assert.equal(parseLine(JSON.stringify({ type: 'system', subtype: 'hook_started' })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'message_start' } })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'assistant', message: {} })), null)
  assert.equal(parseLine('not json'), null)
  assert.equal(parseLine(''), null)
})
```

- [ ] **Step 2: Run it to see it fail**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npm test
```

Expected: FAIL, cannot find module `./parse.mjs`.

- [ ] **Step 3: Implement**

`screen/lib/parse.mjs`:

```js
/**
 * Map one stream-json line from `claude -p` to a screen event, or null for noise.
 * Shapes verified on 2026-10-06 against claude 2.1.292.
 */
export function parseLine(line) {
  const s = line.trim()
  if (!s) return null
  let o
  try {
    o = JSON.parse(s)
  } catch {
    return null
  }
  if (o.type === 'system' && o.subtype === 'init') return { type: 'ready', sessionId: o.session_id ?? '' }
  if (o.type === 'stream_event') {
    const ev = o.event ?? {}
    if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) {
      return { type: 'delta', text: ev.delta.text }
    }
    return null
  }
  if (o.type === 'result') {
    if (o.is_error) return { type: 'error', message: String(o.result ?? o.error ?? 'unknown error') }
    return { type: 'turn_end', result: typeof o.result === 'string' ? o.result : '' }
  }
  return null
}
```

- [ ] **Step 4: Run tests**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npm test
```

Expected: 5 passing.

- [ ] **Step 5: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/lib/parse.mjs screen/lib/parse.test.mjs
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: parse stream-json lines into screen events

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Brain process and registry

**Files:**
- Create: `screen/lib/brain.mjs`
- Create: `screen/scripts/brain-smoke.mjs`

**Interfaces:**
- Consumes: `parseLine` from Task 2.
- Produces: `class Brain { emitter: EventEmitter; sessionId: string; busy: boolean; ask(text: string): void; attach(): void; detach(): void; close(): void }` emitting `'event'` with the Task 2 event objects; `createBrain(): string`, `getBrain(id): Brain | null`, `closeBrain(id): void`; constants `HUB_ROOT`, `ALLOWED_TOOLS`.
- Idle rule: when `detach()` brings subscribers to zero, the brain closes itself after 60 seconds unless `attach()` is called again.

- [ ] **Step 1: Write the smoke script (the failing check)**

`screen/scripts/brain-smoke.mjs`:

```js
// Spawns the brain exactly as the app does and checks one known reply. Run from screen/: npm run smoke
import { Brain } from '../lib/brain.mjs'

const brain = new Brain({ onIdle: () => {} })
const timer = setTimeout(() => {
  console.error('FAIL timeout after 90s')
  brain.close()
  process.exit(1)
}, 90_000)
let deltas = ''
brain.emitter.on('event', (ev) => {
  if (ev.type === 'delta') deltas += ev.text
  if (ev.type === 'turn_end') {
    clearTimeout(timer)
    brain.close()
    const ok = ev.result.includes('stream check ok') && deltas.includes('stream check ok') && brain.sessionId.length > 0
    console.log(ok ? 'PASS' : 'FAIL', JSON.stringify({ deltas, result: ev.result, session: brain.sessionId }))
    process.exit(ok ? 0 : 1)
  }
  if (ev.type === 'error') {
    console.error('FAIL', ev.message)
    brain.close()
    process.exit(1)
  }
})
brain.ask('Reply with exactly: stream check ok')
```

- [ ] **Step 2: Run it to see it fail**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npm run smoke
```

Expected: FAIL, cannot find module `../lib/brain.mjs`.

- [ ] **Step 3: Implement the brain**

`screen/lib/brain.mjs`:

```js
import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import path from 'node:path'
import { parseLine } from './parse.mjs'

/** Hub root: the folder that holds CLAUDE.md and .claude/skills. Next runs with cwd = screen/. */
export const HUB_ROOT = process.env.HUB_ROOT ?? path.resolve(process.cwd(), '..')
export const CLAUDE_BIN = process.env.CLAUDE_BIN ?? 'claude'
export const ALLOWED_TOOLS = [
  'mcp__claude_ai_Google_Calendar',
  'mcp__claude_ai_Gmail__search_threads',
  'mcp__claude_ai_Gmail__get_thread',
  'mcp__claude_ai_Asana__get_my_tasks',
  'mcp__claude_ai_Asana__get_task',
  'mcp__claude_ai_Asana__get_task_stories',
  'mcp__claude_ai_Asana__search_tasks',
  'mcp__claude_ai_Wispr_Flow',
  'Read',
  'Grep',
  'Glob',
  'Skill',
  'ToolSearch',
].join(',')
const IDLE_MS = 60_000

export class Brain {
  /** @param {{ onIdle: () => void }} opts */
  constructor(opts) {
    this.onIdle = opts.onIdle
    this.emitter = new EventEmitter()
    this.sessionId = ''
    this.busy = false
    this.proc = null
    this.buffer = ''
    this.subscribers = 0
    this.idleTimer = null
    this.start()
  }

  start() {
    const env = { ...process.env, VOICE: 'off' }
    delete env.CLAUDECODE
    delete env.CLAUDE_CODE_ENTRYPOINT
    this.proc = spawn(
      CLAUDE_BIN,
      ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--allowedTools', ALLOWED_TOOLS],
      { cwd: HUB_ROOT, env, stdio: ['pipe', 'pipe', 'pipe'] },
    )
    this.proc.stdout.setEncoding('utf8')
    this.proc.stdout.on('data', (chunk) => {
      this.buffer += chunk
      const lines = this.buffer.split('\n')
      this.buffer = lines.pop() ?? ''
      for (const line of lines) this.handle(parseLine(line))
    })
    this.proc.stderr.setEncoding('utf8')
    this.proc.stderr.on('data', (d) => console.error('[brain]', String(d).trim()))
    this.proc.on('exit', (code) => {
      this.proc = null
      this.busy = false
      this.emitter.emit('event', { type: 'error', message: `brain exited (${code})` })
    })
  }

  handle(ev) {
    if (!ev) return
    if (ev.type === 'ready') this.sessionId = ev.sessionId
    if (ev.type === 'turn_end' || ev.type === 'error') this.busy = false
    this.emitter.emit('event', ev)
  }

  /** Send one user turn. Throws 'busy' while a turn is still running. */
  ask(text) {
    if (!this.proc) this.start()
    if (this.busy) throw new Error('busy')
    this.busy = true
    const msg = { type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }
    this.proc.stdin.write(JSON.stringify(msg) + '\n')
  }

  attach() {
    this.subscribers += 1
    if (this.idleTimer) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
  }

  detach() {
    this.subscribers = Math.max(0, this.subscribers - 1)
    if (this.subscribers === 0 && !this.idleTimer) {
      this.idleTimer = setTimeout(() => this.onIdle(), IDLE_MS)
    }
  }

  close() {
    if (this.idleTimer) clearTimeout(this.idleTimer)
    if (this.proc) {
      this.proc.stdin.end()
      this.proc.kill()
      this.proc = null
    }
  }
}

// One registry per Node process; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmBrains ??= new Map()

export function createBrain() {
  const id = crypto.randomUUID()
  g.__hgmBrains.set(id, new Brain({ onIdle: () => closeBrain(id) }))
  return id
}

export function getBrain(id) {
  return g.__hgmBrains.get(id) ?? null
}

export function closeBrain(id) {
  const brain = g.__hgmBrains.get(id)
  if (brain) {
    brain.close()
    g.__hgmBrains.delete(id)
  }
}
```

- [ ] **Step 4: Run the smoke script**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npm run smoke
```

Expected: a line starting with `PASS` within about 20 seconds, with a non-empty session id. If it fails with `spawn claude ENOENT`, run `CLAUDE_BIN="$HOME/.local/bin/claude" npm run smoke` and, if that passes, add `CLAUDE_BIN` to `screen/.env.local` (gitignored by create-next-app).

- [ ] **Step 5: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/lib/brain.mjs screen/scripts/brain-smoke.mjs
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: brain process wrapper with registry, idle close and smoke script

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Session, say and events routes

**Files:**
- Create: `screen/app/api/session/route.ts`
- Create: `screen/app/api/say/route.ts`
- Create: `screen/app/api/events/route.ts`

**Interfaces:**
- Consumes: `createBrain`, `getBrain`, `closeBrain`, `Brain#ask/attach/detach/emitter/sessionId` from Task 3.
- Produces: `POST /api/session → { session }`; `DELETE /api/session { session } → { ok }`; `POST /api/say { session, text } → { ok } | 400 | 404 | 409 busy`; `GET /api/events?session=ID` → SSE where each `data:` line is one JSON event: `{ type: 'hello', sessionId }`, `{ type: 'delta', text }`, `{ type: 'turn_end', result }`, `{ type: 'error', message }`; a `: ping` comment every 15 seconds.

- [ ] **Step 1: Session route**

`screen/app/api/session/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { createBrain, closeBrain } from '@/lib/brain.mjs'

export const runtime = 'nodejs'

export async function POST() {
  return NextResponse.json({ session: createBrain() })
}

export async function DELETE(req: Request) {
  const { session } = (await req.json()) as { session?: string }
  if (session) closeBrain(session)
  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 2: Say route**

`screen/app/api/say/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { getBrain } from '@/lib/brain.mjs'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const { session, text } = (await req.json()) as { session?: string; text?: string }
  const brain = session ? getBrain(session) : null
  if (!brain) return NextResponse.json({ error: 'no such session' }, { status: 404 })
  if (typeof text !== 'string' || !text.trim()) return NextResponse.json({ error: 'empty text' }, { status: 400 })
  try {
    brain.ask(text.trim())
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 3: Events route (SSE)**

`screen/app/api/events/route.ts`:

```ts
import { getBrain } from '@/lib/brain.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get('session') ?? ''
  const brain = getBrain(session)
  if (!brain) return new Response('no such session', { status: 404 })
  const enc = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      const send = (ev: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`))
      const onEvent = (ev: unknown) => send(ev)
      brain.attach()
      brain.emitter.on('event', onEvent)
      const beat = setInterval(() => controller.enqueue(enc.encode(': ping\n\n')), 15_000)
      send({ type: 'hello', sessionId: brain.sessionId })
      req.signal.addEventListener('abort', () => {
        clearInterval(beat)
        brain.emitter.off('event', onEvent)
        brain.detach()
        try {
          controller.close()
        } catch {
          /* already closed */
        }
      })
    },
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' },
  })
}
```

- [ ] **Step 4: Verify with curl**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen"
(npm run dev > /tmp/hgm-screen-dev.log 2>&1 &) ; sleep 8
S=$(curl -s -X POST localhost:3100/api/session | python3 -c 'import sys,json;print(json.load(sys.stdin)["session"])')
echo "session $S"
(curl -sN "localhost:3100/api/events?session=$S" > /tmp/hgm-events.txt &) ; sleep 1
curl -s -X POST localhost:3100/api/say -H 'content-type: application/json' -d "{\"session\":\"$S\",\"text\":\"Reply with exactly: stream check ok\"}"
sleep 25; cat /tmp/hgm-events.txt
curl -s -X POST localhost:3100/api/say -H 'content-type: application/json' -d "{\"session\":\"nope\",\"text\":\"x\"}" -o /dev/null -w ' status %{http_code}\n'
pkill -f "curl -sN"; pkill -f "next dev -p 3100"
```

Expected: the events file holds a `hello` line, one or more `delta` lines whose text joins to `stream check ok`, and a `turn_end` line; the bad session call prints `status 404`.

- [ ] **Step 5: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/app/api
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: session, say and SSE event routes over the brain registry

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: ElevenLabs text-to-speech route

**Files:**
- Create: `screen/lib/tts.ts`
- Create: `screen/app/api/tts/route.ts`

**Interfaces:**
- Produces: `elevenKey(): string | null` (cached Keychain read), `streamSpeech(text: string): Promise<Response>` returning `audio/mpeg` or 503 (no key) or 502 (upstream failure); `POST /api/tts { text }` → same, 400 when text is empty or longer than 1000 characters.

- [ ] **Step 1: Implement tts.ts**

`screen/lib/tts.ts`:

```ts
import { execFileSync } from 'node:child_process'

let cachedKey: string | null | undefined

/** ElevenLabs key from macOS Keychain, read once per server process. Null when absent. */
export function elevenKey(): string | null {
  if (cachedKey !== undefined) return cachedKey
  try {
    cachedKey = execFileSync('security', ['find-generic-password', '-s', 'elevenlabs-api-key', '-w'], { encoding: 'utf8' }).trim() || null
  } catch {
    cachedKey = null
  }
  return cachedKey
}

export const VOICE_ID = process.env.ELEVEN_VOICE_ID ?? 'EXAVITQu4vr4xnSDxMaL'
export const MODEL_ID = process.env.ELEVEN_MODEL ?? 'eleven_flash_v2_5'

/** Stream one sentence from ElevenLabs. The caller decides what to do on a non-200. */
export async function streamSpeech(text: string): Promise<Response> {
  const key = elevenKey()
  if (!key) return new Response('no key', { status: 503 })
  const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/stream?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: MODEL_ID }),
  })
  if (!upstream.ok || !upstream.body) {
    console.error('[tts]', upstream.status, (await upstream.text()).slice(0, 200))
    return new Response('tts failed', { status: 502 })
  }
  return new Response(upstream.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } })
}
```

- [ ] **Step 2: Implement the route**

`screen/app/api/tts/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { streamSpeech } from '@/lib/tts'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const { text } = (await req.json()) as { text?: string }
  if (typeof text !== 'string' || !text.trim() || text.length > 1000) {
    return NextResponse.json({ error: 'text must be 1 to 1000 characters' }, { status: 400 })
  }
  return streamSpeech(text.trim())
}
```

- [ ] **Step 3: Verify with curl and afplay**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen"
(npm run dev > /tmp/hgm-screen-dev.log 2>&1 &) ; sleep 8
curl -s -X POST localhost:3100/api/tts -H 'content-type: application/json' -d '{"text":"The screen can talk now."}' -o /tmp/hgm-tts.mp3 -w 'status %{http_code}\n'
file /tmp/hgm-tts.mp3
afplay /tmp/hgm-tts.mp3
curl -s -X POST localhost:3100/api/tts -H 'content-type: application/json' -d '{"text":""}' -o /dev/null -w 'empty status %{http_code}\n'
pkill -f "next dev -p 3100"
```

Expected: `status 200`, `file` reports MPEG audio, you hear Sarah say the sentence, `empty status 400`.

- [ ] **Step 4: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/lib/tts.ts screen/app/api/tts
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: ElevenLabs speech route with the key read from Keychain

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Sentence splitter

**Files:**
- Create: `screen/lib/sentences.mjs`
- Test: `screen/lib/sentences.test.mjs`

**Interfaces:**
- Produces: `takeSentences(buffer: string) → { sentences: string[], rest: string }`. A sentence ends at `.`, `!` or `?` followed by whitespace. Text after the last terminator stays in `rest`.

- [ ] **Step 1: Write the failing test**

`screen/lib/sentences.test.mjs`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { takeSentences } from './sentences.mjs'

test('pulls finished sentences and keeps the tail', () => {
  assert.deepEqual(takeSentences('Your day is clear. One task is due today. Also'), {
    sentences: ['Your day is clear.', 'One task is due today.'],
    rest: 'Also',
  })
})

test('question and exclamation marks end sentences, newlines count as whitespace', () => {
  assert.deepEqual(takeSentences('Ready?\nYes! Then'), { sentences: ['Ready?', 'Yes!'], rest: 'Then' })
})

test('a decimal number does not split', () => {
  assert.deepEqual(takeSentences('It costs 3.5 million dollars'), { sentences: [], rest: 'It costs 3.5 million dollars' })
})

test('a terminator with nothing after it is not finished yet', () => {
  assert.deepEqual(takeSentences('Almost done.'), { sentences: [], rest: 'Almost done.' })
})

test('empty input', () => {
  assert.deepEqual(takeSentences(''), { sentences: [], rest: '' })
})
```

- [ ] **Step 2: Run it to see it fail**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npm test
```

Expected: the sentence tests FAIL with cannot find module `./sentences.mjs`; the parse tests still pass.

- [ ] **Step 3: Implement**

`screen/lib/sentences.mjs`:

```js
/**
 * Pull complete sentences off the front of a text buffer so each can be spoken
 * as soon as it is finished. Returns { sentences, rest }.
 * ponytail: splits on . ! ? plus whitespace; abbreviations like "e.g. " will split early, acceptable for speech.
 */
export function takeSentences(buffer) {
  const sentences = []
  let rest = buffer
  const re = /^([\s\S]*?[.!?])\s+/
  let m
  while ((m = re.exec(rest))) {
    const s = m[1].trim()
    if (s) sentences.push(s)
    rest = rest.slice(m[0].length)
  }
  return { sentences, rest }
}
```

- [ ] **Step 4: Run tests**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npm test
```

Expected: 10 passing.

- [ ] **Step 5: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/lib/sentences.mjs screen/lib/sentences.test.mjs
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: sentence splitter for streaming speech

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Speaker (client audio queue with fallback)

**Files:**
- Create: `screen/lib/speaker.ts`

**Interfaces:**
- Consumes: `takeSentences` from Task 6; `POST /api/tts` from Task 5.
- Produces: `class Speaker { constructor(opts: { onStart: () => void; onEnd: () => void }); push(text: string): void; flush(): void; stop(): void }`. `push` accumulates streamed text and speaks each finished sentence in order; `flush` speaks whatever is left (call at turn end); `stop` cancels fetches and playback and empties the queue. `onStart` fires when audio begins after silence, `onEnd` when the queue drains.

- [ ] **Step 1: Implement**

`screen/lib/speaker.ts`:

```ts
'use client'
import { takeSentences } from './sentences.mjs'

type Opts = { onStart: () => void; onEnd: () => void }

/** Speaks streamed text sentence by sentence: ElevenLabs via /api/tts, browser voice as fallback. */
export class Speaker {
  private buffer = ''
  private queue: Promise<void> = Promise.resolve()
  private pending = 0
  private playing = false
  private controller = new AbortController()
  private current: HTMLAudioElement | null = null

  constructor(private opts: Opts) {}

  push(text: string) {
    this.buffer += text
    const { sentences, rest } = takeSentences(this.buffer)
    this.buffer = rest
    for (const s of sentences) this.enqueue(s)
  }

  flush() {
    const tail = this.buffer.trim()
    this.buffer = ''
    if (tail) this.enqueue(tail)
  }

  stop() {
    this.controller.abort()
    this.controller = new AbortController()
    this.buffer = ''
    this.pending = 0
    this.queue = Promise.resolve()
    if (this.current) {
      this.current.pause()
      this.current.src = ''
      this.current = null
    }
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
    if (this.playing) {
      this.playing = false
      this.opts.onEnd()
    }
  }

  private enqueue(sentence: string) {
    const signal = this.controller.signal
    this.pending += 1
    // Fetch starts now (prefetch); playback waits for its turn in the chain.
    const audio = fetch('/api/tts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: sentence }),
      signal,
    })
      .then(async (r) => (r.ok ? URL.createObjectURL(await r.blob()) : null))
      .catch(() => null)
    this.queue = this.queue.then(async () => {
      if (signal.aborted) return
      const url = await audio
      if (signal.aborted) return
      if (!this.playing) {
        this.playing = true
        this.opts.onStart()
      }
      if (url) await this.playUrl(url, signal)
      else await this.speakFallback(sentence, signal)
      this.pending -= 1
      if (this.pending <= 0 && this.playing) {
        this.playing = false
        this.pending = 0
        this.opts.onEnd()
      }
    })
  }

  private playUrl(url: string, signal: AbortSignal) {
    return new Promise<void>((resolve) => {
      const el = new Audio(url)
      this.current = el
      const done = () => {
        URL.revokeObjectURL(url)
        if (this.current === el) this.current = null
        resolve()
      }
      el.onended = done
      el.onerror = done
      signal.addEventListener('abort', done, { once: true })
      el.play().catch(done)
    })
  }

  private speakFallback(text: string, signal: AbortSignal) {
    return new Promise<void>((resolve) => {
      if (typeof speechSynthesis === 'undefined') return resolve()
      const u = new SpeechSynthesisUtterance(text)
      u.onend = () => resolve()
      u.onerror = () => resolve()
      signal.addEventListener('abort', () => resolve(), { once: true })
      speechSynthesis.speak(u)
    })
  }
}
```

- [ ] **Step 2: Type-check**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npx tsc --noEmit
```

Expected: no errors. (If `./sentences.mjs` is reported as untyped, add `screen/lib/sentences.d.mts` containing `export function takeSentences(buffer: string): { sentences: string[]; rest: string }` and re-run.)

- [ ] **Step 3: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/lib/speaker.ts screen/lib/sentences.d.mts 2>/dev/null; git add screen/lib/speaker.ts
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: sentence-level audio queue with browser-voice fallback

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: The page (state, transcript, text input, SSE, speech out)

**Files:**
- Create: `screen/lib/recognizer.ts`
- Modify: `screen/app/page.tsx` (replace the scaffold page entirely)
- Modify: `screen/app/globals.css` (append the orb animation)
- Modify: `screen/app/layout.tsx` (title and description only)

**Interfaces:**
- Consumes: routes from Tasks 4 and 5, `Speaker` from Task 7.
- Produces: `class Recognizer { static supported(): boolean; constructor(opts: { onInterim: (t: string) => void; onFinal: (t: string) => void; onError: (m: string) => void }); start(): void; stop(): void }` and the working page at `/`.

- [ ] **Step 1: Recognizer wrapper**

`screen/lib/recognizer.ts`:

```ts
'use client'

type Opts = { onInterim: (text: string) => void; onFinal: (text: string) => void; onError: (message: string) => void }

type SR = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

function ctor(): (new () => SR) | null {
  const w = window as unknown as { webkitSpeechRecognition?: new () => SR; SpeechRecognition?: new () => SR }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Push-to-talk wrapper over Chrome speech recognition. start() listens, stop() finalises and calls onFinal once. */
export class Recognizer {
  private rec: SR | null = null
  private finalText = ''
  private interim = ''
  private active = false

  static supported() {
    return typeof window !== 'undefined' && ctor() !== null
  }

  constructor(private opts: Opts) {}

  start() {
    const C = ctor()
    if (!C || this.active) return
    const rec = new C()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    this.finalText = ''
    this.interim = ''
    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) this.finalText += r[0].transcript + ' '
        else interim += r[0].transcript
      }
      this.interim = interim
      this.opts.onInterim((this.finalText + interim).trim())
    }
    rec.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') this.opts.onError(e.error)
    }
    rec.onend = () => {
      this.active = false
      const text = (this.finalText + this.interim).trim()
      this.rec = null
      this.opts.onFinal(text)
    }
    this.rec = rec
    this.active = true
    rec.start()
  }

  stop() {
    this.rec?.stop()
  }
}
```

- [ ] **Step 2: Orb animation**

Append to `screen/app/globals.css`:

```css
@keyframes hgm-pulse {
  0%, 100% { transform: scale(1); opacity: 0.9; }
  50% { transform: scale(1.08); opacity: 1; }
}
.hgm-orb[data-state='listening'],
.hgm-orb[data-state='speaking'] {
  animation: hgm-pulse 1.4s ease-in-out infinite;
}
.hgm-orb[data-state='thinking'] {
  animation: hgm-pulse 0.7s ease-in-out infinite;
}
```

- [ ] **Step 3: Layout metadata**

In `screen/app/layout.tsx`, set the exported metadata to:

```ts
export const metadata: Metadata = {
  title: 'HGM screen',
  description: 'Talk to the HiddenGem assistant',
}
```

Leave the rest of the scaffolded layout as generated.

- [ ] **Step 4: The page**

Replace `screen/app/page.tsx` with:

```tsx
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Speaker } from '@/lib/speaker'
import { Recognizer } from '@/lib/recognizer'

type Status = 'idle' | 'listening' | 'thinking' | 'speaking'
type Turn = { role: 'you' | 'assistant'; text: string }

const LABEL: Record<Status, string> = {
  idle: 'Hold space and talk',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
}

export default function Page() {
  const [status, setStatus] = useState<Status>('idle')
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const [interim, setInterim] = useState('')
  const [banner, setBanner] = useState('')
  const [session, setSession] = useState('')
  const [voiceOk, setVoiceOk] = useState(true)
  const speaker = useRef<Speaker | null>(null)
  const recognizer = useRef<Recognizer | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Session and event stream.
  useEffect(() => {
    let es: EventSource | null = null
    let cancelled = false
    speaker.current = new Speaker({ onStart: () => setStatus('speaking'), onEnd: () => setStatus('idle') })
    fetch('/api/session', { method: 'POST' })
      .then((r) => r.json())
      .then(({ session: id }: { session: string }) => {
        if (cancelled) return
        setSession(id)
        es = new EventSource(`/api/events?session=${id}`)
        es.onmessage = (m) => {
          const ev = JSON.parse(m.data) as { type: string; text?: string; result?: string; message?: string }
          if (ev.type === 'delta' && ev.text) {
            setTurns((t) => {
              const last = t[t.length - 1]
              if (last?.role === 'assistant') return [...t.slice(0, -1), { role: 'assistant', text: last.text + ev.text }]
              return [...t, { role: 'assistant', text: ev.text! }]
            })
            speaker.current?.push(ev.text)
          } else if (ev.type === 'turn_end') {
            speaker.current?.flush()
          } else if (ev.type === 'error') {
            setBanner(ev.message ?? 'Something went wrong')
            setStatus('idle')
          }
        }
        es.onerror = () => setBanner('Lost the event stream. Reload the page.')
      })
    setVoiceOk(Recognizer.supported())
    return () => {
      cancelled = true
      es?.close()
      speaker.current?.stop()
    }
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [turns, interim])

  const send = useCallback(
    async (text: string) => {
      const clean = text.trim()
      if (!clean || !session) return
      speaker.current?.stop()
      setBanner('')
      setTurns((t) => [...t, { role: 'you', text: clean }])
      setStatus('thinking')
      const r = await fetch('/api/say', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session, text: clean }),
      })
      if (r.status === 409) {
        setBanner('Still answering the last one. Try again in a moment.')
        setStatus('idle')
      } else if (!r.ok) {
        setBanner('Could not send that. Reload the page.')
        setStatus('idle')
      }
    },
    [session],
  )

  const startListening = useCallback(() => {
    if (!voiceOk || status === 'listening') return
    speaker.current?.stop()
    setInterim('')
    setStatus('listening')
    recognizer.current = new Recognizer({
      onInterim: setInterim,
      onFinal: (text) => {
        setInterim('')
        if (text) send(text)
        else setStatus('idle')
      },
      onError: (m) => {
        setBanner(m === 'not-allowed' ? 'Microphone blocked. Allow it in Chrome and reload.' : `Speech error: ${m}`)
        setStatus('idle')
      },
    })
    recognizer.current.start()
  }, [voiceOk, status, send])

  const stopListening = useCallback(() => {
    recognizer.current?.stop()
  }, [])

  // Hold space to talk, release to send. Ignored while typing in the text box.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.tagName === 'INPUT'
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !typing(e)) {
        e.preventDefault()
        startListening()
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !typing(e)) {
        e.preventDefault()
        stopListening()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [startListening, stopListening])

  const newChat = () => {
    speaker.current?.stop()
    window.location.reload()
  }

  return (
    <main className="flex h-dvh flex-col bg-[#0b0f14] text-[#e6edf3]">
      {banner && <div className="bg-[#2a1f00] px-4 py-2 text-sm text-[#ffd602]">{banner}</div>}
      <header className="flex items-center justify-between px-6 py-4">
        <span className="text-sm text-[#8b98a5]">HGM screen</span>
        <button onClick={newChat} className="rounded-md border border-[#2b3540] px-3 py-1 text-sm text-[#8b98a5] hover:border-[#0066de] hover:text-[#e6edf3]">
          New chat
        </button>
      </header>

      <section className="flex flex-col items-center gap-3 py-6">
        <div
          data-state={status}
          className="hgm-orb h-28 w-28 rounded-full"
          style={{
            background:
              status === 'listening'
                ? 'radial-gradient(circle at 35% 35%, #ff8a65, #c62828 70%)'
                : status === 'speaking'
                  ? 'radial-gradient(circle at 35% 35%, #4da3ff, #0066de 70%)'
                  : status === 'thinking'
                    ? 'radial-gradient(circle at 35% 35%, #cfd8dc, #546e7a 70%)'
                    : 'radial-gradient(circle at 35% 35%, #2b3540, #151b22 70%)',
          }}
        />
        <p className="text-sm text-[#8b98a5]">{voiceOk ? LABEL[status] : 'Voice input needs Chrome. Type below.'}</p>
      </section>

      <div ref={listRef} className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-6">
        {turns.map((t, i) => (
          <p key={i} className={`my-3 leading-relaxed ${t.role === 'you' ? 'text-[#8b98a5]' : 'text-[#e6edf3]'}`}>
            <span className="mr-2 text-xs uppercase tracking-wide text-[#55636f]">{t.role === 'you' ? 'You' : 'HGM'}</span>
            {t.text}
          </p>
        ))}
        {interim && <p className="my-3 italic text-[#8b98a5]">{interim}</p>}
      </div>

      <form
        className="mx-auto flex w-full max-w-2xl items-center gap-3 px-6 py-4"
        onSubmit={(e) => {
          e.preventDefault()
          send(draft)
          setDraft('')
        }}
      >
        <button
          type="button"
          onPointerDown={startListening}
          onPointerUp={stopListening}
          onPointerLeave={stopListening}
          disabled={!voiceOk}
          className="h-12 w-12 shrink-0 rounded-full bg-[#1a222b] text-lg hover:bg-[#243040] disabled:opacity-40"
          aria-label="Hold to talk"
        >
          🎙
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Or type here and press enter"
          className="h-12 flex-1 rounded-md border border-[#2b3540] bg-[#10161d] px-4 outline-none focus:border-[#0066de]"
        />
      </form>
    </main>
  )
}
```

- [ ] **Step 5: Type-check and lint**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npx tsc --noEmit && npm run lint
```

Expected: no errors. Fix any lint complaint in place (unused imports, missing deps in hooks) without changing behaviour.

- [ ] **Step 6: Manual check in Chrome**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen" && npm run dev
```

Open http://localhost:3100 in Chrome. Type `Reply with exactly: stream check ok` and press enter. Expected: the orb goes grey (thinking), the reply appears word by word, the orb turns blue while Sarah speaks it, then returns to idle. Then hold Space, say "what is due today", release. Expected: your words appear in italics while you speak, then as a "You" line; the answer streams and is spoken within a few seconds. Talk again while it speaks: playback stops at once. Allow the microphone when Chrome asks.

- [ ] **Step 7: Commit**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/app screen/lib/recognizer.ts
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: talking page with push-to-talk, streaming transcript and spoken replies

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: Failure paths, idle cleanup, docs

**Files:**
- Create: `screen/README.md`
- Modify: `CLAUDE.md` (hub root; add a Screen section after the Voice section)
- Modify: `docs/superpowers/specs/2026-10-06-hgm-screen-design.md` (status line only)

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Fallback voice check**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen"
ELEVEN_VOICE_ID=invalid-for-test npm run dev
```

In Chrome, type `Say hello in five words.` Expected: the reply is spoken by the browser's own voice (a console line `[tts] 400 ...` appears in the dev server log), and the screen still shows the text. Stop the server.

- [ ] **Step 2: Idle cleanup check**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh/screen"
(npm run dev > /tmp/hgm-screen-dev.log 2>&1 &) ; sleep 8
```

Open http://localhost:3100, send one message, then close the tab. Run `pgrep -fl "claude -p --input-format stream-json" | wc -l` every 20 seconds. Expected: 1 right after closing, 0 within about 70 seconds. Then `pkill -f "next dev -p 3100"`.

- [ ] **Step 3: README**

`screen/README.md`:

````markdown
# HGM screen

Talking desk companion for the hub. Runs on this Mac only.

```bash
cd screen
npm install
npm run dev        # http://localhost:3100, use Chrome for voice input
npm test           # parser and sentence splitter
npm run smoke      # spawns the brain once and checks a known reply
```

Hold Space (or the mic button) to talk, release to send. Type in the box for
anything the microphone gets wrong. "New chat" starts a fresh brain.

The brain is a `claude -p` process started in the hub root with read-only
tools, so CLAUDE.md, the skills and the connectors apply. Speech comes from
ElevenLabs with the key read from macOS Keychain on the server; if the key is
missing or a call fails, the browser's own voice speaks instead.

Env (optional, in `.env.local`): `ELEVEN_VOICE_ID`, `ELEVEN_MODEL`, `CLAUDE_BIN`, `HUB_ROOT`.
````

- [ ] **Step 4: Hub CLAUDE.md section**

Insert after the `## Voice` section of the hub `CLAUDE.md`:

```markdown
## Screen

`screen/` is the talking desk companion (Next.js, port 3100). Start it with
`cd screen && npm run dev` and open it in Chrome. It spawns its own `claude -p`
brain in this folder with read-only tools, so nothing here needs to change for
it to know the hub. Do not run the Stop hook's voice and the screen at the
same time in one session; the screen sets `VOICE=off` for its own process.
```

- [ ] **Step 5: Mark the spec as built**

In `docs/superpowers/specs/2026-10-06-hgm-screen-design.md`, change `Status: approved design` to `Status: built 2026-10-06 (see docs/superpowers/plans/2026-10-06-hgm-screen.md)`.

- [ ] **Step 6: Commit and push**

```bash
cd "/Users/anhtuan/Documents/Me/Tuan Anh"
git add screen/README.md CLAUDE.md docs/superpowers/specs/2026-10-06-hgm-screen-design.md
git -c user.name="AnhTuan Bui" -c user.email="anhtuan@hiddengem.media" commit -m "screen: README, hub notes, spec marked built

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
git push
```

---

## Self-review notes

- Spec coverage: brain and allowed tools (Task 3), SSE and say (Task 4), ElevenLabs via Keychain and fallback (Tasks 5, 7), sentence streaming (Tasks 6, 7), Chrome speech with push-to-talk and interruption (Task 8), transcript and orb (Task 8), error banners (Task 8), idle close within a minute (Tasks 3, 9), smoke script (Task 3), manual tests (Tasks 8, 9). Dashboard cards, wake word, LAN and writes stay deferred as the spec says.
- Names used across tasks: `parseLine`, `takeSentences`, `Brain`, `createBrain`, `getBrain`, `closeBrain`, `attach`, `detach`, `Speaker` with `push`, `flush`, `stop`, `Recognizer` with `start`, `stop`, `supported`. Event shapes: `ready`, `delta`, `turn_end`, `error`, plus `hello` only on the wire.
