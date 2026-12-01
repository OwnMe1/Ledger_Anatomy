#!/usr/bin/env python3
"""Shared parsing of brief frame events into content events (concept v3.2 §5).

Brief `event` format: "0:01 what changes; 0:02 next change; ...".
An effect segment is tagged with a leading `fx:`, `effect:` or `эффект:` and
is never counted as a content event (anti-pattern 17). Effects that are not
tagged are reported by `looks_like_effect` so the validator can warn.
"""
from __future__ import annotations

import re

TIME_RE = re.compile(r"^\s*(\d+)\s*:\s*(\d+(?:\.\d+)?)\s*(.*)$")
FX_PREFIX_RE = re.compile(r"^\s*(?:fx|effect|эффект)\s*[:：]\s*", re.I)
SPLIT_RE = re.compile(r"[;；\n]")
EFFECT_HINT_RE = re.compile(
    r"(\bзум\b|\bzoom\s*(?:in|out)\b|ken\s*burns|"
    r"движени[ея]\s+маркера|маркер\s+(?:движется|идёт|идет|ползёт|ползет)|"
    r"marker\s+(?:moves|sweeps|slides)|"
    r"тик(?:ающий|ает)\s+сч[её]тчик|сч[её]тчик\s+тик(?:ает|ающий)|"
    r"точка\s+за\s+точкой|graph\s*build|building\s+the\s+graph)",
    re.I,
)


def parse_event_segments(event: str) -> list[dict]:
    """Return [{time: float|None, text, is_fx}] for one frame's `event`."""
    if not event:
        return []
    segments = []
    for part in SPLIT_RE.split(str(event)):
        raw = part.strip()
        if not raw:
            continue
        is_fx = bool(FX_PREFIX_RE.match(raw))
        text = FX_PREFIX_RE.sub("", raw, count=1) if is_fx else raw
        match = TIME_RE.match(text)
        if match:
            when = int(match.group(1)) * 60 + float(match.group(2))
            body = match.group(3).strip()
        else:
            when = None
            body = text.strip()
        segments.append({"time": when, "text": body, "is_fx": is_fx})
    return segments


def content_event_segments(frame: dict) -> list[dict]:
    return [s for s in parse_event_segments(frame.get("event", "")) if not s["is_fx"]]


def content_event_count(frame: dict) -> int:
    """Declared content_events wins; otherwise count non-effect event segments."""
    declared = frame.get("content_events")
    if isinstance(declared, int) and declared >= 0:
        return declared
    return len(content_event_segments(frame))


def content_event_times(frame: dict) -> list[float]:
    """Local (frame-relative) times, one per content event, clamped to frame."""
    start = float(frame.get("from", 0.0))
    end = float(frame.get("to", start))
    duration = max(0.0, end - start)
    count = content_event_count(frame)
    if count == 0:
        return []

    parsed = [s["time"] for s in content_event_segments(frame)]
    times: list[float] = []
    for i in range(count):
        if i < len(parsed) and parsed[i] is not None:
            t = float(parsed[i])
        else:
            t = duration * (i + 0.5) / count
        times.append(min(max(0.0, t), max(0.0, duration - 0.02)))
    return times


def global_event_times(frame: dict) -> list[float]:
    start = float(frame.get("from", 0.0))
    return [start + t for t in content_event_times(frame)]


def looks_like_effect(text: str) -> bool:
    return bool(EFFECT_HINT_RE.search(text or ""))


def transition_word(frame: dict) -> str | None:
    """Word from `transition_word`, else the first quoted word in `transition`."""
    explicit = frame.get("transition_word")
    if explicit:
        return str(explicit).strip()
    transition = str(frame.get("transition") or "")
    match = re.search(r"[«\"'“]([^»\"'”]+)[»\"'”]", transition)
    return match.group(1).strip() if match else None


def normalize_word(word: str) -> str:
    return re.sub(r"[^a-z0-9']+", "", (word or "").lower())
