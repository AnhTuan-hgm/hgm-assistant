#!/usr/bin/env bash
# Claude Code Stop hook: speak the last assistant reply with macOS `say`.
# VOICE=off silences it. VOICE_NAME picks the voice (default Samantha).
# ponytail: macOS say only; swap the say line for an ElevenLabs/OpenAI call when voice quality matters.
[ "${VOICE:-on}" = "off" ] && exit 0
here="$(cd "$(dirname "$0")" && pwd)"

transcript="$(python3 -I -c 'import sys,json; print(json.load(sys.stdin).get("transcript_path",""))' 2>/dev/null)"
[ -f "$transcript" ] || exit 0

text="$(python3 -I "$here/last-reply.py" "$transcript")"
[ -n "$text" ] || exit 0

voice="${VOICE_NAME:-Samantha}"
( printf '%s' "$text" | say -v "$voice" 2>/dev/null || printf '%s' "$text" | say ) &
exit 0
