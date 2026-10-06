#!/usr/bin/env bash
# Installs the launchd job that runs scripts/morning-brief.sh at 08:00 Monday to Friday.
# Run it yourself from a terminal. BRIEF_HOUR and BRIEF_MINUTE override the time. `--remove` uninstalls.
set -eu
label="media.hiddengem.assistant.brief"
plist="$HOME/Library/LaunchAgents/$label.plist"
root="$(cd "$(dirname "$0")/.." && pwd)"
uid="$(id -u)"
if [ "${1:-}" = "--remove" ]; then
  launchctl bootout "gui/$uid/$label" 2>/dev/null || true
  rm -f "$plist"; echo "removed $label"; exit 0
fi
hour="${BRIEF_HOUR:-8}"; minute="${BRIEF_MINUTE:-0}"
mkdir -p "$HOME/Library/LaunchAgents" "$root/briefs"
{
  cat <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$root/scripts/morning-brief.sh</string></array>
  <key>StartCalendarInterval</key><array>
PLIST
  for wd in 1 2 3 4 5; do
    printf '    <dict><key>Weekday</key><integer>%s</integer><key>Hour</key><integer>%s</integer><key>Minute</key><integer>%s</integer></dict>\n' "$wd" "$hour" "$minute"
  done
  cat <<PLIST
  </array>
  <key>StandardOutPath</key><string>$root/briefs/launchd.log</string>
  <key>StandardErrorPath</key><string>$root/briefs/launchd.log</string>
</dict></plist>
PLIST
} > "$plist"
plutil -lint "$plist" > /dev/null
launchctl bootout "gui/$uid/$label" 2>/dev/null || true
launchctl bootstrap "gui/$uid" "$plist"
echo "installed $label at $hour:$(printf '%02d' "$minute") Mon-Fri"
