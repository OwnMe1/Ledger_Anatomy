#!/usr/bin/env bash
# Download a regulator PDF/page with a browser-like UA.
# Usage: scripts/fetch_regulator.sh <url> <out-file>
set -euo pipefail
if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <url> <out-file>" >&2
  exit 1
fi
mkdir -p "$(dirname "$2")"
curl -fsSL --max-time 180 --compressed \
  -H "Accept: application/pdf,text/html,*/*" \
  -H "Accept-Language: en-US,en;q=0.9" \
  -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" \
  -o "$2" "$1"
file "$2"
