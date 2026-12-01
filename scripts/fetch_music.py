#!/usr/bin/env python3
"""LEGACY preview fetcher for Freesound.

Concept v3.1 forbids external SFX: episode SFX must be synthesized locally
by scripts/synth_bed.py. Music must come from the seven approved bgm entries
in public/audio_bank/catalog.json. This tool is kept only for archive/preview
research and must not feed episode SFX.

Usage:
  FREESOUND_API_KEY=... scripts/fetch_music.py "paper rustle" --limit 5 --out public/audio_bank/freesound
If no key is set, exits 0 with guidance.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://freesound.org/apiv2/search/text/"
UA = {"User-Agent": "LedgerAnatomy/1.0"}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--limit", type=int, default=5)
    ap.add_argument("--out", default="public/audio_bank/freesound")
    ap.add_argument("--catalog", default="public/audio_bank/catalog.json")
    args = ap.parse_args()
    key = os.environ.get("FREESOUND_API_KEY")
    if not key:
        print("FREESOUND_API_KEY is not set. Local synthesis is the first priority "
              "(scripts/synth_bed.py). No download attempted.")
        return 0

    params = urllib.parse.urlencode({
        "query": args.query, "filter": 'license:"Creative Commons 0"',
        "fields": "id,name,duration,license,previews,username", "page_size": args.limit,
    })
    req = urllib.request.Request(f"{API}?{params}", headers={**UA, "Authorization": f"Token {key}"})
    data = json.loads(urllib.request.urlopen(req, timeout=60).read())
    outdir = Path(args.out); outdir.mkdir(parents=True, exist_ok=True)
    catalog_path = Path(args.catalog)
    catalog = json.loads(catalog_path.read_text()) if catalog_path.exists() else {"entries": []}
    for item in data.get("results", []):
        preview = item["previews"].get("preview-hq-mp3")
        if not preview:
            continue
        dst = outdir / f"fs_{item['id']}.mp3"
        urllib.request.urlretrieve(preview, dst)
        catalog.setdefault("entries", []).append({
            "id": f"fs_{item['id']}", "file": str(dst), "source": "freesound",
            "license": item.get("license"), "duration": item.get("duration"),
            "notes": f"{item.get('name')} by {item.get('username')}",
        })
        print("saved", dst)
    catalog_path.parent.mkdir(parents=True, exist_ok=True)
    catalog_path.write_text(json.dumps(catalog, indent=2) + "\n")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
