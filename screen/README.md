# HGM screen

Talking desk companion for the hub. Runs on this Mac only.

```bash
cd screen
npm install
npm run dev        # http://localhost:3100, use Chrome for voice input
npm test           # parser, sentence splitter, markdown strip and brain wrapper
npm run smoke      # spawns the brain once and checks a known reply
```

Hold Space (or the mic button) to talk, release to send. Type in the box for
anything the microphone gets wrong. "New chat" starts a fresh brain.
Talking over a reply stops the audio; if the brain is still writing, your words wait in the text box until it finishes.

The brain is a `claude -p` process started in the hub root with read-only
tools, so CLAUDE.md, the skills and the connectors apply. Speech comes from
ElevenLabs with the key read from macOS Keychain on the server; if the key is
missing or a call fails, the browser's own voice speaks instead.

Env (optional, in `.env.local`, read by Next only; `npm run smoke` runs under plain node and sees the shell environment): `ELEVEN_VOICE_ID`, `ELEVEN_MODEL`, `CLAUDE_BIN`, `HUB_ROOT`.
