#!/usr/bin/env python3
"""BRIEF_BLOCKS v1: authoring format -> normalized brief / JSONL.

One frame is one [FRAME id] block; fields are `key: value` lines.
JSONL stays the canonical build input, so this module converts blocks to the
same dict shape as brief_jsonl.load_brief and can emit JSONL directly.

CLI:
  python scripts/brief_blocks.py brief.blocks > brief.jsonl
  python scripts/brief_blocks.py brief.blocks --json
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brief_jsonl as bj  # noqa: E402

BLOCK_SUFFIXES = {".blocks", ".bblocks"}
HEADER_RE = re.compile(r"^\[HEADER\]$", re.IGNORECASE)
FRAME_RE = re.compile(r"^\[FRAME\s+([A-Za-z0-9_.-]+)\]$")
BOOL_TRUE = {"1", "true", "yes", "y", "on"}
BOOL_FALSE = {"0", "false", "no", "n", "off"}
MUSIC_MARKS = {"BED", "DUCK", "SILENT"}
CARD_TYPES = {"card", "вердикт-карточка"}

HEADER_KEYS = {
    "schema_version", "title", "theme", "episode_number", "pillar",
    "duration", "fps", "host_voice", "host_speed",
    "system_voice", "system_speed", "haymaker",
}
FRAME_KEYS = {
    "time", "duration", "from", "to", "type", "block_id", "role", "music",
    "content_events", "event", "voice", "transition", "transition_word",
    "transition_event_sec", "claim_severity", "claim_crop_readable",
    "hud_agency", "hud_case_number", "card_kind", "voice_name",
    "voice_speed", "silence_before", "silence_after",
}


def _as_bool(value: str, ctx: str) -> bool:
    text = str(value).strip().lower()
    if text in BOOL_TRUE:
        return True
    if text in BOOL_FALSE:
        return False
    raise bj.BriefFormatError(f"{ctx}: expected true/false, got {value!r}")


def _as_int(value: str, ctx: str) -> int:
    try:
        return int(str(value).strip())
    except ValueError as exc:
        raise bj.BriefFormatError(f"{ctx}: expected int, got {value!r}") from exc


def _as_float(value: str, ctx: str) -> float:
    try:
        return float(str(value).strip())
    except ValueError as exc:
        raise bj.BriefFormatError(f"{ctx}: expected number, got {value!r}") from exc


def _split_kv(line: str, ctx: str) -> tuple[str, str]:
    if ":" not in line:
        raise bj.BriefFormatError(f"{ctx}: expected 'key: value', got {line!r}")
    key, value = line.split(":", 1)
    key = key.strip()
    value = value.strip()
    if not key:
        raise bj.BriefFormatError(f"{ctx}: empty key")
    return key, value


def _build_header(raw: dict, ctx: str) -> dict:
    header: dict = {}
    for key in ("schema_version", "title", "theme", "episode_number", "pillar", "haymaker"):
        if key in raw:
            header[key] = raw[key]
    header.setdefault("schema_version", "v3.2")
    if "title" not in header and "theme" in header:
        header["title"] = header["theme"]
    if "duration" in raw:
        header["duration"] = _as_float(raw["duration"], f"{ctx}.duration")
    if "fps" in raw:
        header["fps"] = _as_int(raw["fps"], f"{ctx}.fps")

    host_voice = raw.get("host_voice", "am_fenrir")
    host_speed = _as_float(raw.get("host_speed", "1.31"), f"{ctx}.host_speed")
    system_voice = raw.get("system_voice", "af_bella")
    system_speed = _as_float(raw.get("system_speed", "1.00"), f"{ctx}.system_speed")
    header["host_voice"] = host_voice
    header["host_speed"] = host_speed
    header["system_voice"] = system_voice
    header["system_speed"] = system_speed
    header["voices"] = {
        "host": {"voice": host_voice, "speed": host_speed},
        "system": {"voice": system_voice, "speed": system_speed},
    }
    return header


def _build_frame(frame_id: str, raw: dict, ctx: str, header: dict) -> dict:
    out: dict = {"id": frame_id}

    if "from" in raw or "to" in raw:
        if "from" not in raw or "to" not in raw:
            raise bj.BriefFormatError(f"{ctx}: from/to must be given together")
        out["from"] = bj._seconds(raw["from"])
        out["to"] = bj._seconds(raw["to"])
    else:
        if "time" not in raw:
            raise bj.BriefFormatError(f"{ctx}: missing time (or from/to)")
        out["from"] = bj._seconds(raw["time"])
        if "duration" not in raw:
            raise bj.BriefFormatError(f"{ctx}: missing duration")
        out["to"] = out["from"] + _as_float(raw["duration"], f"{ctx}.duration")
    if out["to"] <= out["from"]:
        raise bj.BriefFormatError(f"{ctx}: to must be greater than from")

    for key in ("type", "block_id", "role", "event"):
        if not raw.get(key):
            raise bj.BriefFormatError(f"{ctx}: missing {key}")
        out[key] = raw[key]

    music = str(raw.get("music", "BED")).strip().upper()
    if music not in MUSIC_MARKS:
        raise bj.BriefFormatError(f"{ctx}: music must be BED/DUCK/SILENT, got {music!r}")
    out["music"] = music

    if "content_events" in raw:
        out["content_events"] = _as_int(raw["content_events"], f"{ctx}.content_events")
    for key in ("transition", "transition_word"):
        if key in raw:
            out[key] = raw[key]
    if "transition_event_sec" in raw:
        out["transition_event_sec"] = _as_float(
            raw["transition_event_sec"], f"{ctx}.transition_event_sec"
        )

    is_verdict = (
        str(out["type"]).strip().lower() in CARD_TYPES
        or str(raw.get("card_kind", "")).strip().lower() == "verdict"
    )
    voice_text = raw.get("voice")
    if voice_text:
        voice_name = raw.get("voice_name") or (
            header["system_voice"] if is_verdict else header["host_voice"]
        )
        if "voice_speed" in raw:
            voice_speed = _as_float(raw["voice_speed"], f"{ctx}.voice_speed")
        else:
            voice_speed = (
                header["system_speed"] if is_verdict else header["host_speed"]
            )
        voice = {
            "text": voice_text,
            "voice": voice_name,
            "speed": float(voice_speed),
        }
        if "silence_before" in raw:
            voice["silence_before"] = _as_float(raw["silence_before"], f"{ctx}.silence_before")
        if "silence_after" in raw:
            voice["silence_after"] = _as_float(raw["silence_after"], f"{ctx}.silence_after")
        out["voice"] = voice

    claim_keys = {"claim_severity", "claim_crop_readable", "hud_agency", "hud_case_number"}
    if claim_keys & set(raw):
        out["claim"] = {
            "severity": raw.get("claim_severity", "sharp"),
            "crop_readable": _as_bool(
                raw.get("claim_crop_readable", "false"), f"{ctx}.claim_crop_readable"
            ),
            "hud": {
                "agency": raw.get("hud_agency", ""),
                "case_number": raw.get("hud_case_number", ""),
            },
        }

    if "card_kind" in raw:
        out["card"] = {"kind": raw["card_kind"]}
    elif is_verdict:
        out["card"] = {"kind": "verdict"}

    return out


def parse_blocks(path) -> dict:
    path = Path(path)
    header: dict = {}
    frames: list[dict] = []
    header_seen = False
    current: dict | None = None
    current_kind: str | None = None
    current_id: str | None = None
    current_start = 0

    def ctx() -> str:
        if current_kind == "header":
            return f"{path}:{current_start} [HEADER]"
        return f"{path}:{current_start} [FRAME {current_id}]"

    def finalize() -> None:
        nonlocal current, current_kind, current_id, current_start, header_seen, header
        if current is None:
            return
        if current_kind == "header":
            if header_seen:
                raise bj.BriefFormatError(f"{ctx()}: only one [HEADER] block is allowed")
            header = _build_header(current, ctx())
            header_seen = True
        else:
            frames.append(_build_frame(current_id, current, ctx(), header))
        current = None
        current_kind = None
        current_id = None

    text = path.read_text(encoding="utf-8")
    for line_no, raw_line in enumerate(text.splitlines(), 1):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("["):
            finalize()
            if HEADER_RE.match(line):
                current = {}
                current_kind = "header"
                current_start = line_no
            else:
                match = FRAME_RE.match(line)
                if not match:
                    raise bj.BriefFormatError(
                        f"{path}:{line_no}: invalid block header {line!r}"
                    )
                if not header_seen:
                    raise bj.BriefFormatError(
                        f"{path}:{line_no}: [HEADER] must come before [FRAME]"
                    )
                current = {}
                current_kind = "frame"
                current_id = match.group(1)
                current_start = line_no
            continue

        if current is None:
            raise bj.BriefFormatError(f"{path}:{line_no}: content outside a block")
        key, value = _split_kv(line, f"{path}:{line_no}")
        allowed = HEADER_KEYS if current_kind == "header" else FRAME_KEYS
        if key not in allowed:
            raise bj.BriefFormatError(f"{path}:{line_no}: unknown field {key!r}")
        if key in current:
            raise bj.BriefFormatError(f"{path}:{line_no}: duplicate field {key!r}")
        current[key] = value

    finalize()
    if not header_seen:
        raise bj.BriefFormatError(f"{path}: missing [HEADER] block")
    if not frames:
        raise bj.BriefFormatError(f"{path}: no [FRAME] blocks found")

    header["frames"] = frames
    if not header.get("duration"):
        header["duration"] = max(frame["to"] for frame in frames)
    return header


def to_jsonl(data: dict) -> str:
    header = {key: value for key, value in data.items() if key != "frames"}
    header["type"] = "header"
    lines = [json.dumps(header, ensure_ascii=False)]
    lines.extend(json.dumps(frame, ensure_ascii=False) for frame in data["frames"])
    return "\n".join(lines) + "\n"


def to_json(data: dict) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="BRIEF_BLOCKS v1 -> JSONL")
    parser.add_argument("blocks", help="*.blocks authoring file")
    parser.add_argument("--json", action="store_true", help="pretty JSON instead of JSONL")
    parser.add_argument("--out", default=None, help="write to a file instead of stdout")
    args = parser.parse_args(argv)

    try:
        data = parse_blocks(args.blocks)
    except bj.BriefFormatError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    text = to_json(data) if args.json else to_jsonl(data)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
