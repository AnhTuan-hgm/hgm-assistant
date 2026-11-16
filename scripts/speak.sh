#!/usr/bin/env bash
# Speak text from stdin and wait for playback to finish. Newest wins: starting a new
# playback stops whatever speak.sh was already playing, so voices never overlap.
# Voicebox (the app's local server, up while the app is open) in profile "Alex", his own voice,
# with that profile's own engine; then ElevenLabs Sarah, with the key from Keychain (service
# "elevenlabs-api-key"); then macOS `say`. Failures append to $TMPDIR/hgm-speak.log.
# Env: VOICE=off mutes. SPEAK_MAX_CHARS caps text at a sentence boundary (default 1200).
# VOICEBOX_PROFILE (default Alex), ELEVEN_VOICE_ID (default Sarah), ELEVEN_MODEL (default
# eleven_flash_v2_5), VOICE_ENGINE=say forces the Mac voice, VOICE_NAME for say.
# Every engine renders to a file that afplay plays and that is kept as hgm-speak-last.*, so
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
  local voice="${VOICE_NAME:-}"
  [ -n "$voice" ] || voice="${vi:+Linh}"           # a Vietnamese reply: the Mac's Vietnamese voice
  [ -n "$voice" ] || voice="Zoe (Premium)"          # falls back to the System Voice if not installed
  say -v '?' 2>/dev/null | grep -q "^$voice " || voice=""
  printf '%s' "$text" | say ${voice:+-v "$voice"} -o "$new.aiff" -f -
  [ -s "$new.aiff" ] && play "$new.aiff"
}

speak_voicebox() {  # writes the reply as WAV to $1; non-zero with one line on stderr when it cannot
  python3 -I - "$1" "${VOICEBOX_PROFILE:-Alex}" "$text" <<'PY'
import json, sys, urllib.error, urllib.request
out, name, text = sys.argv[1:4]
base = "http://127.0.0.1:17493"  # Voicebox 0.5.0, its /openapi.json
try:
    profiles = json.load(urllib.request.urlopen(base + "/profiles", timeout=5))
    p = next((p for p in profiles if p.get("name") == name), None)
    if not p:
        sys.exit(f"voicebox: no profile named {name}")
    body = {"profile_id": p["id"], "text": text, "language": p.get("language") or "en"}
    engine = p.get("preset_engine") or p.get("default_engine")  # else Voicebox's own default
    if engine:
        body["engine"] = engine
    req = urllib.request.Request(base + "/generate/stream", json.dumps(body).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        wav = r.read()
    open(out, "wb").write(wav)
except urllib.error.HTTPError as e:
    sys.exit(f"voicebox http {e.code}: {e.read()[:300]!r}")
except Exception as e:
    sys.exit(f"voicebox: {e}")
PY
}

speak_eleven() {  # writes the reply as MP3 to $1; non-zero with one line in the log when it cannot
  local key body code
  key="$(security find-generic-password -s elevenlabs-api-key -w 2>/dev/null || true)"
  [ -n "$key" ] || { printf '%s elevenlabs: no key in Keychain\n' "$(date '+%F %T')" >> "$log"; return 1; }
  body="$(python3 -I -c 'import sys,json; print(json.dumps({"text": sys.argv[1], "model_id": sys.argv[2], **({"language_code": "vi"} if sys.argv[3] else {})}))' "$text" "${ELEVEN_MODEL:-eleven_flash_v2_5}" "$vi")"
  code="$(curl -s -m 60 -o "$1" -w '%{http_code}' \
    -X POST "https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE_ID:-EXAVITQu4vr4xnSDxMaL}?output_format=mp3_44100_128" \
    -H "xi-api-key: $key" -H "Content-Type: application/json" --data-binary "$body" || echo 000)"
  [ "$code" = "200" ] && [ -s "$1" ] && return 0
  printf '%s elevenlabs http %s: %s\n' "$(date '+%F %T')" "$code" "$(head -c 300 "$1" 2>/dev/null | tr '\n' ' ')" >> "$log"
  return 1
}

# A Vietnamese reply (AnhTuan, 2026-11-16, every agent speaks Vietnamese and English with him): ElevenLabs is told the
# language, Voicebox 0.5.0 has no Vietnamese and is skipped, and `say` uses Linh (the same test as screen/lib/tts.ts
# isVietnamese: a letter only Vietnamese writes, or two different plain-vowel tone marks, so "résumé" is not one).
vi="$(python3 -I -c 'import re,sys; t=sys.argv[1]; print(1 if re.search("[ăâđêôơưảãạẻẽẹỉĩịỏõọủũụỷỹỵấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]", t, re.I) or len(set(re.findall("[àáèéìíòóùúý]", t.lower()))) >= 2 else "")' "$text")"
if [ "${VOICE_ENGINE:-}" = say ]; then speak_local; exit 0; fi
if [ -z "$vi" ] && err="$(speak_voicebox "$new.wav" 2>&1)" && [ -s "$new.wav" ]; then play "$new.wav"; exit 0; fi
[ -n "${err:-}" ] && printf '%s %s\n' "$(date '+%F %T')" "$err" >> "$log"
rm -f "$new.wav"
if speak_eleven "$new.mp3"; then play "$new.mp3"; exit 0; fi
rm -f "$new.mp3"
speak_local
