#!/bin/zsh
# Start the HGM screen (npm run dev on 127.0.0.1:2222) and its Cloudflare tunnel at login, as two LaunchAgents this
# script writes. Run from your own terminal, no sudo; install is safe to run again:
#   scripts/login-services.sh install
#   scripts/login-services.sh uninstall
#   scripts/login-services.sh status
# See README.md "Remote access".
set -e

SCREEN_DIR="$(cd "$(dirname "$0")/.." && pwd)"
AGENTS=~/Library/LaunchAgents
DOMAIN="gui/$(id -u)"
NPM="$(command -v npm)"
CLOUDFLARED="$(command -v cloudflared)"
# `cloudflared service install` writes this agent, but it runs bare `cloudflared`, which current versions refuse
# ("use `cloudflared tunnel run`"). The tunnel gets its own agent below and this one is removed.
CF_AGENT=$AGENTS/com.cloudflare.cloudflared.plist

status() {
  echo "--- launchd"
  launchctl list | grep -E 'cloudflare|com\.hgm\.' || echo "(nothing loaded)"
  echo "--- port 2222"
  lsof -nP -iTCP:2222 -sTCP:LISTEN || echo "(nothing listening)"
  echo "--- tunnel processes"
  pgrep -fl cloudflared || echo "(not running)"
}

# agent <label> <log> <program> [args...]: a LaunchAgent that starts at login and restarts when it stops. The server
# spawns claude (~/.local/bin), and claude spawns uvx and gh, so both get this shell's whole PATH.
agent() {
  local label=$1 log=$2 args="" a
  shift 2
  for a in "$@"; do args+="<string>$a</string>"; done
  cat > "$AGENTS/$label.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array>$args</array>
  <key>WorkingDirectory</key><string>$SCREEN_DIR</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>$PATH</string>
    <key>HOME</key><string>$HOME</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$log</string>
  <key>StandardErrorPath</key><string>$log</string>
</dict>
</plist>
EOF
  plutil -lint "$AGENTS/$label.plist"
}

# Stop both agents, cloudflared's own agent, and copies started by hand (a Claude session, or one orphaned from it).
stop_all() {
  launchctl bootout "$DOMAIN/com.hgm.screen" 2>/dev/null || true
  launchctl bootout "$DOMAIN/com.hgm.tunnel" 2>/dev/null || true
  [ -f "$CF_AGENT" ] && cloudflared service uninstall || true
  pkill -f 'next dev -p 2222' || true
  pkill -f 'cloudflared tunnel run hgm-screen' || true
  sleep 2
}

case "$1" in
  install)
    stop_all
    agent com.hgm.screen ~/Library/Logs/hgm-screen.log "$NPM" run dev
    agent com.hgm.tunnel ~/Library/Logs/hgm-tunnel.log "$CLOUDFLARED" tunnel --config "$HOME/.cloudflared/config.yml" run
    launchctl bootstrap "$DOMAIN" "$AGENTS/com.hgm.screen.plist"
    launchctl bootstrap "$DOMAIN" "$AGENTS/com.hgm.tunnel.plist"
    sleep 8
    status
    # The public address answers 302 (the Access login) even with the server down, so check each half itself.
    echo "--- local"
    curl -s -o /dev/null -m 60 -w "http://127.0.0.1:2222 -> %{http_code}\n" http://127.0.0.1:2222/ || echo "(no answer yet; see ~/Library/Logs/hgm-screen.log)"
    echo "--- tunnel"
    tail -n 30 ~/Library/Logs/hgm-tunnel.log | grep -q 'Registered tunnel connection' && echo "connected" || echo "(not connected yet; see ~/Library/Logs/hgm-tunnel.log)"
    ;;
  uninstall)
    stop_all
    rm -f "$AGENTS/com.hgm.screen.plist" "$AGENTS/com.hgm.tunnel.plist"
    status
    ;;
  status) status ;;
  *) echo "usage: $0 install|uninstall|status"; exit 1 ;;
esac
