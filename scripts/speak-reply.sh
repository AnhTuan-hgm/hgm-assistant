#!/usr/bin/env bash
# Claude Code Stop hook: speak the last assistant reply in the background via scripts/speak.sh.
# The reply to an "OKK" stays silent: the OKK paused the last one (scripts/on-prompt.sh) and should not start another.
rm "${TMPDIR:-/tmp}/hgm-speak.skip-next" 2>/dev/null && exit 0
[ "${VOICE:-on}" = "off" ] && exit 0
[ -f "${TMPDIR:-/tmp}/hgm-speak.mute" ] && exit 0   # touch that file to mute, remove it to unmute
here="$(cd "$(dirname "$0")" && pwd)"
transcript="$(python3 -I -c 'import sys,json; print(json.load(sys.stdin).get("transcript_path",""))' 2>/dev/null)"
[ -f "$transcript" ] || exit 0
( python3 -I "$here/last-reply.py" "$transcript" | "$here/speak.sh" ) > /dev/null 2>&1 &
exit 0
