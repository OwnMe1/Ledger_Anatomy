#!/usr/bin/env python3
"""Validate public/audio_bank/audio_routing.json against the v3.0 contract.

Checks:
  1. schema_version == "v3.0"
  2. release_islands empty or absent
  3. music_markers.SILENT.max_duration_sec <= 1.5
  4. every track in roles_to_tracks exists in catalog.json
  5. every sfx_allowed is a preset in synth_bed.py KINDS
  6. sfx_allowed does not intersect sfx_forbidden
  7. every poles_restrictions key is an existing bgm id
Exit code 1 on any violation.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTING = ROOT / "public" / "audio_bank" / "audio_routing.json"
CATALOG = ROOT / "public" / "audio_bank" / "catalog.json"
SYNTH = ROOT / "scripts" / "synth_bed.py"


def load_json(path: Path):
    return json.loads(Path(path).read_text())


def synth_kinds() -> set[str]:
    try:
        sys.path.insert(0, str(ROOT / "scripts"))
        import synth_bed  # type: ignore

        return set(synth_bed.KINDS)
    except Exception:
        text = SYNTH.read_text()
        match = re.search(r"KINDS\s*=\s*\{(.*?)\n\}", text, re.S)
        if not match:
            return set()
        return set(re.findall(r'"([a-z0-9_]+)"\s*:', match.group(1)))


def main() -> int:
    errors: list[str] = []

    if not ROUTING.exists():
        print(f"FAIL: missing {ROUTING}")
        return 1

    routing = load_json(ROUTING)
    catalog = load_json(CATALOG)
    bgm_ids = {
        e.get("id")
        for e in catalog.get("entries", [])
        if str(e.get("id", "")).startswith("bgm")
    }
    kinds = synth_kinds()

    if routing.get("schema_version") != "v3.0":
        errors.append(
            f"schema_version must be 'v3.0' (got {routing.get('schema_version')!r})"
        )

    islands = routing.get("release_islands", [])
    if islands:
        errors.append(f"release_islands must be empty/absent (got {len(islands)})")

    silent = (routing.get("music_markers") or {}).get("SILENT") or {}
    max_silent = silent.get("max_duration_sec")
    if max_silent is None:
        errors.append("music_markers.SILENT.max_duration_sec is missing")
    elif float(max_silent) > 1.5:
        errors.append(
            f"music_markers.SILENT.max_duration_sec must be <= 1.5 (got {max_silent})"
        )

    roles = routing.get("roles_to_tracks") or {}
    for role, tracks in roles.items():
        for track in tracks:
            if track not in bgm_ids:
                errors.append(
                    f"roles_to_tracks[{role!r}] references unknown bgm id {track!r}"
                )

    allowed = routing.get("sfx_allowed") or []
    for name in allowed:
        if name not in kinds:
            errors.append(f"sfx_allowed {name!r} is not a preset in synth_bed.KINDS")

    forbidden = set(routing.get("sfx_forbidden") or [])
    overlap = sorted(set(allowed) & forbidden)
    if overlap:
        errors.append(f"sfx_allowed overlaps sfx_forbidden: {overlap}")

    for bgm in (routing.get("poles_restrictions") or {}):
        if bgm not in bgm_ids:
            errors.append(f"poles_restrictions references unknown bgm id {bgm!r}")

    if errors:
        print("FAIL: audio_routing.json")
        for err in errors:
            print(f"  - {err}")
        return 1

    print("OK: audio_routing.json v3.0 valid")
    print(
        f"  bgm_tracks={len(bgm_ids)} roles={len(roles)} "
        f"sfx_allowed={len(allowed)} silent_max={max_silent}s"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
