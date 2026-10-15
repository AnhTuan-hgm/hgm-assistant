#!/usr/bin/env bash
# One key for the spoken reply (bound in the Shortcuts app): first press stops it and remembers
# where, next press resumes from a second before that point. Works on the audio speak.sh keeps.
dir="${TMPDIR:-$(getconf DARWIN_USER_TEMP_DIR)}"
PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"   # Shortcuts starts with a bare PATH; ffmpeg lives here
pidfile="$dir/hgm-speak.pid" state="$dir/hgm-speak.playing" resume="$dir/hgm-speak.resume-at"

pid="$(cat "$pidfile" 2>/dev/null)"
if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then   # speaking: stop and remember the spot
  read -r start file < "$state"
  echo "$(( $(date +%s) - start )) $file" > "$resume"
  kill "$pid"
  exit 0
fi

[ -f "$resume" ] || exit 0   # nothing stopped mid-reply
read -r at file < "$resume"
rm -f "$resume"
[ -f "$file" ] || exit 0
from=$(( at > 1 ? at - 1 : 0 ))   # back up a second so the cut-off word is heard again
part="$dir/hgm-speak-resume.${file##*.}"
ffmpeg -loglevel error -y -ss "$from" -i "$file" -c copy "$part" || exit 0
afplay "$part" &
echo $! > "$pidfile"
echo "$(( $(date +%s) - from )) $file" > "$state"   # offsets stay relative to the whole reply
wait
