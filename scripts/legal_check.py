#!/usr/bin/env python3
"""Lexical legal gate for Ledger Anatomy.

Scans narration text for un-attributed accusations. Non-blocking by design:
the report must be reviewed manually before render. Exit code 0 unless
--strict is passed and a blocking flag is found.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

FORBIDDEN = [
    r"\bstole\b", r"\bstolen\b", r"\bsteal(?:s|ing)?\b", r"\btheft\b",
    r"\bfraud(?:ulent|ster|sters)?\b", r"\bscam(?:med|s|mer)?\b",
    r"\bpyramid scheme\b", r"\bcriminal(?:s|ly)?\b", r"\bponzi\b",
]
ATTRIBUTION = [
    r"\baccording to\b", r"\balleg(?:e|ed|es|ation|ations)\b",
    r"\bcomplaint\b", r"\blawsuit\b", r"\bfiling\b", r"\breport(?:ed|s)?\b",
    r"\bdenie(?:s|d)\b", r"\bdeny\b", r"\bclaims?\b", r"\bsays?\b",
    r"\bper the\b", r"\btrustee\b", r"\bCFPB\b", r"\bSEC\b", r"\bFTC\b",
    r"\bDOJ\b", r"\bprosecutors?\b", r"\bofficial\b", r"\bstatement\b",
    r"\bcharged\b", r"\bsued\b",
]
DENIAL = [r"\bdenies\b", r"\bdenied\b", r"\bdeny\b", r"\bdisputes?\b", r"\bno evidence\b"]

SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+|\n+")

def load_sentences(paths, inline):
    chunks = list(inline)
    for p in paths:
        chunks.append(Path(p).read_text(encoding="utf-8"))
    text = "\n".join(chunks)
    return [s.strip() for s in SENTENCE_SPLIT.split(text) if s.strip()]

def scan(sentences):
    rows = []
    for s in sentences:
        hits = [p for p in FORBIDDEN if re.search(p, s, re.I)]
        if not hits:
            continue
        attributed = any(re.search(p, s, re.I) for p in ATTRIBUTION)
        is_denial = any(re.search(p, s, re.I) for p in DENIAL)
        status = "attributed" if attributed else ("denial" if is_denial else "FLAG")
        rows.append((status, s, hits))
    return rows

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="*", help="text/voice files to scan")
    ap.add_argument("--text", action="append", default=[], help="inline narration line")
    ap.add_argument("--manifest", help="shot-list JSON with scenes[].voice_text")
    ap.add_argument("--out", default="out/legal_check_report.txt")
    ap.add_argument("--strict", action="store_true")
    args = ap.parse_args()

    inline = list(args.text)
    if args.manifest:
        data = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
        for scene in data.get("scenes", []):
            if scene.get("voice_text"):
                inline.append(scene["voice_text"])
    sentences = load_sentences(args.files, inline)
    rows = scan(sentences)

    lines = []
    lines.append("LEDGER ANATOMY - LEXICAL LEGAL GATE")
    lines.append(f"sentences scanned: {len(sentences)}")
    lines.append(f"flagged: {sum(1 for r in rows if r[0] == 'FLAG')}")
    lines.append("")
    if not rows:
        lines.append("No forbidden constructions found.")
    for status, sentence, hits in rows:
        lines.append(f"[{status}] {sentence}")
        lines.append(f"    terms: {', '.join(hits)}")
    lines.append("")
    lines.append("Notes: non-blocking report. Manual review required. "
                 "This lexical scan only flags un-attributed forbidden terms; "
                 "attribution and HUD sources are checked by the build's visual gate.")

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))

    if args.strict and any(r[0] == "FLAG" for r in rows):
        return 2
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
