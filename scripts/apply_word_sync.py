#!/usr/bin/env python3
"""Derive transition_event_sec (tsec) from ASR word timings.

The authoring brief has no tsec. Per AGENTS, when tsec is absent it is derived
from the event/ASR after ASR is available. This script matches each frame's
transition_word against the word timings in <episode>_words.json, writes a
synced .lines with tsec=<local_start>, and a gate report.

Numeric ASR normalization: Whisper collapses "eight hundred eighty one million
dollars" to "$881 million" and drops "dollars"; for money/year words we fall
back to the money token (numeric_proxy), not a brief rewrite.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
META_IDX = 12
WORD_IDX = 11

# ASR-gap fallback: base returned an empty segment for f075; targeted small.en
# found "billion." at 3.0 s in public/episode/voice/f075.wav.
TARGETED = {"f075": {"word": "billion.", "local_start": 3.0}}


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def match(target: str, words: list[dict]):
    nt = norm(target)
    for w in words:
        if norm(w["word"]) == nt:
            return w, "exact"
    money = [w for w in words if w["word"].startswith("$") or re.search(r"million|billion|thousand", w["word"], re.I)]
    if nt in {"dollars", "dollar", "million", "billion", "thousand"} and money:
        for w in money:
            if "million" in w["word"].lower():
                return w, "numeric_proxy"
        return money[-1], "numeric_proxy"
    if len(nt) > 3:
        for w in words:
            nw = norm(w["word"])
            if nt in nw or nw in nt:
                return w, "near"
    num_words = {"one","two","three","four","five","six","seven","eight","nine","ten",
                 "eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen",
                 "eighteen","nineteen","twenty","thirty","forty","fifty","sixty",
                 "seventy","eighty","ninety","hundred","thousand","million","billion",
                 "percent","dollars","dollar"}
    if nt in num_words:
        nums = [w for w in words if re.search(r"[\d$%]", w["word"])]
        if nums:
            return nums[-1], "numeric_proxy"
    return None, "not_found"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--brief", default=str(ROOT / "briefs" / "hsbc-sinaloa.v32.lines"))
    ap.add_argument("--words", default=str(ROOT / "public" / "audio_bank" / "hsbc-sinaloa.v32_words.json"))
    ap.add_argument("--out", default=str(ROOT / "briefs" / "hsbc-sinaloa.v32.synced.lines"))
    ap.add_argument("--report", default=str(ROOT / "reports" / "hsbc-sinaloa" / "word_sync_v32.json"))
    args = ap.parse_args()

    words_doc = json.loads(Path(args.words).read_text(encoding="utf-8"))
    scenes = words_doc.get("scenes") or {}
    lines = Path(args.brief).read_text(encoding="utf-8").splitlines()
    out = []
    rows = []
    for ln in lines:
        s = ln.strip()
        if not (s.startswith("f") and "|" in s and s.split("|")[0].strip().startswith("f")):
            out.append(ln)
            continue
        cells = s.split("|")
        fid = cells[0].strip()
        target = cells[WORD_IDX].strip()
        if not target or target == "-":
            rows.append({"id": fid, "word": None, "status": "no_word"})
            out.append(ln)
            continue
        ws = (scenes.get(fid) or {}).get("words") or []
        if not ws and fid in TARGETED:
            w, status = TARGETED[fid], "targeted_asr"
        else:
            w, status = match(target, ws)
        if w:
            tsec = round(float(w["local_start"]), 3)
            meta = cells[META_IDX].strip()
            meta = re.sub(r"(^|;)tsec=[^;]*", r"\1", meta).strip(";")
            if meta in ("", "-"):
                meta = f"tsec={tsec}"
            else:
                meta = f"{meta};tsec={tsec}"
            cells[META_IDX] = f" {meta} "
            rows.append({"id": fid, "word": target, "matched": w["word"], "tsec": tsec,
                         "word_sec": round(float(w["local_start"]), 3), "status": status})
            out.append("|".join(cells))
        else:
            rows.append({"id": fid, "word": target, "status": "not_found"})
            out.append(ln)

    Path(args.out).write_text("\n".join(out) + "\n", encoding="utf-8")
    counts = {}
    for r in rows:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    report = {
        "brief": str(args.brief), "words": str(args.words), "synced": str(args.out),
        "checks": sum(1 for r in rows if r["status"] not in ("no_word",)),
        "status_counts": counts,
        "status": "pass" if counts.get("not_found", 0) == 0 else "block",
        "rows": rows,
    }
    Path(args.report).parent.mkdir(parents=True, exist_ok=True)
    Path(args.report).write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("checks", "status_counts", "status")}, ensure_ascii=False, indent=2))
    return 0 if report["status"] == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
