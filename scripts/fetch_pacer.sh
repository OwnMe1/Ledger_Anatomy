#!/usr/bin/env bash
# Fetch a PACER document through the free CourtListener RECAP archive.
# Usage: scripts/fetch_pacer.sh <pacer_case_id> <doc_number> <out.pdf>
# Example: scripts/fetch_pacer.sh 1985783 77 public/documents/synapse-collapse/bankruptcy_docket_cover.pdf
set -euo pipefail
if [ "$#" -ne 3 ]; then
  echo "Usage: $0 <pacer_case_id> <doc_number> <out.pdf>" >&2
  exit 1
fi
CASE_ID="$1"; DOC="$2"; OUT="$3"
mkdir -p "$(dirname "$OUT")"
URL="https://storage.courtlistener.com/recap/gov.uscourts.cacb.${CASE_ID}/gov.uscourts.cacb.${CASE_ID}.${DOC}.0.pdf"
echo "GET $URL"
curl -fsSL --max-time 180 -A "Mozilla/5.0 (LedgerAnatomy research; +https://courtlistener.com)" -o "$OUT" "$URL"
file "$OUT"
