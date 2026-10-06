#!/usr/bin/env bash
# Spoken morning brief for unattended runs (launchd at 08:00 Mon-Fri via install-brief-schedule.sh).
# Run by hand any time from a terminal: scripts/morning-brief.sh
# Output lands in briefs/<date>.md and is spoken through scripts/speak.sh.
set -u
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
cd "$(dirname "$0")/.." || exit 1
mkdir -p briefs
out="briefs/$(date +%F).md"
VOICE=off claude -p "$(cat scripts/morning-brief-prompt.md)" --output-format text \
  --allowedTools "mcp__claude_ai_Google_Calendar,mcp__claude_ai_Gmail__search_threads,mcp__claude_ai_Gmail__get_thread,mcp__claude_ai_Asana__get_my_tasks,mcp__claude_ai_Asana__get_task,mcp__claude_ai_Asana__get_task_stories,mcp__claude_ai_Wispr_Flow,ToolSearch,Read" \
  > "$out" 2>> briefs/errors.log
if [ -s "$out" ]; then
  SPEAK_MAX_CHARS="${SPEAK_MAX_CHARS:-1500}" scripts/speak.sh < "$out"
else
  printf '%s brief came back empty\n' "$(date '+%F %T')" >> briefs/errors.log
fi
