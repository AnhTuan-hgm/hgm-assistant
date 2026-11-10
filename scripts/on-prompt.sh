#!/usr/bin/env bash
# Claude Code UserPromptSubmit hook. Any message stops the spoken reply for good, except two words
# (AnhTuan, 2026-10-20): "OKK" pauses it ("when I say OKK, pause your speaking") and "PLAYY" plays it
# again from a second before the pause ("playy will play your speaking"), both through voice-toggle.sh,
# the Shortcuts key's script. The reply to either word is not spoken (speak-reply.sh reads the flag).
# Letters only, any case, so a dictated "O.K.K." or "Play-y" counts too.
here="$(cd "$(dirname "$0")" && pwd)"
dir="${TMPDIR:-/tmp}"
prompt="$(python3 -I -c 'import sys,json; print(json.load(sys.stdin).get("prompt",""))' 2>/dev/null)"
word="$(printf '%s' "$prompt" | tr -cd '[:alpha:]' | tr '[:upper:]' '[:lower:]')"
if [ "$word" = "okk" ] || [ "$word" = "playy" ]; then
  touch "$dir/hgm-speak.skip-next"
  pid="$(cat "$dir/hgm-speak.pid" 2>/dev/null)"
  playing=no; [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null && playing=yes
  # voice-toggle.sh pauses when something plays and resumes when nothing does, so each word only
  # calls it in its own case. Backgrounded: on a resume it waits for playback to end; the hook must not.
  if { [ "$word" = "okk" ] && [ "$playing" = yes ]; } || { [ "$word" = "playy" ] && [ "$playing" = no ]; }; then
    nohup "$here/voice-toggle.sh" > /dev/null 2>&1 &
  fi
  exit 0
fi
pkill -x afplay; pkill -x say
exit 0
