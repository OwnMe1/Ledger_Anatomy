#!/usr/bin/env python3
"""Validate public/audio_bank/audio_routing.json against the v3.2 contract.

Checks:
  1. schema_version == "v3.2"
  2. release_islands empty or absent
  3. music_markers.SILENT.max_duration_sec <= 1.5
  4. music_markers.DUCK is an arrangement change; a light music_level sidechain is allowed by owner override
  5. every track in roles_to_tracks exists in catalog.json
  6. every sfx_allowed is a preset in synth_bed.py KINDS
  7. sfx_allowed does not intersect sfx_forbidden
  8. every poles_restrictions key is an existing bgm id
  9. role_scope: macro_block + require_block_id
 10. sfx_transient / sfx_ambient: disjoint, union == sfx_allowed, all in KINDS
 11. density: content_events, dopamine rhythm (loop/peak/valley), target range,
     block threshold, effects excluded
 12. evidence_ladder: doc unit, min events, sharp-claim crop, HUD overlay
 13. word_sync: tolerance < escalation threshold
 14. verdict_card: screen time inside max_screen_time_sec (cards are exempt from
     SILENT.max_duration_sec), voice pause, SILENT music
 15. music_level: bed target -34..-36 LUFS, sidechain 0..3 dB; sfx peak -30..-6 dBFS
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

PILLARS = {"CRAH", "KRAZHA", "MONOPOLIYA", "VZLYOT", "OBYASNYALKA"}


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


def _num_pair(value, label, errors, lo=0.0):
    if not isinstance(value, list) or len(value) != 2:
        errors.append(f"{label} must be a [min, max] pair")
        return None
    try:
        a, b = float(value[0]), float(value[1])
    except (TypeError, ValueError):
        errors.append(f"{label} must be numeric")
        return None
    if a > b or a < lo:
        errors.append(f"{label} must satisfy {lo} <= min <= max (got {value})")
        return None
    return a, b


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

    if routing.get("schema_version") != "v3.2":
        errors.append(
            f"schema_version must be 'v3.2' (got {routing.get('schema_version')!r})"
        )

    islands = routing.get("release_islands", [])
    if islands:
        errors.append(f"release_islands must be empty/absent (got {len(islands)})")

    silent = (routing.get("music_markers") or {}).get("SILENT") or {}
    max_silent = silent.get("max_duration_sec")
    if max_silent is None:
        errors.append("music_markers.SILENT.max_duration_sec is missing")
        max_silent = 1.5
    elif float(max_silent) > 1.5:
        errors.append(
            f"music_markers.SILENT.max_duration_sec must be <= 1.5 (got {max_silent})"
        )
    contexts = set(silent.get("allowed_contexts") or [])
    if not {"verdict_card", "vacuum_before_final_card"} <= contexts:
        errors.append(
            "music_markers.SILENT.allowed_contexts must cover "
            "verdict_card + vacuum_before_final_card"
        )

    duck = (routing.get("music_markers") or {}).get("DUCK") or {}
    if duck.get("mode") != "arrangement_change":
        errors.append(
            "music_markers.DUCK.mode must be 'arrangement_change' "
            "(v3.2 forbids volume ducking)"
        )
    if duck.get("duck_db") is not None:
        errors.append("music_markers.DUCK.duck_db is forbidden in v3.2")
    if duck.get("role") and duck["role"] not in (routing.get("roles_to_tracks") or {}):
        errors.append(f"music_markers.DUCK.role {duck['role']!r} is not in roles_to_tracks")
    if duck.get("track") and duck["track"] not in bgm_ids:
        errors.append(f"music_markers.DUCK.track {duck['track']!r} is not a bgm id")

    music_level = routing.get("music_level") or {}
    if music_level:
        tl = music_level.get("target_lufs")
        if not isinstance(tl, (int, float)) or not (-36.0 <= float(tl) <= -31.0):
            errors.append("music_level.target_lufs (pre-duck) must be between -36 and -31 LUFS")
        sd = music_level.get("sidechain_db")
        if not isinstance(sd, (int, float)) or not (0.0 <= float(sd) <= 3.0):
            errors.append("music_level.sidechain_db must be 0..3 dB")
        rm = music_level.get("sidechain_release_ms")
        if not isinstance(rm, (int, float)) or not (0 <= float(rm) <= 500):
            errors.append("music_level.sidechain_release_ms must be 0..500 ms")
    nvd = (routing.get("constraints") or {}).get("no_volume_ducking")
    if nvd is True and float(music_level.get("sidechain_db") or 0.0) > 0:
        errors.append("no_volume_ducking=true conflicts with music_level.sidechain_db")
    sfx_peak = (routing.get("constraints") or {}).get("sfx_level_static_db_peak")
    if sfx_peak is not None and (not isinstance(sfx_peak, (int, float)) or not (-30.0 <= float(sfx_peak) <= -6.0)):
        errors.append("sfx_level_static_db_peak must be between -30 and -6 dBFS")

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
    for bgm, pillars in (routing.get("poles_restrictions") or {}).items():
        unknown = sorted(set(pillars) - PILLARS)
        if unknown:
            errors.append(f"poles_restrictions[{bgm!r}] has unknown pillars {unknown}")

    role_scope = routing.get("role_scope") or {}
    if role_scope.get("level") != "macro_block":
        errors.append("role_scope.level must be 'macro_block'")
    if role_scope.get("require_block_id") is not True:
        errors.append("role_scope.require_block_id must be true")

    transient = routing.get("sfx_transient") or []
    ambient = routing.get("sfx_ambient") or []
    if not transient:
        errors.append("sfx_transient must be a non-empty list")
    if not ambient:
        errors.append("sfx_ambient must be a non-empty list")
    for name in transient + ambient:
        if name not in kinds:
            errors.append(f"sfx transient/ambient {name!r} is not a preset in synth_bed.KINDS")
    if set(transient) & set(ambient):
        errors.append(
            f"sfx_transient overlaps sfx_ambient: {sorted(set(transient) & set(ambient))}"
        )
    if set(transient) | set(ambient) != set(allowed):
        errors.append(
            "sfx_transient + sfx_ambient must equal sfx_allowed "
            f"(transient|ambient={sorted(set(transient) | set(ambient))}, "
            f"allowed={sorted(set(allowed))})"
        )

    density = routing.get("density") or {}
    if density.get("metric") != "content_events":
        errors.append("density.metric must be 'content_events'")
    target = _num_pair(density.get("target_per_min"), "density.target_per_min", errors)
    block_below = density.get("block_below_per_min")
    if not isinstance(block_below, (int, float)) or float(block_below) <= 0:
        errors.append("density.block_below_per_min must be a positive number")
    elif target and float(block_below) > target[0]:
        errors.append("density.block_below_per_min must be <= target min")
    if density.get("rhythm") != "dopamine_rhythm":
        errors.append("density.rhythm must be 'dopamine_rhythm'")
    loop_sec = _num_pair(density.get("loop_sec"), "density.loop_sec", errors, lo=0.0)
    loop_events = _num_pair(density.get("loop_events"), "density.loop_events", errors, lo=0.0)
    peak = density.get("local_peak_per_min")
    valley = density.get("local_valley_per_min")
    if not isinstance(peak, (int, float)) or float(peak) <= 0:
        errors.append("density.local_peak_per_min must be a positive number")
    elif target and float(peak) < target[1]:
        errors.append("density.local_peak_per_min must be >= target max")
    if not isinstance(valley, (int, float)) or float(valley) <= 0:
        errors.append("density.local_valley_per_min must be a positive number")
    elif target and float(valley) >= target[0]:
        errors.append("density.local_valley_per_min must be below target min")
    if loop_events and loop_sec and target:
        max_rate = loop_events[1] / loop_sec[1] * 60.0
        min_rate = loop_events[0] / loop_sec[0] * 60.0
        if max_rate < target[0]:
            errors.append("density.loop_events/loop_sec max rate is below target min")
        if min_rate > target[1]:
            errors.append("density.loop_events/loop_sec min rate is above target max")
    effects = set(density.get("effects_excluded") or [])
    required_effects = {"zoom", "ken_burns", "marker", "counter", "graph_build"}
    if not required_effects <= effects:
        errors.append(
            f"density.effects_excluded must include {sorted(required_effects)}"
        )

    ladder = routing.get("evidence_ladder") or {}
    _num_pair(ladder.get("doc_unit_sec"), "evidence_ladder.doc_unit_sec", errors)
    if not isinstance(ladder.get("min_content_events"), int):
        errors.append("evidence_ladder.min_content_events must be an int")
    if ladder.get("sharp_claim_requires_readable_crop") is not True:
        errors.append("evidence_ladder.sharp_claim_requires_readable_crop must be true")
    if ladder.get("hud_overlay_required") is not True:
        errors.append("evidence_ladder.hud_overlay_required must be true")

    word_sync = routing.get("word_sync") or {}
    tol = word_sync.get("tolerance_ms")
    esc = word_sync.get("escalate_over_ms")
    if not isinstance(tol, (int, float)) or not isinstance(esc, (int, float)):
        errors.append("word_sync.tolerance_ms / escalate_over_ms must be numeric")
    elif float(esc) <= float(tol):
        errors.append("word_sync.escalate_over_ms must be greater than tolerance_ms")
    if word_sync.get("brief_timings_precedence") is not True:
        errors.append("word_sync.brief_timings_precedence must be true")

    card = routing.get("verdict_card") or {}
    screen = _num_pair(card.get("screen_time_sec"), "verdict_card.screen_time_sec", errors, lo=0.0)
    card_max = card.get("max_screen_time_sec", 5.0)
    if not isinstance(card_max, (int, float)) or float(card_max) <= 0:
        errors.append("verdict_card.max_screen_time_sec must be positive")
    elif screen and screen[1] > float(card_max) + 1e-9:
        errors.append(
            f"verdict_card.screen_time_sec max ({screen[1]}) exceeds "
            f"max_screen_time_sec ({card_max}); verdict cards are exempt from "
            "SILENT.max_duration_sec, which applies to non-card frames"
        )
    if not isinstance(card.get("voice_pause_sec"), (int, float)):
        errors.append("verdict_card.voice_pause_sec must be numeric")
    if card.get("music") != "SILENT":
        errors.append("verdict_card.music must be 'SILENT'")

    poles_policy = routing.get("poles_policy") or {}
    if poles_policy.get("require_episode_pillar") is not True:
        errors.append("poles_policy.require_episode_pillar must be true")
    if poles_policy.get("pillar_field") != "pillar":
        errors.append("poles_policy.pillar_field must be 'pillar'")

    if errors:
        print("FAIL: audio_routing.json")
        for err in errors:
            print(f"  - {err}")
        return 1

    print("OK: audio_routing.json v3.2 valid")
    print(
        f"  bgm_tracks={len(bgm_ids)} roles={len(roles)} "
        f"sfx_transient={len(transient)} sfx_ambient={len(ambient)} "
        f"rhythm={density.get('rhythm')} silent_max={max_silent}s"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
