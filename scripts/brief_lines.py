#!/usr/bin/env python3
"""BRIEF_LINES v1: [HEADER] + [COLUMNS] + one pipe-delimited line per frame.

Format:
  [HEADER]
  schema_version: v3.2
  ...
  [COLUMNS]
  id | time | dur | type | block | role | music | events | event | voice | transition | word | meta
  f001 | 0:00 | 2.0 | type | b01 | act1_hook | BED | 2 | ... | ... | ... | ... | -

Rules:
  - `|` is the delimiter; a literal `|` inside a value is forbidden.
  - `event` is one cell, events separated by `;`, effects tagged `fx:`.
  - empty optional field is `-`.
  - `time` (M:SS) + `dur`; from/to are derived.
  - `meta` is `key=value` pairs separated by `;`.
JSONL stays the canonical build input; this module emits it.

CLI:
  python scripts/brief_lines.py brief.lines > brief.jsonl
  python scripts/brief_lines.py brief.lines --json
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brief_jsonl as bj  # noqa: E402

LINE_SUFFIXES = {".lines", ".tsv"}
HEADER_KEYS = {
    "schema_version", "title", "theme", "episode_number", "pillar",
    "duration", "fps", "host_voice", "host_speed",
    "system_voice", "system_speed", "haymaker",
}
COLUMNS = [
    "id", "time", "dur", "type", "block", "role", "music", "events",
    "event", "voice", "transition", "word", "meta",
]
MUSIC_MARKS = {"BED", "DUCK", "SILENT"}
CARD_TYPES = {"card", "вердикт-карточка"}
META_KEYS = {"tsec", "sev", "crop", "agency", "case", "card", "sb", "sa", "vname", "vspeed"}
BOOL_TRUE = {"1", "true", "yes", "y", "on"}
BOOL_FALSE = {"0", "false", "no", "n", "off"}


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


def _parse_columns(text: str, ctx: str) -> list[str]:
    names = [name.strip() for name in text.split("|")]
    if any(not name for name in names):
        raise bj.BriefFormatError(f"{ctx}: empty column name")
    if len(names) != len(set(names)):
        raise bj.BriefFormatError(f"{ctx}: duplicate column name")
    missing = [name for name in COLUMNS if name not in names]
    unknown = [name for name in names if name not in COLUMNS]
    if missing or unknown:
        details = []
        if missing:
            details.append(f"missing {missing}")
        if unknown:
            details.append(f"unknown {unknown}")
        raise bj.BriefFormatError(f"{ctx}: " + "; ".join(details))
    return names


def _parse_meta(text: str, ctx: str) -> dict:
    if text in ("", "-"):
        return {}
    meta: dict = {}
    for part in text.split(";"):
        item = part.strip()
        if not item:
            continue
        if "=" not in item:
            raise bj.BriefFormatError(f"{ctx}: meta item without '=': {item!r}")
        key, value = item.split("=", 1)
        key = key.strip()
        value = value.strip()
        if key not in META_KEYS:
            raise bj.BriefFormatError(f"{ctx}: unknown meta key {key!r}")
        if key in meta:
            raise bj.BriefFormatError(f"{ctx}: duplicate meta key {key!r}")
        meta[key] = value
    return meta


def _build_frame(row: dict, header: dict, ctx: str) -> dict:
    frame_id = row["id"]
    if not frame_id or frame_id == "-":
        raise bj.BriefFormatError(f"{ctx}: missing id")
    if not row["event"] or row["event"] == "-":
        raise bj.BriefFormatError(f"{ctx}: missing event")

    start = bj._seconds(row["time"])
    duration = _as_float(row["dur"], f"{ctx}.dur")
    if duration <= 0:
        raise bj.BriefFormatError(f"{ctx}: dur must be > 0")
    out: dict = {
        "id": frame_id,
        "from": start,
        "to": start + duration,
    }

    for key, column in (("type", "type"), ("block_id", "block"), ("role", "role")):
        value = row[column]
        if not value or value == "-":
            raise bj.BriefFormatError(f"{ctx}: missing {column}")
        out[key] = value

    music = str(row["music"]).strip().upper()
    if music not in MUSIC_MARKS:
        raise bj.BriefFormatError(
            f"{ctx}: music must be BED/DUCK/SILENT, got {row['music']!r}"
        )
    out["music"] = music

    if row["events"] not in ("", "-"):
        out["content_events"] = _as_int(row["events"], f"{ctx}.events")
    out["event"] = row["event"]

    if row["transition"] not in ("", "-"):
        out["transition"] = row["transition"]
    if row["word"] not in ("", "-"):
        out["transition_word"] = row["word"]

    meta = _parse_meta(row["meta"], f"{ctx}.meta")
    if "tsec" in meta:
        out["transition_event_sec"] = _as_float(meta["tsec"], f"{ctx}.tsec")

    is_verdict = (
        str(out["type"]).strip().lower() in CARD_TYPES
        or str(meta.get("card", "")).strip().lower() == "verdict"
    )

    voice_text = row["voice"]
    if voice_text not in ("", "-"):
        voice_name = meta.get("vname") or (
            header["system_voice"] if is_verdict else header["host_voice"]
        )
        if "vspeed" in meta:
            voice_speed = _as_float(meta["vspeed"], f"{ctx}.vspeed")
        else:
            voice_speed = (
                header["system_speed"] if is_verdict else header["host_speed"]
            )
        voice = {
            "text": voice_text,
            "voice": voice_name,
            "speed": float(voice_speed),
        }
        if "sb" in meta:
            voice["silence_before"] = _as_float(meta["sb"], f"{ctx}.sb")
        if "sa" in meta:
            voice["silence_after"] = _as_float(meta["sa"], f"{ctx}.sa")
        out["voice"] = voice

    claim_keys = {"sev", "crop", "agency", "case"}
    if claim_keys & set(meta):
        out["claim"] = {
            "severity": meta.get("sev", "sharp"),
            "crop_readable": _as_bool(meta.get("crop", "false"), f"{ctx}.crop"),
            "hud": {
                "agency": meta.get("agency", ""),
                "case_number": meta.get("case", ""),
            },
        }

    if "card" in meta:
        out["card"] = {"kind": meta["card"]}
    elif is_verdict:
        out["card"] = {"kind": "verdict"}

    return out


def parse_lines(path) -> dict:
    path = Path(path)
    header_raw: dict = {}
    columns: list[str] | None = None
    raw_frames: list[tuple[int, str]] = []
    state = "start"
    header_seen = False

    text = path.read_text(encoding="utf-8")
    for line_no, raw_line in enumerate(text.splitlines(), 1):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line == "[HEADER]":
            if header_seen:
                raise bj.BriefFormatError(f"{path}:{line_no}: only one [HEADER] is allowed")
            header_seen = True
            state = "header"
            continue
        if line == "[COLUMNS]" or line.startswith("[COLUMNS]"):
            rest = line[len("[COLUMNS]"):].strip().lstrip("|").strip()
            if rest:
                columns = _parse_columns(rest, f"{path}:{line_no} [COLUMNS]")
                state = "frames"
            else:
                state = "columns"
            continue

        if state == "header":
            if "|" in line:
                raise bj.BriefFormatError(
                    f"{path}:{line_no}: missing [COLUMNS] before frame lines"
                )
            key, value = _split_kv(line, f"{path}:{line_no}")
            if key not in HEADER_KEYS:
                raise bj.BriefFormatError(f"{path}:{line_no}: unknown header field {key!r}")
            if key in header_raw:
                raise bj.BriefFormatError(f"{path}:{line_no}: duplicate header field {key!r}")
            header_raw[key] = value
        elif state == "columns":
            columns = _parse_columns(line, f"{path}:{line_no} [COLUMNS]")
            state = "frames"
        elif state == "frames":
            if columns is None:
                raise bj.BriefFormatError(f"{path}:{line_no}: [COLUMNS] is missing")
            raw_frames.append((line_no, line))
        else:
            raise bj.BriefFormatError(
                f"{path}:{line_no}: content before [HEADER]/[COLUMNS]"
            )

    if not header_seen:
        raise bj.BriefFormatError(f"{path}: missing [HEADER]")
    if columns is None:
        raise bj.BriefFormatError(f"{path}: missing [COLUMNS]")
    if not raw_frames:
        raise bj.BriefFormatError(f"{path}: no frame lines")

    header = _build_header(header_raw, f"{path} [HEADER]")
    frames: list[dict] = []
    seen_ids: dict[str, int] = {}
    for line_no, line in raw_frames:
        cells = [cell.strip() for cell in line.split("|")]
        if len(cells) != len(columns):
            raise bj.BriefFormatError(
                f"{path}:{line_no}: expected {len(columns)} columns, got {len(cells)} "
                "(check for a literal '|' inside a value)"
            )
        row = dict(zip(columns, cells))
        frame = _build_frame(row, header, f"{path}:{line_no} [FRAME {row['id']}]")
        if frame["id"] in seen_ids:
            raise bj.BriefFormatError(
                f"{path}:{line_no}: duplicate id {frame['id']!r} "
                f"(first at line {seen_ids[frame['id']]})"
            )
        seen_ids[frame["id"]] = line_no
        frames.append(frame)

    header["frames"] = frames
    max_to = max(frame["to"] for frame in frames)
    if header.get("duration") is not None:
        if abs(float(header["duration"]) - max_to) > 0.05:
            raise bj.BriefFormatError(
                f"{path}: header duration {header['duration']} does not match "
                f"last frame end {max_to:.3f}"
            )
    else:
        header["duration"] = max_to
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
    parser = argparse.ArgumentParser(description="BRIEF_LINES v1 -> JSONL")
    parser.add_argument("lines", help="*.lines authoring file")
    parser.add_argument("--json", action="store_true", help="pretty JSON instead of JSONL")
    parser.add_argument("--out", default=None, help="write to a file instead of stdout")
    args = parser.parse_args(argv)

    try:
        data = parse_lines(args.lines)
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
