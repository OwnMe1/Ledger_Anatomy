#!/usr/bin/env python3
"""Validate a creative brief timeline against concept v3.2.

Checks (procedural mirror of concept v3.2 §5, §6, §7, §9, §10):
  - episode `pillar` present and known (poles_restrictions)
  - role is a macro-block property: contiguous block_id, one role per block
  - poles_restrictions: role -> track has at least one track allowed for pillar
  - density: content events per minute (effects excluded), < 30/min blocks
  - dopamine rhythm: report-only peaks (document ladder), valleys (Ken Burns)
    and 20-30 s loops against density.loop_events
  - evidence ladder: document < 3 content events warns; sharp claim without a
    readable crop or without a HUD (agency + case number) blocks
  - verdict cards: 2-6 total, <= 2 per kind, 0.5-1 s screen time, MUSIC SILENT
  - anti-patterns 15-19: long frames without content change, untagged effects,
    verdict card as a pause, voice pauses > 1 s without a visual event
  - coverage: document + graph + artifact >= 50% of frames

Usage:
  python scripts/validate_brief.py --episode <brief.lines|brief.blocks|brief.jsonl|brief.json> \
      [--routing public/audio_bank/audio_routing.json] [--out <report.json>]

Exit code 1 on any blocking error, 0 when only warnings remain.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import brief_events as be  # noqa: E402
import brief_jsonl as bj  # noqa: E402

DEFAULT_ROUTING = ROOT / "public" / "audio_bank" / "audio_routing.json"

PILLAR_ALIASES = {
    "крах": "CRAH", "krah": "CRAH", "crash": "CRAH",
    "взлёт": "VZLYOT", "взлет": "VZLYOT", "vzlyot": "VZLYOT", "uplift": "VZLYOT",
    "кража": "KRAZHA", "krazha": "KRAZHA", "theft": "KRAZHA",
    "монополия": "MONOPOLIYA", "monopoliya": "MONOPOLIYA", "monopoly": "MONOPOLIYA",
    "объяснялка": "OBYASNYALKA", "obyasnyalka": "OBYASNYALKA", "explainer": "OBYASNYALKA",
}
PILLARS = set(PILLAR_ALIASES.values())

DOC_TYPES = {"doc", "document", "документ"}
GRAPH_TYPES = {"graph", "график"}
ARTIFACT_TYPES = {"artifact", "артефакт"}
LIVE_TYPES = {"live"}
CARD_TYPES = {"card", "вердикт-карточка"}
EVIDENCE_TYPES = DOC_TYPES | GRAPH_TYPES | ARTIFACT_TYPES


def load_json(path: Path):
    return json.loads(Path(path).read_text())


def normalize_pillar(value) -> str | None:
    if value is None:
        return None
    key = str(value).strip().lower()
    return PILLAR_ALIASES.get(key, key.upper())


def is_verdict_card(frame: dict) -> bool:
    card = frame.get("card") or {}
    return frame.get("type") in CARD_TYPES or str(card.get("kind", "")).lower() == "verdict"


def track_choices(role: str, marker: str, routing: dict) -> list[str]:
    roles = routing.get("roles_to_tracks") or {}
    duck = (routing.get("music_markers") or {}).get("DUCK") or {}
    if marker == "DUCK" and duck.get("role"):
        return list(roles.get(duck["role"]) or [])
    if marker == "DUCK" and duck.get("track"):
        return [duck["track"]]
    return list(roles.get(role) or [])


def allowed_for_pillar(tracks: list[str], pillar: str, poles: dict) -> list[str]:
    return [t for t in tracks if not poles.get(t) or pillar in poles[t]]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--routing", default=str(DEFAULT_ROUTING))
    ap.add_argument("--out", default=None, help="write a JSON report here")
    ap.add_argument("--pillar", default=None, help="override episode pillar")
    args = ap.parse_args()

    try:
        ep = bj.load_brief(Path(args.episode))
    except bj.BriefFormatError as exc:
        print(f"FAIL: {exc}")
        return 1
    routing = load_json(Path(args.routing))
    frames = ep.get("frames") or []
    if not frames:
        print("FAIL: episode has no frames")
        return 1

    errors: list[str] = []
    warnings: list[str] = []

    density_cfg = routing.get("density") or {}
    target = density_cfg.get("target_per_min") or [40, 60]
    target_min, target_max = float(target[0]), float(target[1])
    block_below = float(density_cfg.get("block_below_per_min", 30))
    ladder_cfg = routing.get("evidence_ladder") or {}
    min_events = int(ladder_cfg.get("min_content_events", 3))
    doc_unit = ladder_cfg.get("doc_unit_sec") or [0.5, 2.0]
    card_cfg = routing.get("verdict_card") or {}
    screen = card_cfg.get("screen_time_sec") or [0.5, 1.0]
    screen_lo, screen_hi = float(screen[0]), float(screen[1])

    pillar = normalize_pillar(args.pillar or ep.get("pillar"))
    policy = routing.get("poles_policy") or {}
    if policy.get("require_episode_pillar") and not pillar:
        errors.append("episode `pillar` is required (poles_restrictions)")
    elif pillar and pillar not in PILLARS:
        errors.append(f"unknown episode pillar {pillar!r}; expected one of {sorted(PILLARS)}")

    # ---- role per macro-block -------------------------------------------
    scope = routing.get("role_scope") or {}
    strict_blocks = (
        str(ep.get("schema_version") or "").lower() == "v3.2"
        or any(f.get("block_id") for f in frames)
    )
    last_block = None
    closed: set[str] = set()
    block_roles: dict[str, str] = {}
    for f in frames:
        role = f.get("role")
        if not role:
            errors.append(f"{f.get('id')}: role is required")
        block = f.get("block_id")
        if not block:
            if strict_blocks:
                errors.append(f"{f.get('id')}: missing block_id (role is a macro-block property)")
            continue
        if block != last_block:
            if block in closed or block in block_roles:
                errors.append(f"block {block!r} is not contiguous")
            if last_block is not None:
                closed.add(last_block)
            last_block = block
        if role and block in block_roles and block_roles[block] != role:
            errors.append(
                f"block {block!r}: frames share one BED block but roles differ "
                f"({block_roles[block]!r} != {role!r}); escalate to writer"
            )
        if role:
            block_roles[block] = role
    if not strict_blocks and scope.get("require_block_id"):
        warnings.append(
            "brief has no block_id; v3.2 role-per-macro-block cannot be verified "
            "(legacy brief — new briefs must add block_id)"
        )

    # ---- poles_restrictions --------------------------------------------
    poles = routing.get("poles_restrictions") or {}
    track_use: dict[str, dict] = {}
    if pillar:
        for f in frames:
            role = f.get("role")
            marker = str(f.get("music") or "BED").upper()
            if not role:
                continue
            choices = track_choices(role, marker, routing)
            if not choices:
                errors.append(f"{f.get('id')}: no tracks configured for role {role!r}")
                continue
            allowed = allowed_for_pillar(choices, pillar, poles)
            if not allowed:
                errors.append(
                    f"{f.get('id')}: role {role!r} -> {choices} is forbidden for "
                    f"pillar {pillar} by poles_restrictions; escalate to writer"
                )
                continue
            for track in allowed:
                track_use.setdefault(track, {"roles": set(), "frames": 0})
                track_use[track]["roles"].add(role)
                track_use[track]["frames"] += 1

    # ---- density: content events ---------------------------------------
    total_s = float(ep.get("duration") or frames[-1].get("to", 0.0))
    per_frame = []
    global_events: list[float] = []
    total_events = 0
    for f in frames:
        declared = f.get("content_events")
        parsed = len(be.content_event_segments(f))
        count = be.content_event_count(f)
        total_events += count
        times = be.global_event_times(f)
        global_events.extend(times)
        hints = [
            s["text"] for s in be.parse_event_segments(f.get("event", ""))
            if not s["is_fx"] and be.looks_like_effect(s["text"])
        ]
        if isinstance(declared, int) and declared != parsed:
            warnings.append(
                f"{f.get('id')}: content_events={declared} but event has {parsed} "
                "content segment(s); agent uses declared count"
            )
        if hints:
            warnings.append(
                f"{f.get('id')}: possible untagged effect in event {hints}; "
                "effects are not content events (anti-pattern 17)"
            )
        per_frame.append({
            "id": f.get("id"),
            "time": f.get("time"),
            "from": f.get("from"),
            "to": f.get("to"),
            "type": f.get("type"),
            "block_id": f.get("block_id"),
            "role": f.get("role"),
            "music": f.get("music"),
            "content_events": declared if isinstance(declared, int) else None,
            "content_event_count": count,
            "content_event_segments": parsed,
            "transition_word": be.transition_word(f),
        })

    per_min = total_events / total_s * 60.0 if total_s else 0.0
    if per_min < block_below:
        errors.append(
            f"density {per_min:.1f} content events/min < {block_below:.0f}/min — "
            "brief not accepted, return to writer"
        )
    elif per_min < target_min or per_min > target_max:
        warnings.append(
            f"density {per_min:.1f} content events/min outside target "
            f"{target_min:.0f}-{target_max:.0f}/min"
        )

    windows = []
    window = 30.0
    t = 0.0
    min_per_window = target_min / 2.0
    while t + window <= total_s + 1e-9:
        count = sum(1 for e in global_events if t <= e < t + window)
        windows.append({"start": round(t, 1), "content_events": count})
        t += 1.0
    below_windows = [w for w in windows if w["content_events"] < min_per_window]
    if below_windows:
        warnings.append(
            f"{len(below_windows)} window(s) below {min_per_window:.0f} content events/30 s; "
            f"worst={min(below_windows, key=lambda w: w['content_events'])}"
        )

    # ---- dopamine rhythm (report only, no new blocking threshold) -------
    loop_sec = density_cfg.get("loop_sec") or [20, 30]
    loop_events = density_cfg.get("loop_events") or [15, 25]
    peak_per_min = float(density_cfg.get("local_peak_per_min", 120))
    valley_per_min = float(density_cfg.get("local_valley_per_min", 20))
    peaks = []
    valleys = []
    for f in frames:
        dur = float(f["to"]) - float(f["from"])
        if dur <= 0:
            continue
        rate = be.content_event_count(f) / dur * 60.0
        entry = {
            "id": f.get("id"),
            "type": f.get("type"),
            "from": f.get("from"),
            "to": f.get("to"),
            "per_min": round(rate, 1),
        }
        if rate >= peak_per_min:
            peaks.append(entry)
        if rate <= valley_per_min and dur >= 2.0:
            valleys.append(entry)
    loops = {}
    for length in sorted({int(loop_sec[0]), int(loop_sec[1])}):
        counts = []
        t = 0.0
        while t + length <= total_s + 1e-9:
            counts.append(sum(1 for e in global_events if t <= e < t + length))
            t += 1.0
        if counts:
            loops[str(length)] = {
                "windows": len(counts),
                "in_range": sum(1 for c in counts if loop_events[0] <= c <= loop_events[1]),
                "below": sum(1 for c in counts if c < loop_events[0]),
                "above": sum(1 for c in counts if c > loop_events[1]),
                "worst": min(counts),
                "best": max(counts),
            }
    rhythm = {
        "name": density_cfg.get("rhythm", "dopamine_rhythm"),
        "episode_average_per_min": round(per_min, 2),
        "target_per_min": [target_min, target_max],
        "local_peak_per_min": peak_per_min,
        "local_valley_per_min": valley_per_min,
        "loop_sec": loop_sec,
        "loop_events": loop_events,
        "peaks": peaks,
        "valleys": valleys,
        "loops": loops,
        "note": "report only: peaks and valleys are mixed into the episode average; "
                "effects never count as content events",
    }

    # ---- evidence ladder / legal overlay --------------------------------
    for f in frames:
        is_doc = f.get("type") in DOC_TYPES
        count = be.content_event_count(f)
        if is_doc and count < min_events:
            warnings.append(
                f"{f.get('id')}: document has {count} content event(s) < {min_events}; "
                "evidence ladder is thin (concept v3.2 §5)"
            )
        claim = f.get("claim") or {}
        severity = str(claim.get("severity") or f.get("claim_severity") or "").lower()
        sharp = severity in {"sharp", "резкое", "резкий"} or claim.get("sharp") is True
        if not sharp:
            continue
        readable = bool(claim.get("crop_readable", f.get("crop_readable")))
        hud = claim.get("hud") or f.get("hud") or {}
        if is_doc and not readable:
            errors.append(
                f"{f.get('id')}: sharp claim rests on a document but has no readable crop "
                "(concept v3.2 §5/§7) — block"
            )
        if not (hud.get("agency") and hud.get("case_number")):
            errors.append(
                f"{f.get('id')}: sharp claim lacks HUD agency + case_number overlay "
                "(concept v3.2 §7/§9) — block"
            )
        if f.get("type") in {"hud", "source"}:
            errors.append(
                f"{f.get('id')}: HUD must be an overlay across the ladder, not a frame type"
            )
        if is_doc and not (float(doc_unit[0]) <= (float(f["to"]) - float(f["from"])) <= float(doc_unit[1]) + 0.05):
            warnings.append(
                f"{f.get('id')}: document unit {float(f['to']) - float(f['from']):.2f}s "
                f"outside {doc_unit[0]}-{doc_unit[1]}s"
            )

    # ---- verdict cards --------------------------------------------------
    cards = [f for f in frames if is_verdict_card(f)]
    kinds: dict[str, int] = {}
    for f in cards:
        kind = str((f.get("card") or {}).get("kind") or f.get("kind") or "unknown").lower()
        kinds[kind] = kinds.get(kind, 0) + 1
        dur = float(f["to"]) - float(f["from"])
        if dur < screen_lo - 0.05 or dur > screen_hi + 0.05:
            warnings.append(
                f"{f.get('id')}: verdict card screen time {dur:.2f}s outside "
                f"{screen_lo}-{screen_hi}s (voice pauses are not screen time)"
            )
        if dur > screen_hi + 0.05:
            errors.append(
                f"{f.get('id')}: verdict card {dur:.2f}s > max card screen {screen_hi:.1f}s; "
                "keep screen time within the routing verdict_card.screen_time_sec and "
                "put pauses in voice.silence_before/after"
            )
        if str(f.get("music") or "BED").upper() != "SILENT":
            errors.append(f"{f.get('id')}: verdict card must carry MUSIC: SILENT")
    if cards and not (2 <= len(cards) <= 6):
        warnings.append(f"{len(cards)} verdict cards; concept v3.2 §6 allows 2-6")
    for kind, count in kinds.items():
        if count > 2:
            warnings.append(f"verdict card kind {kind!r} appears {count} times; max 2")

    # ---- anti-patterns 15-19 -------------------------------------------
    for f in frames:
        dur = float(f["to"]) - float(f["from"])
        count = be.content_event_count(f)
        if dur > 5.0 and count < 2:
            warnings.append(
                f"{f.get('id')}: {dur:.1f}s frame with {count} content event(s); "
                "no slowdown / rest pause as contrast (anti-patterns 15-16)"
            )
        voice = f.get("voice") or {}
        for key in ("silence_before", "silence_after"):
            pause = float(voice.get(key) or 0.0)
            if pause > 1.0:
                warnings.append(
                    f"{f.get('id')}: voice {key}={pause:.2f}s > 1 s must coincide "
                    "with a visual event (anti-pattern 16)"
                )

    # ---- coverage -------------------------------------------------------
    evidence = sum(1 for f in frames if f.get("type") in EVIDENCE_TYPES)
    coverage = evidence / len(frames) if frames else 0.0
    if coverage < 0.5:
        warnings.append(
            f"evidence coverage {coverage:.0%} < 50% (document + graph + artifact)"
        )

    report = {
        "episode": str(args.episode),
        "pillar": pillar,
        "total_s": round(total_s, 3),
        "frames": len(frames),
        "content_events": total_events,
        "content_events_per_min": round(per_min, 2),
        "target_per_min": [target_min, target_max],
        "block_below_per_min": block_below,
        "status": "block" if errors else "pass",
        "errors": errors,
        "warnings": warnings,
        "windows": {
            "window_s": window,
            "below_target": len(below_windows),
            "worst": min(windows, key=lambda w: w["content_events"]) if windows else None,
        },
        "rhythm": rhythm,
        "verdict_cards": {"count": len(cards), "kinds": kinds},
        "coverage": {
            "evidence_frames": evidence,
            "total_frames": len(frames),
            "ratio": round(coverage, 3),
        },
        "tracks": {
            track: {"roles": sorted(v["roles"]), "frames": v["frames"]}
            for track, v in sorted(track_use.items())
        },
        "frame_content_events": per_frame,
    }

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")

    print(json.dumps({k: report[k] for k in (
        "pillar", "total_s", "frames", "content_events",
        "content_events_per_min", "status")}, indent=2, ensure_ascii=False))
    for warning in warnings:
        print(f"WARN: {warning}")
    for error in errors:
        print(f"ERROR: {error}", file=sys.stderr)
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
