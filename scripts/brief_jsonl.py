#!/usr/bin/env python3
"""Load a v3.2 brief from JSONL (header + one frame per line) or legacy JSON.

JSONL rules:
  - first non-empty line is a header object with "type": "header"
  - every other non-empty line is one frame object
  - quotes inside text use «ёлочки», never ASCII double quotes
  - events are separated by ";", effects are tagged "fx:"

A frame may carry exact `from`/`to` seconds, or `time` (M:SS) plus
`duration`/`dur`; the loader derives `from`/`to` so the pipeline always sees
exact seconds. Legacy `.json` briefs with a `frames` array load unchanged.
BRIEF_LINES v1 (`.lines`/`.txt` with `[COLUMNS]`) is parsed by
brief_lines.py. `.blocks` files (BRIEF_BLOCKS v1) and any `.txt`/unknown
file whose first meaningful line is `[HEADER]`/`[FRAME ...]` are parsed by
brief_blocks.py.

CLI:
  python scripts/brief_jsonl.py <brief.lines|brief.blocks|brief.txt|brief.jsonl|brief.json>
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

TIME_RE = re.compile(r"^\s*(\d+):(\d+(?:\.\d+)?)\s*$")
JSONL_SUFFIXES = {".jsonl", ".ndjson"}
BLOCK_SUFFIXES = {".blocks", ".bblocks"}
LINE_SUFFIXES = {".lines", ".tsv"}


class BriefFormatError(ValueError):
    pass


def _seconds(value) -> float:
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).strip()
    match = TIME_RE.match(text)
    if match:
        return int(match.group(1)) * 60 + float(match.group(2))
    try:
        return float(text)
    except ValueError as exc:
        raise BriefFormatError(f"bad time {value!r}") from exc


def _normalize_frame(frame: dict) -> dict:
    out = dict(frame)
    if "from" not in out:
        if "time" in out:
            out["from"] = _seconds(out["time"])
        else:
            raise BriefFormatError(f"frame {out.get('id')!r}: missing from/time")
    else:
        out["from"] = _seconds(out["from"])

    if "to" not in out:
        duration = out.get("duration", out.get("dur"))
        if duration is None:
            raise BriefFormatError(
                f"frame {out.get('id')!r}: missing to/duration"
            )
        out["to"] = out["from"] + float(duration)
    else:
        out["to"] = _seconds(out["to"])

    if out["to"] < out["from"]:
        raise BriefFormatError(f"frame {out.get('id')!r}: to < from")
    return out


def _is_header(obj: dict) -> bool:
    if obj.get("type") == "header":
        return True
    return "id" not in obj and "from" not in obj and "time" not in obj


def load_lines(path: Path) -> tuple[dict, list[dict]]:
    header: dict = {}
    frames: list[dict] = []
    text = Path(path).read_text(encoding="utf-8")
    for line_no, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#") or line.startswith("//"):
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as exc:
            raise BriefFormatError(f"{path}:{line_no}: invalid JSON: {exc}") from exc
        if not isinstance(obj, dict):
            raise BriefFormatError(f"{path}:{line_no}: each line must be a JSON object")
        if _is_header(obj):
            header.update({k: v for k, v in obj.items() if k != "type"})
        else:
            frames.append(_normalize_frame(obj))
    return header, frames


def _finish(out: dict, path: Path) -> dict:
    frames = out.get("frames")
    if not isinstance(frames, list) or not frames:
        raise BriefFormatError(f"{path}: no frames found")
    out["frames"] = [_normalize_frame(frame) for frame in frames]
    if not out.get("duration"):
        out["duration"] = max(frame["to"] for frame in out["frames"])
    return out


def load_brief(path) -> dict:
    path = Path(path)
    if path.suffix.lower() in LINE_SUFFIXES:
        from brief_lines import parse_lines

        return parse_lines(path)
    if path.suffix.lower() in BLOCK_SUFFIXES:
        from brief_blocks import parse_blocks

        return parse_blocks(path)
    if path.suffix.lower() in JSONL_SUFFIXES:
        header, frames = load_lines(path)
        header["frames"] = frames
        return _finish(header, path)

    text = path.read_text(encoding="utf-8")
    meaningful = [
        line.strip() for line in text.splitlines()
        if line.strip() and not line.strip().startswith(("#", "//"))
    ]
    first = meaningful[0] if meaningful else ""

    # Content sniffing for .txt: [COLUMNS] before any [FRAME] means LINES.
    head = meaningful[:60]
    if (
        any(line.startswith("[COLUMNS]") for line in head)
        and not any(line.startswith("[FRAME") for line in head)
    ):
        from brief_lines import parse_lines

        return parse_lines(path)
    if first.startswith("[HEADER]") or first.startswith("[FRAME"):
        from brief_blocks import parse_blocks

        return parse_blocks(path)

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = None

    if isinstance(data, dict):
        return _finish(data, path)
    if isinstance(data, list):
        header: dict = {}
        frames: list[dict] = []
        for obj in data:
            if not isinstance(obj, dict):
                raise BriefFormatError(f"{path}: array items must be JSON objects")
            if _is_header(obj):
                header.update({k: v for k, v in obj.items() if k != "type"})
            else:
                frames.append(obj)
        header["frames"] = frames
        return _finish(header, path)

    header, frames = load_lines(path)
    header["frames"] = frames
    return _finish(header, path)


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("usage: brief_jsonl.py <brief.jsonl|brief.json>", file=sys.stderr)
        return 2
    try:
        data = load_brief(argv[1])
    except BriefFormatError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(data, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
