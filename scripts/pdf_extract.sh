#!/usr/bin/env bash
# Extract text, render a page, or locate a quote in a PDF.
# Usage:
#   scripts/pdf_extract.sh text   <pdf> [out.txt]
#   scripts/pdf_extract.sh render <pdf> <page> <out.png> [zoom]
#   scripts/pdf_extract.sh find   <pdf> <page> "<quote>"
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PY="$ROOT/.venv-doc/bin/python"
[ -x "$PY" ] || PY="python3"
MODE="${1:-}"; PDF="${2:-}"
case "$MODE" in
  text) "$PY" - "$PDF" "${3:-}" <<'PY'
import sys,pymupdf
d=pymupdf.open(sys.argv[1]); t="\n".join(p.get_text() for p in d)
if len(sys.argv)>2 and sys.argv[2]: open(sys.argv[2],'w').write(t)
else: print(t)
PY
  ;;
  render) "$PY" - "$PDF" "$3" "$4" "${5:-3}" <<'PY'
import sys,pymupdf
d=pymupdf.open(sys.argv[1]); p=d[int(sys.argv[2])]
pix=p.get_pixmap(matrix=pymupdf.Matrix(float(sys.argv[4]),float(sys.argv[4])))
pix.save(sys.argv[3]); print(sys.argv[3],pix.width,pix.height)
PY
  ;;
  find) "$PY" - "$PDF" "$3" "$4" <<'PY'
import sys,pymupdf
d=pymupdf.open(sys.argv[1]); p=d[int(sys.argv[2])]
for r in p.search_for(sys.argv[3]): print(tuple(round(v,2) for v in r))
PY
  ;;
  *) echo "Usage: $0 {text|render|find} ..." >&2; exit 1;;
esac
