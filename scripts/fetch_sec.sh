#!/usr/bin/env bash
# Fetch SEC EDGAR filings metadata/documents for a CIK or ticker.
# Usage: scripts/fetch_sec.sh <cik-or-ticker> <form-type> [out-dir]
set -euo pipefail
if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <cik-or-ticker> <form-type> [out-dir]" >&2
  exit 1
fi
KEY="$1"; FORM="$2"; OUT="${3:-public/documents/sec}"
mkdir -p "$OUT"
UA="LedgerAnatomy research contact@example.com"
if [[ "$KEY" =~ ^[0-9]+$ ]]; then
  CIK=$(printf '%010d' "$KEY")
else
  CIK=$(curl -fsSL -A "$UA" "https://www.sec.gov/files/company_tickers.json" \
    | python3 -c "import sys,json; k=sys.argv[1].upper(); d=json.load(sys.stdin); print(next('%010d'%v['cik_str'] for v in d.values() if v['ticker']==k))" "$KEY")
fi
curl -fsSL -A "$UA" "https://data.sec.gov/submissions/CIK${CIK}.json" -o "$OUT/CIK${CIK}.json"
python3 - "$OUT/CIK${CIK}.json" "$FORM" <<'PY'
import json,sys
d=json.load(open(sys.argv[1])); form=sys.argv[2].upper()
r=d.get('filings',{}).get('recent',{})
for i,f in enumerate(r.get('form',[])):
    if f.upper()==form:
        print(r['accessionNumber'][i], r['filingDate'][i], r['primaryDocument'][i])
PY
