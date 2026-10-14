# HGM screen chat sidebar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A left sidebar listing the screen's chats; opening one shows its transcript and resumes Claude's memory.

**Architecture:** `lib/chats.mjs` stores one JSON file per chat outside the repo. `Brain` records each turn and saves on `turn_end`/`error`, starting `claude` with `--resume` for a known chat. `POST /api/session` takes an optional chat id and returns the saved turns; `GET /api/chats` lists. The page reads `?chat=` and renders the sidebar.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, Node 22 `node --test`, `claude -p` stream-json.

**Spec:** `docs/superpowers/specs/2026-10-14-hgm-screen-chat-sidebar-design.md`

## Global Constraints

- Transcripts never in the repo: `CHATS_DIR` env, default `~/.hgm-screen/chats`, read lazily (tests set it).
- Chat ids are UUIDs; anything else is refused before touching the disk.
- Every new route calls `await rejectForeign(req)` first (`@/lib/guard.mjs`).
- No new dependencies. Logic in `.mjs` with `node --test` tests, like `brain.mjs`.
- Commits only when AnhTuan asks (hub rule); each task ends green on `npm test`, `npx tsc --noEmit`, `npm run lint`.

---

### Task 1: Chat storage

**Files:** Create `screen/lib/chats.mjs`, `screen/lib/chats.test.mjs`

**Interfaces:**
- Produces: `newChatId(): string`, `titleFor(text: string): string`, `listChats(): {id,title,updatedAt}[]`, `getChat(id: unknown): Chat | null`, `saveChat(chat: Chat): void`
  where `Chat = { id, title, createdAt, updatedAt, claudeSessionId, turns: { role: 'you' | 'assistant', text }[] }`.

- [ ] **Step 1: Write the failing test** (`chats.test.mjs`)

```js
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { getChat, listChats, newChatId, saveChat, titleFor } from './chats.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chats-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
// chats.mjs reads CHATS_DIR on every call, so each test gets a folder of its own.
const fresh = (name) => (process.env.CHATS_DIR = path.join(root, name))
const chat = (over = {}) => ({ id: newChatId(), title: 't', createdAt: '2026-10-14T10:00:00.000Z', updatedAt: '2026-10-14T10:00:00.000Z', claudeSessionId: '', turns: [], ...over })

test('saveChat then getChat round-trips and leaves no temp file behind', () => {
  const dir = fresh('roundtrip')
  const c = chat({ turns: [{ role: 'you', text: 'hi' }, { role: 'assistant', text: 'hello' }] })
  saveChat(c)
  assert.deepEqual(getChat(c.id), c)
  assert.deepEqual(fs.readdirSync(dir), [`${c.id}.json`])
})

test('listChats is newest first and skips files it cannot read', () => {
  const dir = fresh('list')
  const old = chat({ title: 'old', updatedAt: '2026-10-14T09:00:00.000Z' })
  const neu = chat({ title: 'new', updatedAt: '2026-10-14T11:00:00.000Z' })
  saveChat(old)
  saveChat(neu)
  fs.writeFileSync(path.join(dir, `${newChatId()}.json`), '{not json')
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'x')
  assert.deepEqual(listChats(), [
    { id: neu.id, title: 'new', updatedAt: neu.updatedAt },
    { id: old.id, title: 'old', updatedAt: old.updatedAt },
  ])
})

test('listChats is empty before the folder exists', () => {
  fresh('missing')
  assert.deepEqual(listChats(), [])
})

test('getChat and saveChat refuse anything but a uuid', () => {
  fresh('ids')
  for (const id of ['../../etc/passwd', '', 'x', undefined, 42, `${newChatId()}/..`]) assert.equal(getChat(id), null)
  assert.throws(() => saveChat(chat({ id: '../escape' })), /bad chat id/)
})

test('titleFor collapses whitespace and cuts at 60 characters', () => {
  assert.equal(titleFor('  what is\n due   today  '), 'what is due today')
  const long = titleFor('a'.repeat(80))
  assert.equal(long.length, 60)
  assert.ok(long.endsWith('…'))
})
```

- [ ] **Step 2: Run** `node --test lib/chats.test.mjs` → FAIL (module not found).

- [ ] **Step 3: Implement** (`chats.mjs`)

```js
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** Transcripts can hold email and task content, so they live outside the repo. Read per call so tests can point it elsewhere. */
const dir = () => process.env.CHATS_DIR ?? path.join(os.homedir(), '.hgm-screen', 'chats')
const file = (id) => path.join(dir(), `${id}.json`)

export const newChatId = () => crypto.randomUUID()

/** The first message, whitespace collapsed, cut to 60 characters. */
export function titleFor(text) {
  const s = text.replace(/\s+/g, ' ').trim()
  return s.length > 60 ? `${s.slice(0, 59).trimEnd()}…` : s
}

/** Newest first. Unreadable files are skipped, not fatal. */
// ponytail: reads every file per call; an index file once there are thousands of chats.
export function listChats() {
  let names
  try {
    names = fs.readdirSync(dir())
  } catch {
    return []
  }
  const chats = []
  for (const name of names) {
    const chat = name.endsWith('.json') ? getChat(name.slice(0, -'.json'.length)) : null
    if (chat) chats.push({ id: chat.id, title: chat.title, updatedAt: chat.updatedAt })
  }
  return chats.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** The chat, or null for an unknown or malformed id: only a UUID ever becomes a path. */
export function getChat(id) {
  if (typeof id !== 'string' || !UUID.test(id)) return null
  try {
    return JSON.parse(fs.readFileSync(file(id), 'utf8'))
  } catch {
    return null
  }
}

/** Temp file then rename, so a crash mid-write never leaves half a chat. */
export function saveChat(chat) {
  if (!UUID.test(chat.id)) throw new Error(`bad chat id: ${chat.id}`)
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 })
  const tmp = `${file(chat.id)}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(chat), { mode: 0o600 })
  fs.renameSync(tmp, file(chat.id))
}
```

- [ ] **Step 4: Run** `npm test` → all pass.

### Task 2: Brain records, saves and resumes

**Files:** Modify `screen/lib/brain.mjs`, `screen/lib/brain.test.mjs`

**Interfaces:**
- Consumes: `newChatId`, `saveChat`, `titleFor` from Task 1.
- Produces: `new Brain({ onIdle, chat? })`; `brainArgs(resumeId = '')`; `createBrain(chat: Chat | null = null): { session: string, chat: string }`.

- [ ] **Step 1: Failing tests.** In `brain.test.mjs`: in `before()` add `process.env.CHATS_DIR = path.join(dir, 'chats')`. In `FAKE_CLAUDE` make the init line mirror real `--resume` (same id back):

```js
const r = process.argv.indexOf('--resume')
const sid = r > 0 ? process.argv[r + 1] : 'fake-session'
// ...and print { type: 'system', subtype: 'init', session_id: sid } instead of 'fake-session'
```

Append:

```js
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
  assert.deepEqual(saved.turns, [{ role: 'you', text: 'what is   due today' }, { role: 'assistant', text: 'hello' }])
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
```


- [ ] **Step 2: Run** `npm test` → the four new tests FAIL.

- [ ] **Step 3: Implement** in `brain.mjs`:
  - `import { newChatId, saveChat, titleFor } from './chats.mjs'`
  - `brainArgs(resumeId = '')` inserts `...(resumeId ? ['--resume', resumeId] : [])` before `'--tools'`.
  - Constructor: `this.chat = opts.chat ?? null`, `this.reply = ''`, `this.dirty = false` (before `this.start()`).
  - `start()`: `spawn(CLAUDE_BIN, brainArgs(this.chat?.claudeSessionId), ...)`; exit handler message: `this.chat?.claudeSessionId && !this.sessionId ? 'could not reopen this chat; start a new one' : \`brain exited (${code ?? signal})\``.
  - `handle(ev)`: on `ready` also `if (this.chat) this.chat.claudeSessionId = ev.sessionId`; after the leading-separator filter, `if (ev.type === 'delta') this.reply += ev.text`; on `turn_end`/`error`: `this.busy = false; const saveError = this.#save()`; emit `ev`; then if `saveError`, emit `{ type: 'error', message: \`could not save this chat: ${saveError.message}\` }`.
  - `#save()`: returns null unless `this.chat && this.dirty`; pushes `{ role: 'assistant', text: this.reply }` when non-empty; clears `reply`/`dirty`; sets `updatedAt`; `saveChat` in try/catch returning the error.
  - `ask(text)`: after the busy check, when `this.chat`: push `{ role: 'you', text }`, `this.chat.title ||= titleFor(text)`, `this.reply = ''`, `this.dirty = true`.
  - `createBrain(chat = null)`: record `chat ?? { id: newChatId(), title: '', createdAt: now, updatedAt: now, claudeSessionId: '', turns: [] }`; returns `{ session: id, chat: record.id }`.

- [ ] **Step 4: Run** `npm test` → all pass.

### Task 3: Routes

**Files:** Create `screen/app/api/chats/route.ts`; modify `screen/app/api/session/route.ts`

**Interfaces:**
- Consumes: `listChats`, `getChat`, `createBrain(chat)`.
- Produces: `GET /api/chats → { chats: {id,title,updatedAt}[] }`; `POST /api/session {chat?} → { session, chat, turns } | 404 { error: 'no such chat' }`.

- [ ] **Step 1: Implement**

```ts
// app/api/chats/route.ts
import { NextResponse } from 'next/server'
import { listChats } from '@/lib/chats.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  return NextResponse.json({ chats: listChats() })
}
```

```ts
// app/api/session/route.ts, POST
export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = undefined // no body: a new chat
  }
  const wanted = typeof body === 'object' && body !== null ? (body as { chat?: unknown }).chat : undefined
  const chat = wanted === undefined ? null : getChat(wanted)
  if (wanted !== undefined && !chat) return NextResponse.json({ error: 'no such chat' }, { status: 404 })
  return NextResponse.json({ ...createBrain(chat), turns: chat?.turns ?? [] })
}
```

- [ ] **Step 2: Check** `npx tsc --noEmit`, `npm run lint`; with the dev server up: `curl -s -X POST localhost:2222/api/session -H 'content-type: application/json' -d '{"chat":"nope"}' -o /dev/null -w '%{http_code}'` → 404; `curl -s localhost:2222/api/chats` → `{"chats":[...]}`.

### Task 4: Page

**Files:** Modify `screen/app/page.tsx`

- [ ] **Step 1: State** `type ChatItem = { id: string; title: string; updatedAt: string }`; `chats`, `chatId`, `menuOpen` states.
- [ ] **Step 2: Session effect.** `loadChats()` on mount; `open(chat)` POSTs `{ chat }` or `{}`; read `?chat=`; on 404 set banner "That chat was not found. This is a new one.", `history.replaceState(null, '', '/')`, open a new chat; then `setChatId(chat)`, `setTurns(turns)`. `onopen` clears the banner only after a lost stream (`lost` flag set in `onerror`), so the not-found banner survives the first open. On `turn_end`: `history.replaceState(null, '', \`/?chat=${chat}\`)` and `loadChats()`.
- [ ] **Step 3: Layout.** Outer `div.flex.h-dvh`; `nav[aria-label=Chats]` 16rem wide, `hidden md:flex`, or `fixed inset-y-0 left-0 z-30 flex w-72` when `menuOpen`, with a backdrop button below md. Top: `<a href="/">New chat</a>`; list of `<a href="/?chat=id" aria-current>` titles, newest first, "No chats yet" when empty; links are 44 px tall on phones. Header gets a menu button (`md:hidden`, `aria-expanded`, `aria-controls`). The old "New chat" button and `newChat()` go. The hold-Space check also ignores focused links.
- [ ] **Step 4: Verify in the browser** at 1280 px and 390 px: send a message in a new chat, it appears in the list and the URL gains `?chat=`; refresh shows the same transcript; open an older chat and ask "what did I just ask?" and it answers from memory; `/?chat=nope` shows the banner and a fresh chat.
