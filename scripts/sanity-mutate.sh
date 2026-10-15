#!/usr/bin/env bash
# Post a Sanity mutations file to the HiddenGem site's production dataset.
# Usage: scripts/sanity-mutate.sh <mutations.json>
# The write token is read from the site's .env.local and never printed.
set -euo pipefail
f="${1:?usage: sanity-mutate.sh <mutations.json>}"
env_file="$HOME/Documents/HiddenGem 💎/hiddengem-media/.env.local"
token="$(grep '^SANITY_API_WRITE_TOKEN=' "$env_file" | cut -d= -f2- | tr -d "\"'")"
curl -s -X POST -H "Authorization: Bearer $token" -H 'content-type: application/json' \
  --data @"$f" "https://dih0a79i.api.sanity.io/v2025-01-01/data/mutate/production" |
  python3 -I -c "import json,sys; r=json.load(sys.stdin); print(r.get('error') or 'ok: %d documents changed' % len(r.get('results', [])))"
