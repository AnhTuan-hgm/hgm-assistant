# hgm-screen: talking desk companion

Date: 2026-10-06
Owner: AnhTuan Bui
Status: built 2026-10-07 (see docs/superpowers/plans/2026-10-06-hgm-screen.md)

## Purpose

A browser page on AnhTuan's Mac that listens, answers aloud and shows what was
said. Hands-free desk companion for the hub: the same brain (CLAUDE.md, skills,
connectors) as the terminal, without reading. Version 1 is talk, answer, speak,
with a live transcript. Dashboards, wake word, LAN access and writes come later.

## Decisions

- Lives in `screen/` inside the hgm-assistant repo. Next.js 16, TypeScript,
  Tailwind. Dev server on port 3100. No database.
- Brain: one long-lived `claude -p` process per browser session, started with
  `--input-format stream-json --output-format stream-json --verbose
  --include-partial-messages --tools Read,Grep,Glob,Skill,ToolSearch
  --permission-prompts none --setting-sources user,project --add-dir <client
  memory> <hub memory>`, working directory set to the hub root, and
  `VOICE=off` so the Stop hook does not also speak. `--tools` leaves only the
  read tools (no shell, write, web or agent tools). `--allowedTools`
  pre-approves only these read-only connector tools: Google Calendar, Gmail
  search_threads and get_thread, Asana get_my_tasks, get_task,
  get_task_stories and search_tasks, Wispr Flow, plus Skill and ToolSearch.
  `--permission-prompts none` denies every other tool call, so every MCP write
  tool is out, and Read, Grep and Glob work only inside the hub root and the
  two memory folders (they are deliberately not pre-approved).
  `--setting-sources` skips `.claude/settings.local.json`, where an interactive
  "always allow" would land. The hub CLAUDE.md, the skills and the connectors
  stay loaded (`--restricted` would drop them). No writes in version 1.
- Voice in: Chrome speech recognition with interim results. Hold Space or press
  the mic button; release sends. Speaking during playback stops the audio at
  once; the new turn starts once the brain has finished its current turn,
  because the brain cannot be cancelled mid-turn yet. A text box is always
  available.
- Voice out: a server route streams ElevenLabs audio (Flash v2.5, voice from
  `ELEVEN_VOICE_ID`, default Sarah). The server reads the key from macOS
  Keychain (`security find-generic-password -s elevenlabs-api-key -w`) once at
  start; the browser never sees it. Text deltas are split into sentences and
  each finished sentence is fetched and queued immediately. Fallback is the
  browser's speech synthesis.
- Screen: one state orb (idle, listening, thinking, speaking), the transcript
  of both sides, a mic button, a text box, a "new chat" button. Dark, calm,
  HiddenGem tokens, sentence case.

## Verified protocol (2026-10-06)

Input line: `{"type":"user","message":{"role":"user","content":[{"type":"text","text":"..."}]}}`.
Output lines of interest: `system` with `subtype: "init"` carrying `session_id`;
`stream_event` whose `event.type` is `content_block_delta` with
`event.delta.text`; `assistant` with the full message; `result` with `result`
text and `session_id` closing the turn. Plugin hooks emit `system`
`hook_started` and `hook_response` lines at startup; ignore them.

## Components

- `screen/lib/brain.mjs`: spawn, per-session event emitter, `ask(text)`,
  `close()`. Respawns on exit. Keeps `session_id`. The line parser is
  `screen/lib/parse.mjs`.
- `screen/lib/tts.ts`: Keychain key, ElevenLabs stream request, passthrough.
- `screen/app/api/session/route.ts`: POST creates a session, DELETE closes it.
- `screen/app/api/say/route.ts`: POST `{session, text}` writes a user turn.
- `screen/app/api/events/route.ts`: GET SSE of deltas, turn end, errors.
- `screen/app/api/tts/route.ts`: POST `{text}` returns streamed `audio/mpeg`.
- `screen/lib/sentences.mjs`, `screen/lib/strip.mjs`: sentence splitter and
  markdown strip.
- `screen/lib/speaker.ts`: audio queue.
- `screen/lib/recognizer.ts`: speech recognition.
- `screen/lib/guard.ts`: host guard for the API routes.
- `screen/app/page.tsx`: state machine and transcript.
- `screen/scripts/brain-smoke.mjs`: spawns the brain, sends "Reply with
  exactly: stream check ok", asserts the result.

## Data flow

Mic → Chrome recognition → final text → POST say → stdin of the claude process
→ stdout deltas → SSE → page appends text and cuts sentences → POST tts per
sentence → audio queue → speakers. `result` ends the turn and returns the orb
to idle.

## Error handling

- Brain exit: SSE error; unparsable lines are ignored. Banner on screen,
  respawn on the next ask.
- ElevenLabs non-200 or network failure: browser speech synthesis for that
  sentence, one console line.
- Recognition unsupported or mic denied: text box only, with a short note.
- Keychain key missing: browser voice from the start.

## Testing

- `cd screen && npm run smoke` passes.
- `npm run dev` in `screen/`, open http://localhost:3100, hold Space, ask
  "what is due today", hear the answer start within a few seconds, see the
  transcript fill, interrupt it mid-sentence by talking again.
- Set an invalid `ELEVEN_VOICE_ID`, repeat, hear the fallback voice.
- Close the tab, confirm the claude process exits within a minute.

## Deferred

Wake word, LAN access from an iPad, dashboard cards, write actions (drafts,
Asana updates), ElevenLabs Scribe for better recognition, cloned voice,
cancelling the brain mid-turn (so that talking over a reply starts the new turn
at once).
