#!/usr/bin/env python3
"""Build episode audio from a brief timeline under the v3.2 channel contract.

Contract: public/audio_bank/audio_routing.json (schema v3.2, channel level)
  - music: role is a macro-block property -> track via roles_to_tracks
  - pillars gate tracks via poles_restrictions (episode `pillar` required)
  - markers: BED / DUCK / SILENT come from the episode brief, not from routing
  - DUCK: arrangement/track change, never a volume duck
  - SFX: transient presets fire on every content event; ambient presets are bed
  - master: routing.master.lufs / true_peak
No release islands. SILENT > 1.5 s is allowed only on verdict cards.

--episode accepts BRIEF_LINES v1 (.lines), BRIEF_BLOCKS v1 (.blocks),
JSONL, or a legacy JSON brief with a `frames` array; all are normalized by
brief_jsonl.py / brief_lines.py / brief_blocks.py.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
TARGET_BGM_LUFS = -23.0
ROUTING_DEFAULT = ROOT / "public" / "audio_bank" / "audio_routing.json"
CATALOG = ROOT / "public" / "audio_bank" / "catalog.json"

sys.path.insert(0, str(ROOT / "scripts"))
import synth_bed as sb  # noqa: E402
import brief_events as be  # noqa: E402
import brief_jsonl as bj  # noqa: E402

PILLARS = {"CRAH", "KRAZHA", "MONOPOLIYA", "VZLYOT", "OBYASNYALKA"}
SFX_BY_TYPE = {
    "doc": "paper_noise",
    "документ": "paper_noise",
    "graph": "relay_click",
    "график": "relay_click",
    "type": "marker_noise",
    "card": "sub_thud",
    "вердикт-карточка": "sub_thud",
    "artifact": "hdd_click",
    "артефакт": "hdd_click",
    "live": "hdd_click",
    "footage": "marker_noise",
    "футаж(фон)": "marker_noise",
}


def load_json(path: Path):
    return json.loads(Path(path).read_text())


def load_wav(path: Path, mono: bool = False) -> np.ndarray:
    x, sr = sf.read(str(path), always_2d=True, dtype="float32")
    if sr != SR:
        raise RuntimeError(f"sample rate {sr} != {SR}: {path}")
    return x.mean(axis=1).astype(np.float32) if mono else x.astype(np.float32)


def write_wav(path: Path, x: np.ndarray):
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), np.asarray(x, dtype=np.float32), SR, subtype="FLOAT")


def add(dst: np.ndarray, src: np.ndarray, t: float, gain_db: float = 0.0, pan: float = 0.0):
    i = int(round(t * SR))
    if i >= len(dst) or src.size == 0:
        return
    n = min(len(src), len(dst) - i)
    if n <= 0:
        return
    g = 10.0 ** (gain_db / 20.0)
    seg = src[:n]
    if seg.ndim == 1:
        if dst.ndim == 1:
            dst[i:i + n] += seg * g
        else:
            dst[i:i + n, 0] += seg * g * math.sqrt((1 - pan) / 2) * math.sqrt(2)
            dst[i:i + n, 1] += seg * g * math.sqrt((1 + pan) / 2) * math.sqrt(2)
    else:
        if dst.ndim == 1:
            dst[i:i + n] += seg.mean(axis=1) * g
        else:
            dst[i:i + n] += seg * g


def fade(x: np.ndarray, in_s: float = 0.0, out_s: float = 0.0) -> np.ndarray:
    y = x.copy()
    a = int(round(in_s * SR))
    b = int(round(out_s * SR))
    if a > 0 and a < len(y):
        env = np.linspace(0, 1, a, dtype=np.float32)
        y[:a] *= env[:, None] if y.ndim == 2 else env
    if b > 0 and b < len(y):
        env = np.linspace(1, 0, b, dtype=np.float32)
        y[-b:] *= env[:, None] if y.ndim == 2 else env
    return y


def tile_to(src: np.ndarray, n: int, offset: int = 0) -> np.ndarray:
    if src.ndim == 1:
        src = np.column_stack([src, src])
    if len(src) == 0:
        return np.zeros((n, 2), dtype=np.float32)
    reps = int(math.ceil((offset + n) / len(src)))
    tiled = np.tile(src, (reps, 1))
    return tiled[offset:offset + n].astype(np.float32)


def smooth(x: np.ndarray, win: int) -> np.ndarray:
    if win <= 1:
        return x
    k = np.ones(win, dtype=np.float32) / win
    return np.convolve(x, k, mode="same").astype(np.float32)


def normalize_rms(x: np.ndarray, target_dbfs: float) -> np.ndarray:
    rms = float(np.sqrt(np.mean(np.asarray(x, dtype=np.float64) ** 2))) or 1e-9
    gain = 10.0 ** ((target_dbfs - 20.0 * math.log10(rms)) / 20.0)
    return (x * gain).astype(np.float32)


def measure_lufs(path: Path) -> float:
    proc = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-filter_complex", "ebur128=peak=true", "-f", "null", "-",
    ], capture_output=True, text=True)
    matches = re.findall(r"I:\s*(-?\d+(?:\.\d+)?)\s*LUFS", proc.stderr)
    return float(matches[-1]) if matches else float("nan")


def process_voice(src: Path, dst: Path) -> np.ndarray:
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(src),
        "-af", "highpass=f=75,acompressor=threshold=-18dB:ratio=8:attack=1:release=50,volume=4dB,alimiter=limit=0.65:level=false",
        "-ar", str(SR), "-ac", "1", "-c:a", "pcm_f32le", str(dst),
    ], check=True)
    y = load_wav(dst, mono=True)
    rms = float(np.sqrt(np.mean(y * y))) or 1e-9
    y = y / rms * (10 ** (-19.5 / 20.0))
    peak = float(np.max(np.abs(y))) or 1.0
    if peak > 0.72:
        y = y / peak * 0.72
    return y.astype(np.float32)


def clean_bgm(bgm_id: str, file_rel: str, clean_dir: Path) -> Path:
    out = clean_dir / f"{bgm_id}.wav"
    if out.exists():
        return out
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(ROOT / file_rel),
        "-af", "highpass=f=60:p=2", "-ar", str(SR), "-ac", "2",
        "-c:a", "pcm_f32le", str(out),
    ], check=True)
    return out


def validate_routing(routing: dict):
    if routing.get("schema_version") != "v3.2":
        raise RuntimeError(f"audio_routing schema_version != v3.2: {routing.get('schema_version')!r}")
    if routing.get("release_islands"):
        raise RuntimeError("release_islands must be empty in v3.2")


def validate_episode_contract(ep: dict, routing: dict, frames: list[dict]) -> str | None:
    """Enforce v3.2 role-per-macro-block and the episode pillar.

    A v3.2 brief (explicit schema_version or any block_id) must carry one
    `block_id` per frame, contiguous blocks, and exactly one role per block.
    Different roles on neighbour frames inside one BED block are an escalation,
    not a guess (concept v3.2). Legacy briefs without block_id still build.
    """
    scope = routing.get("role_scope") or {}
    policy = routing.get("poles_policy") or {}
    pillar = str(ep.get("pillar") or "").upper() or None
    is_v32 = str(ep.get("schema_version") or "").lower() == "v3.2"
    has_blocks = any(f.get("block_id") for f in frames)
    strict = is_v32 or has_blocks

    if strict and policy.get("require_episode_pillar") and not pillar:
        raise RuntimeError("episode `pillar` is required in v3.2 (poles_restrictions)")
    if pillar and pillar not in PILLARS:
        raise RuntimeError(f"unknown episode pillar {pillar!r}; expected one of {sorted(PILLARS)}")
    if strict and scope.get("require_block_id") and not has_blocks:
        raise RuntimeError(
            "role_scope.require_block_id: every frame needs block_id in v3.2; "
            "role is a macro-block property, not per-frame"
        )
    if not has_blocks:
        for f in frames:
            if not f.get("role"):
                raise RuntimeError(f"frame {f.get('id')!r}: role is required")
        return pillar

    last_block = None
    closed: set[str] = set()
    block_roles: dict[str, str] = {}
    for f in frames:
        block = f.get("block_id")
        if not block:
            raise RuntimeError(f"frame {f.get('id')!r}: missing block_id")
        if block != last_block:
            if block in closed or block in block_roles:
                raise RuntimeError(f"block {block!r} is not contiguous")
            if last_block is not None:
                closed.add(last_block)
            last_block = block
        role = f.get("role")
        if not role:
            raise RuntimeError(f"frame {f.get('id')!r}: role is required")
        if block in block_roles and block_roles[block] != role:
            raise RuntimeError(
                f"block {block!r}: frames must share one role "
                f"({block_roles[block]!r} != {role!r}); escalate to writer"
            )
        block_roles[block] = role
    return pillar


def validate_markers(frames: list[dict], routing: dict):
    silent = (routing.get("music_markers") or {}).get("SILENT") or {}
    max_s = float(silent.get("max_duration_sec", 1.5))
    violations = []
    for f in frames:
        marker = str(f.get("music") or "BED").upper()
        if marker != "SILENT":
            continue
        dur = float(f["to"]) - float(f["from"])
        card = f.get("card") or {}
        is_verdict = f.get("type") == "вердикт-карточка" or (
            f.get("type") == "card"
            and (str(card.get("kind", "")).lower() == "verdict" or bool(card.get("verdict")))
        )
        if dur > max_s and not is_verdict:
            violations.append({"id": f.get("id"), "duration_s": round(dur, 3), "type": f.get("type")})
    if violations:
        raise RuntimeError(
            f"SILENT > {max_s}s outside verdict card: {violations} "
            "(v3.2: only verdict cards / <=1.5s vacuum)"
        )


def validate_verdict_cards(frames: list[dict], routing: dict) -> list[dict]:
    """Soft check: verdict card screen time 0.5-1 s, not the voice pauses."""
    card_cfg = routing.get("verdict_card") or {}
    screen = card_cfg.get("screen_time_sec") or [0.5, 1.0]
    lo, hi = float(screen[0]), float(screen[1])
    warnings = []
    for f in frames:
        card = f.get("card") or {}
        is_verdict = f.get("type") == "вердикт-карточка" or (
            f.get("type") == "card"
            and (str(card.get("kind", "")).lower() == "verdict" or bool(card.get("verdict")))
        )
        if not is_verdict:
            continue
        dur = float(f["to"]) - float(f["from"])
        if dur < lo - 0.05 or dur > hi + 0.05:
            warnings.append({
                "id": f.get("id"),
                "duration_s": round(dur, 3),
                "expected_s": [lo, hi],
                "issue": "verdict card screen time outside 0.5-1 s; "
                         "voice pauses belong to silence_before/after, not the frame",
            })
    return warnings


def _allowed_tracks(tracks: list[str], poles: dict, pillar: str | None) -> list[str]:
    if not pillar:
        return list(tracks)
    allowed = []
    for track in tracks:
        restricted = poles.get(track)
        if restricted and pillar not in restricted:
            continue
        allowed.append(track)
    return allowed


def plan_music(frames: list[dict], routing: dict, pillar: str | None) -> list[dict]:
    roles = routing.get("roles_to_tracks") or {}
    poles = routing.get("poles_restrictions") or {}
    duck = (routing.get("music_markers") or {}).get("DUCK") or {}
    duck_role = duck.get("role")
    duck_track = duck.get("track")
    # One track per (block, marker): micro-rotation inside a block never
    # changes the track. Legacy frames without block_id stay per-frame.
    block_slot: dict[tuple[str, str, str], int] = {}
    plan = []
    for i, f in enumerate(frames):
        marker = str(f.get("music") or "BED").upper()
        role = f.get("role")
        if not role:
            raise RuntimeError(
                f"frame {f.get('id')!r}: role is required; fallback rotation is forbidden"
            )
        tracks = roles.get(role)
        if not tracks:
            raise RuntimeError(f"no tracks configured for role {role!r}")
        if marker == "DUCK":
            if duck_role:
                tracks = roles.get(duck_role)
                if not tracks:
                    raise RuntimeError(f"no tracks configured for DUCK role {duck_role!r}")
            elif duck_track:
                tracks = [duck_track]
        tracks = _allowed_tracks(tracks, poles, pillar)
        if not tracks:
            raise RuntimeError(
                f"role {role!r} has no track allowed for pillar {pillar!r} "
                f"(poles_restrictions); escalate to writer"
            )
        block = f.get("block_id") or f"__frame_{i}"
        slot = (block, marker, role)
        if slot not in block_slot:
            block_slot[slot] = len(block_slot)
        plan.append({
            "id": f.get("id"),
            "from": float(f["from"]),
            "to": float(f["to"]),
            "type": f.get("type"),
            "marker": marker,
            "role": role,
            "block_id": f.get("block_id"),
            "track": tracks[block_slot[slot] % len(tracks)],
        })
    return plan


def build_voice_bus(frames: list[dict], out_dir: Path, n_total: int):
    voice_bus = np.zeros(n_total, dtype=np.float32)
    rows = []
    for f in frames:
        v = f.get("voice") or {}
        text = (v.get("text") or "").strip()
        if not text:
            continue
        rel = v.get("file")
        src = (ROOT / rel) if rel else (ROOT / "public" / "episode" / "voice" / f"{f['id']}.wav")
        if not src.exists():
            raise RuntimeError(f"missing TTS {src}")
        y = process_voice(src, out_dir / f"voice_{f['id']}.wav")
        start = float(f["from"]) + float(v.get("silence_before") or 0.0)
        add(voice_bus, y, start, 0.0)
        rows.append({
            "id": f["id"],
            "frame_start": f["from"],
            "voice_start": round(start, 3),
            "duration": round(len(y) / SR, 3),
            "voice_end": round(start + len(y) / SR, 3),
            "frame_end": f["to"],
            "speaker": v.get("speaker"),
            "text": text,
        })
    write_wav(out_dir / "voice_bus.wav", voice_bus)
    (out_dir / "voice_timeline.json").write_text(
        json.dumps({"total_s": n_total / SR, "scenes": rows}, indent=2) + "\n"
    )
    return voice_bus, rows


def build_music_bed(frames, plan, routing, catalog, n_total, clean_dir, out_dir,
                    voice_peak_db=None, voice_bus=None, music_target_lufs=None, duck_db=0.0,
                    duck_release_s=0.15, duck_threshold_db=-35.0):
    id_to_entry = {
        e["id"]: e
        for e in catalog.get("entries", [])
        if str(e.get("id", "")).startswith("bgm") and e.get("file")
    }
    tracks = {}
    for tid in {p["track"] for p in plan}:
        entry = id_to_entry.get(tid)
        if not entry:
            raise RuntimeError(f"bgm {tid} not found in catalog.json")
        cleaned = clean_bgm(tid, entry["file"], clean_dir)
        track = load_wav(cleaned)
        dur = len(track) / SR
        ls = float(entry.get("loop_start") if entry.get("loop_start") is not None else 0.0)
        le = float(entry.get("loop_end") if entry.get("loop_end") is not None else dur)
        i0 = max(0, int(round(ls * SR)))
        i1 = min(len(track), int(round(le * SR)))
        loop = track[i0:i1] if i1 > i0 else track
        lufs = measure_lufs(cleaned)
        if np.isfinite(lufs):
            loop = loop * (10.0 ** ((TARGET_BGM_LUFS - lufs) / 20.0))
        tracks[tid] = loop.astype(np.float32)

    bed = np.zeros((n_total, 2), dtype=np.float32)
    i = 0
    while i < len(plan):
        j = i
        while j + 1 < len(plan) and plan[j + 1]["track"] == plan[i]["track"]:
            j += 1
        start = plan[i]["from"]
        end = plan[j]["to"]
        n_seg = int(round((end - start) * SR))
        if n_seg > 0:
            src = tracks[plan[i]["track"]]
            offset = int(round(start * SR)) % len(src) if len(src) else 0
            part = fade(tile_to(src, n_seg, offset), 0.05, 0.05)
            k = int(round(start * SR))
            m = min(len(part), n_total - k)
            if m > 0:
                bed[k:k + m] += part[:m]
        i = j + 1

    env = np.ones(n_total, dtype=np.float32)
    for p in plan:
        if p["marker"] != "SILENT":
            continue
        a = int(round(p["from"] * SR))
        b = int(round(p["to"] * SR))
        env[a:b] = 0.0
    env = smooth(env, max(1, int(0.02 * SR)))
    bed *= env[:, None]

    mode = "static_peak"
    range_db = None
    target_peak_db = None
    pre_lufs = None
    if np.any(bed):
        if music_target_lufs is not None:
            mode = "target_lufs"
            pre = out_dir / "music_bed_preduck.wav"
            write_wav(pre, bed)
            measured = measure_lufs(pre)
            pre_lufs = float(measured) if np.isfinite(measured) else None
            if pre_lufs is not None:
                bed = bed * (10.0 ** ((float(music_target_lufs) - pre_lufs) / 20.0))
            pre.unlink(missing_ok=True)
        else:
            rng = ((routing.get("constraints") or {}).get("music_level_static_db_peak") or [-28, -22])
            lo, hi = float(rng[0]), float(rng[1])
            range_db = [lo, hi]
            target_peak_db = hi
            if voice_peak_db is not None and np.isfinite(voice_peak_db):
                target_peak_db = min(max(voice_peak_db - 19.0, lo), hi)
            peak = float(np.max(np.abs(bed))) if bed.size else 0.0
            if peak > 0:
                bed = bed * ((10.0 ** (target_peak_db / 20.0)) / peak)

    duck_stats = None
    if duck_db and float(duck_db) > 0 and voice_bus is not None and np.any(bed):
        v = np.abs(voice_bus if voice_bus.ndim == 1 else voice_bus.mean(axis=1)).astype(np.float32)
        envv = smooth(v, max(1, int(0.02 * SR)))
        ref = float(np.percentile(envv, 99)) or 1.0
        thr = ref * (10.0 ** (float(duck_threshold_db) / 20.0))
        act = np.clip((envv - thr) / (0.10 * ref - thr + 1e-9), 0.0, 1.0)
        act = smooth(act, max(1, int(float(duck_release_s) * SR)))
        gain = 10.0 ** (-float(duck_db) * act / 20.0)
        bed = bed * gain[:, None]
        duck_stats = {
            "duck_db": float(duck_db),
            "max_reduction_db": round(float(duck_db) * float(act.max()), 3),
            "active_ratio": round(float(np.mean(act > 0.5)), 3),
            "paused_ratio": round(float(np.mean(act < 0.1)), 3),
            "release_ms": round(float(duck_release_s) * 1000, 1),
            "threshold_db": float(duck_threshold_db),
        }

    write_wav(out_dir / "music_bed.wav", bed)
    final_measured = measure_lufs(out_dir / "music_bed.wav") if np.any(bed) else float("nan")
    final_lufs = float(final_measured) if np.isfinite(final_measured) else None
    peak = float(np.max(np.abs(bed))) if bed.size else 0.0
    (out_dir / "music_level.json").write_text(json.dumps({
        "mode": mode,
        "target_lufs": music_target_lufs,
        "measured_lufs_preduck": pre_lufs,
        "measured_lufs_final": final_lufs,
        "target_music_peak_db": target_peak_db,
        "range_db": range_db,
        "voice_peak_db": voice_peak_db,
        "music_peak_db": round(20.0 * np.log10(peak), 3) if peak > 0 else None,
        "relative_peak_db": round(20.0 * np.log10(peak) - voice_peak_db, 3)
        if peak > 0 and voice_peak_db is not None else None,
        "duck": duck_stats,
    }, indent=2) + "\n")
    return bed


def build_sfx_bus(frames, routing, n_total, out_dir, visual=None):
    allowed = set(routing.get("sfx_allowed") or [])
    transient = [k for k in (routing.get("sfx_transient") or []) if k in allowed]
    ambient = set(routing.get("sfx_ambient") or [])
    bus = np.zeros((n_total, 2), dtype=np.float32)
    cache: dict[tuple[str, float | None], np.ndarray] = {}

    def gen(name: str, dur: float | None = None) -> np.ndarray:
        key = (name, dur)
        if key not in cache:
            fn = sb.KINDS[name]
            x = fn() if dur is None else fn(dur)
            cache[key] = (
                np.column_stack([x, x]).astype(np.float32)
                if x.ndim == 1
                else x.astype(np.float32)
            )
        return cache[key]

    def place(name: str, t: float, gain_db: float):
        if name not in allowed:
            return
        add(bus, fade(gen(name), 0.002, 0.05), t, gain_db)

    # Ambient presets are a bed, never a per-event hit.
    if "electrical_hum" in ambient and "electrical_hum" in allowed:
        hum = tile_to(gen("electrical_hum", 30.0), n_total)
        peak = max(1e-9, float(np.max(np.abs(hum))))
        bus += hum * (10 ** (-34.0 / 20.0)) / peak

    fallback = "sub_thud" if "sub_thud" in transient else (transient[0] if transient else None)
    vmap = {f["id"]: f for f in ((visual or {}).get("frames") or [])}
    events = 0
    for f in frames:
        a = float(f["from"])
        typ = str(f.get("type") or "")
        kind = SFX_BY_TYPE.get(typ, fallback)
        if kind not in transient:
            kind = fallback
        if kind is None:
            continue
        vf = vmap.get(f.get("id"))
        if vf is not None:
            vtype = str(vf.get("type") or "")
            if vtype == "doc":
                stages = (vf.get("doc") or {}).get("stages") or []
                times = [float(st["at"]) for st in stages] if stages else [0.0]
            elif vtype == "type":
                lines = (vf.get("typeSpec") or {}).get("lines") or []
                times = [0.0] if any(str(x).strip() for x in lines) else []
            else:  # card, graph, artifact, live
                times = [0.0]
        else:
            times = be.content_event_times(f)
        for t in times:
            place(kind, a + float(t), -13.0)
            events += 1

    cap_db = float((routing.get("constraints") or {}).get("sfx_level_static_db_peak", -13.0))
    peak_before = float(np.max(np.abs(bus))) if bus.size else 0.0
    if peak_before > 0:
        bus *= (10.0 ** (cap_db / 20.0)) / peak_before
    write_wav(out_dir / "sfx_bus.wav", bus)
    (out_dir / "sfx_level.json").write_text(json.dumps({
        "target_peak_db": cap_db,
        "peak_before_db": round(20.0 * np.log10(peak_before), 3) if peak_before > 0 else None,
        "events": events,
        "visual_only": bool(vmap),
    }, indent=2) + "\n")
    return bus


def mix_and_master(voice_bus, bed, sfx_bus, routing, out_dir, final_path: Path):
    mix = np.column_stack([voice_bus, voice_bus]) if voice_bus.ndim == 1 else voice_bus
    mix = mix + bed + sfx_bus
    pre = out_dir / "pre_master.wav"
    write_wav(pre, mix)

    measured = measure_lufs(pre)
    target_lufs = float(routing["master"]["lufs"])
    gain_db = target_lufs - measured if np.isfinite(measured) else 0.0

    master = routing["master"]
    true_peak = float(master.get("true_peak", master.get("true_peak_db", -1.4)))
    # alimiter limits sample peaks; inter-sample (true) peaks read ~0.5-0.6 dB
    # hotter. Keep a safety margin so ebur128 TPK stays at/below master.true_peak.
    tp_margin_db = 0.6
    limit = 10.0 ** ((true_peak - tp_margin_db) / 20.0)

    final = final_path
    final.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(pre),
        "-af", f"volume={gain_db:.3f}dB,alimiter=limit={limit:.4f}:level=false",
        "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(final),
    ], check=True)
    return final, measured, gain_db, target_lufs, true_peak


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", default=os.environ.get("EPISODE_JSON"),
                    help="brief timeline JSON (required; no pilot is hardcoded)")
    ap.add_argument("--routing", default=str(ROUTING_DEFAULT))
    ap.add_argument("--out", default=str(ROOT / "out" / "episode"))
    ap.add_argument("--output", default=None,
                    help="final mix path (default: public/audio/episode_final.wav)")
    ap.add_argument("--music-target-lufs", type=float, default=None,
                    help="override static music peak with target bed LUFS (smoke experiment)")
    ap.add_argument("--music-duck-db", type=float, default=None,
                    help="override routing music_level.sidechain_db (0 disables)")
    ap.add_argument("--visual-data", default=str(ROOT / "src" / "forensic" / "episode" / "hsbc_v32.json"),
                    help="built visual data for SFX placement (doc stages, type/card appearances)")
    ap.add_argument("--dry-run", action="store_true",
                    help="load + validate routing/episode and print the plan, no audio")
    args = ap.parse_args()

    if not args.episode:
        ap.error("--episode is required (pilot not selected; pass the brief timeline JSON)")

    routing = load_json(Path(args.routing))
    validate_routing(routing)
    music_cfg = routing.get("music_level") or {}
    music_target = args.music_target_lufs if args.music_target_lufs is not None else music_cfg.get("target_lufs")
    music_duck = args.music_duck_db if args.music_duck_db is not None else float(music_cfg.get("sidechain_db") or 0.0)
    duck_release = float(music_cfg.get("sidechain_release_ms", 150)) / 1000.0
    duck_threshold = float(music_cfg.get("sidechain_threshold_db", -35.0))
    try:
        ep = bj.load_brief(Path(args.episode))
    except bj.BriefFormatError as exc:
        ap.error(str(exc))
    frames = ep["frames"]
    validate_markers(frames, routing)
    pillar = validate_episode_contract(ep, routing, frames)
    verdict_warnings = validate_verdict_cards(frames, routing)

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    clean_dir = out_dir / "clean"
    clean_dir.mkdir(parents=True, exist_ok=True)

    total = float(ep["duration"])
    n_total = int(round(total * SR))
    catalog = load_json(CATALOG)
    plan = plan_music(frames, routing, pillar)
    content_events = sum(be.content_event_count(f) for f in frames)

    if args.dry_run:
        counts = {}
        for p in plan:
            counts[p["marker"]] = counts.get(p["marker"], 0) + 1
        print(json.dumps({
            "episode": str(args.episode),
            "pillar": pillar,
            "total_s": total,
            "content_events": content_events,
            "content_events_per_min": round(content_events / total * 60.0, 2) if total else None,
            "marker_counts": counts,
            "tracks": sorted({p["track"] for p in plan}),
            "verdict_warnings": verdict_warnings,
            "plan": plan,
        }, indent=2))
        return 0

    voice_bus, voice_rows = build_voice_bus(frames, out_dir, n_total)
    voice_peak_db = 20.0 * np.log10(max(1e-9, float(np.max(np.abs(voice_bus)))))
    bed = build_music_bed(frames, plan, routing, catalog, n_total, clean_dir, out_dir,
                          voice_peak_db=voice_peak_db, voice_bus=voice_bus,
                          music_target_lufs=music_target, duck_db=music_duck,
                          duck_release_s=duck_release, duck_threshold_db=duck_threshold)
    visual = json.loads(Path(args.visual_data).read_text()) if Path(args.visual_data).exists() else None
    sfx_bus = build_sfx_bus(frames, routing, n_total, out_dir, visual)
    final_path = Path(args.output) if args.output else (ROOT / "public" / "audio" / "episode_final.wav")
    final, measured, gain_db, target_lufs, true_peak = mix_and_master(
        voice_bus, bed, sfx_bus, routing, out_dir, final_path
    )

    report = {
        "pillar": pillar,
        "total_s": total,
        "content_events": content_events,
        "content_events_per_min": round(content_events / total * 60.0, 2) if total else None,
        "measured_lufs_pre": round(float(measured), 3) if np.isfinite(measured) else None,
        "gain_db": round(float(gain_db), 3),
        "target_lufs": target_lufs,
        "target_tp": true_peak,
        "music_target_lufs": music_target,
        "music_duck_db": music_duck,
        "voices": voice_rows,
        "music_markers": {
            m: sum(1 for p in plan if p["marker"] == m) for m in ("BED", "DUCK", "SILENT")
        },
        "tracks_used": sorted({p["track"] for p in plan}),
        "sfx_transient": routing.get("sfx_transient", []),
        "sfx_ambient": routing.get("sfx_ambient", []),
        "verdict_warnings": verdict_warnings,
        "release_islands": 0,
    }
    (out_dir / "audio_report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: report[k] for k in (
        "pillar", "total_s", "content_events", "content_events_per_min",
        "measured_lufs_pre", "gain_db", "target_lufs")}, indent=2))
    if verdict_warnings:
        print("WARN verdict cards:", json.dumps(verdict_warnings, ensure_ascii=False))
    print("wrote", final)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
