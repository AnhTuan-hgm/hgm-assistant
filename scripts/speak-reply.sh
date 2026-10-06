#!/usr/bin/env bash
# Claude Code Stop hook: speak the last assistant reply.
# ElevenLabs when a key sits in Keychain (service "elevenlabs-api-key"), macOS `say` otherwise
# or whenever the API call fails (quota, network). Failures are logged to $TMPDIR/hgm-speak.log.
#
# Env knobs: VOICE=off mutes. SPEAK_MAX_CHARS caps spoken text (default 1200, sentence-aware).
# ELEVEN_VOICE_ID picks the voice (default Sarah). ELEVEN_MODEL picks the model (default eleven_flash_v2_5).
# VOICE_NAME picks the macOS fallback voice.
# ponytail: whole reply in one request then afplay; chunk by sentence and stream when first-word latency matters.
[ "${VOICE:-on}" = "off" ] && exit 0
here="$(cd "$(dirname "$0")" && pwd)"

transcript="$(python3 -I -c 'import sys,json; print(json.load(sys.stdin).get("transcript_path",""))' 2>/dev/null)"
[ -f "$transcript" ] || exit 0

text="$(python3 -I "$here/last-reply.py" "$transcript" "${SPEAK_MAX_CHARS:-1200}")"
[ -n "$text" ] || exit 0

log="${TMPDIR:-/tmp}/hgm-speak.log"
key="$(security find-generic-password -s elevenlabs-api-key -w 2>/dev/null || true)"

speak_local() {
  printf '%s' "$text" | say -v "${VOICE_NAME:-Samantha}" 2>/dev/null || printf '%s' "$text" | say
}

(
  if [ -z "$key" ]; then speak_local; exit 0; fi
  tmp="$(mktemp -t hgm-speak).mp3"
  body="$(python3 -I -c 'import sys,json; print(json.dumps({"text": sys.argv[1], "model_id": sys.argv[2]}))' "$text" "${ELEVEN_MODEL:-eleven_flash_v2_5}")"
  code="$(curl -s -m 60 -o "$tmp" -w '%{http_code}' \
    -X POST "https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE_ID:-EXAVITQu4vr4xnSDxMaL}?output_format=mp3_44100_128" \
    -H "xi-api-key: $key" -H "Content-Type: application/json" --data-binary "$body" || echo 000)"
  if [ "$code" = "200" ] && [ -s "$tmp" ]; then
    afplay "$tmp"
  else
    printf '%s elevenlabs http %s: %s\n' "$(date '+%F %T')" "$code" "$(head -c 300 "$tmp" 2>/dev/null | tr '\n' ' ')" >> "$log"
    speak_local
  fi
  rm -f "$tmp"
) > /dev/null 2>&1 &
exit 0
