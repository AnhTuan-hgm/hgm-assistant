#!/usr/bin/env bash
# Speak text from stdin and wait for playback to finish. Newest wins: starting a new
# playback stops whatever speak.sh was already playing, so voices never overlap.
# ElevenLabs when a key sits in Keychain (service "elevenlabs-api-key"); macOS `say` when the key
# is missing or the call fails (quota, network). Failures append to $TMPDIR/hgm-speak.log.
# Env: VOICE=off mutes. SPEAK_MAX_CHARS caps text at a sentence boundary (default 1200).
# ELEVEN_VOICE_ID (default Sarah), ELEVEN_MODEL (default eleven_flash_v2_5), VOICE_NAME for say.
# Both engines render to a file that afplay plays and that is kept as hgm-speak-last.*, so
# scripts/voice-toggle.sh can stop a reply and resume it from the same point.
# ponytail: one request then afplay; chunk by sentence and stream when first-word latency matters.
[ "${VOICE:-on}" = "off" ] && exit 0
here="$(cd "$(dirname "$0")" && pwd)"
text="$(python3 -I "$here/last-reply.py" - "${SPEAK_MAX_CHARS:-1200}")"
[ -n "$text" ] || exit 0
log="${TMPDIR:-/tmp}/hgm-speak.log"
pidfile="${TMPDIR:-/tmp}/hgm-speak.pid"
lock="${TMPDIR:-/tmp}/hgm-speak.lock"
state="${TMPDIR:-/tmp}/hgm-speak.playing"   # "<start epoch> <audio path>", read by voice-toggle.sh
new="${TMPDIR:-/tmp}/hgm-speak-new-$$"

# Serialise the hand-over under a lock: stop the previous player, then start ours and register it.
play() {  # plays audio file $1, kept as the last reply; waits for it to finish
  local i=0 old pid last="${TMPDIR:-/tmp}/hgm-speak-last.${1##*.}"
  until mkdir "$lock" 2>/dev/null; do i=$((i+1)); [ "$i" -gt 50 ] && rm -rf "$lock"; sleep 0.1; done
  old="$(cat "$pidfile" 2>/dev/null || true)"
  if [ -n "$old" ] && kill "$old" 2>/dev/null; then
    for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$old" 2>/dev/null || break; sleep 0.05; done
  fi
  mv -f "$1" "$last"
  rm -f "${TMPDIR:-/tmp}/hgm-speak.resume-at"   # a new reply forgets where the old one was stopped
  afplay "$last" &
  pid=$!
  echo "$pid" > "$pidfile"
  echo "$(date +%s) $last" > "$state"
  rmdir "$lock" 2>/dev/null
  wait "$pid" 2>/dev/null
  [ "$(cat "$pidfile" 2>/dev/null)" = "$pid" ] && rm -f "$pidfile"
}

speak_local() {
  local voice="${VOICE_NAME:-Zoe (Premium)}"   # falls back to the System Voice if not installed
  say -v '?' 2>/dev/null | grep -q "^$voice " || voice=""
  printf '%s' "$text" | say ${voice:+-v "$voice"} -o "$new.aiff" -f -
  [ -s "$new.aiff" ] && play "$new.aiff"
}

key="$(security find-generic-password -s elevenlabs-api-key -w 2>/dev/null || true)"
[ "${VOICE_ENGINE:-}" = say ] && key=""   # VOICE_ENGINE=say forces the Mac voice
if [ -z "$key" ]; then speak_local; exit 0; fi

tmp="$new.mp3"
body="$(python3 -I -c 'import sys,json; print(json.dumps({"text": sys.argv[1], "model_id": sys.argv[2]}))' "$text" "${ELEVEN_MODEL:-eleven_flash_v2_5}")"
code="$(curl -s -m 60 -o "$tmp" -w '%{http_code}' \
  -X POST "https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE_ID:-EXAVITQu4vr4xnSDxMaL}?output_format=mp3_44100_128" \
  -H "xi-api-key: $key" -H "Content-Type: application/json" --data-binary "$body" || echo 000)"
if [ "$code" = "200" ] && [ -s "$tmp" ]; then
  play "$tmp"
else
  printf '%s elevenlabs http %s: %s\n' "$(date '+%F %T')" "$code" "$(head -c 300 "$tmp" 2>/dev/null | tr '\n' ' ')" >> "$log"
  rm -f "$tmp"
  speak_local
fi
