# HGM screen: chat sidebar

Date: 2026-10-14. Approved by AnhTuan in chat the same day.

## Goal

A left sidebar in the screen that lists every chat started from now on. Clicking
one reopens it: the transcript shows and Claude remembers the conversation, so
talking continues where it stopped.

## Decisions

- Old chats continue (Claude resumes), not read-only.
- Only chats started after this ships are listed. The 11 earlier `claude -p`
  sessions are left out (some are test runs).
- Storage is the screen's own files, outside the repo. Reading Claude's
  `~/.claude/projects/*.jsonl` was rejected: undocumented format, mixed with
  terminal sessions. Browser storage was rejected: phone and laptop would differ.

## Verified before building

`claude -p --input-format stream-json --resume <id>` keeps the conversation and
reports the same session id in its init event (spike, 2026-10-14: a code word
given in the first run came back in the resumed run).

## Design

### Storage: `screen/lib/chats.mjs`

- One JSON file per chat in `CHATS_DIR` (env; default `~/.hgm-screen/chats`).
  Transcripts can hold email and task content, so they never live in the repo.
- File: `{ id, title, createdAt, updatedAt, claudeSessionId, turns: [{ role: 'you' | 'assistant', text }] }`.
- `listChats()`: `{ id, title, updatedAt }` newest first; unreadable files skipped.
- `getChat(id)`: the full record or null. Ids are UUIDs; anything else is null,
  so a crafted id cannot reach outside the folder.
- `saveChat(chat)`: write to a temp file, then rename, so a crash never leaves
  half a file.
- Title: the first message, whitespace collapsed, cut at 60 characters with "…".

### Brain: `screen/lib/brain.mjs`

- `createBrain({ chatId? })` returns `{ session, chat }`. With a known chat id
  the brain starts with `--resume <claudeSessionId>`; otherwise it gets a fresh
  chat id.
- `ask(text)` records the user turn. Deltas build the assistant turn. On
  `turn_end` the chat is saved (first save creates the file, so empty chats are
  never listed). The `ready` event's session id is stored as `claudeSessionId`.
- Saving happens on the server, so a reply still lands in the file if the tab
  closes mid-answer.

### API (all behind `rejectForeign`)

- `GET /api/chats`: the list.
- `POST /api/session` with optional `{ chat }`: resumes that chat; returns
  `{ session, chat, turns }` (the saved transcript, empty for a new chat), or
  404 for an unknown chat. Opening a chat is exactly when the page needs its
  turns, so there is no separate per-chat route.

### Page: `screen/app/page.tsx`

- Left sidebar, about 260 px: "New chat" on top, then chats newest first, the
  open one highlighted. Below 768 px it hides behind a menu button and slides
  over the page.
- Opening a chat navigates to `/?chat=<id>` (a reload, like "New chat" today).
  On load the page reads `?chat`, shows the saved turns, and resumes.
- After the first message of a new chat, the URL becomes `?chat=<id>`
  (`history.replaceState`), so a refresh stays in that chat.
- The list refreshes after each finished reply, so a new chat appears in it.

### Errors

- Unknown chat id in the URL: banner "That chat was not found", fresh chat.
- Resume fails (Claude's session file gone): the transcript still shows, the
  banner says the brain could not reopen it, and New chat still works.

## Out of scope

Deleting or renaming chats, search, importing the earlier sessions.

## Testing

- `lib/chats.test.mjs`: save, list order, get, title cut, bad id, skipped
  unreadable file, atomic write leaves no temp file.
- `lib/brain.test.mjs`: the fake claude records its arguments: `--resume` is
  passed for a known chat; the transcript is saved on `turn_end` with the
  session id from `ready`.
- Browser: desktop and 390 px, open an old chat, refresh, new chat appears in
  the list.
