#!/usr/bin/env python3
"""Build episode audio from a brief timeline under the v3.0 channel contract.

Contract: public/audio_bank/audio_routing.json (schema v3.0, channel level)
  - music: role -> track via roles_to_tracks (bgm_01..07 resolved in catalog.json)
  - markers: BED / DUCK / SILENT come from the episode brief, not from routing
  - SFX: only routing.sfx_allowed, synthesized by scripts/synth_bed.py
  - master: routing.master.lufs / true_peak
No release islands. SILENT > 1.5 s is allowed only on verdict cards.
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
ROUTING_DEFAULT = ROOT / "public" / "audio_bank" / "audio_routing.json"
CATALOG = ROOT / "public" / "audio_bank" / "catalog.json"

sys.path.insert(0, str(ROOT / "scripts"))
import synth_bed as sb  # noqa: E402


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
    if routing.get("schema_version") != "v3.0":
        raise RuntimeError(f"audio_routing schema_version != v3.0: {routing.get('schema_version')!r}")
    if routing.get("release_islands"):
        raise RuntimeError("release_islands must be empty in v3.0")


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
        is_verdict = (
            f.get("type") == "card"
            and (str(card.get("kind", "")).lower() == "verdict" or bool(card.get("verdict")))
        )
        if dur > max_s and not is_verdict:
            violations.append({"id": f.get("id"), "duration_s": round(dur, 3), "type": f.get("type")})
    if violations:
        raise RuntimeError(
            f"SILENT > {max_s}s outside verdict card: {violations} "
            "(v3.0 §10: only verdict cards / <=1.5s vacuum)"
        )


def plan_music(frames: list[dict], routing: dict) -> list[dict]:
    roles = routing.get("roles_to_tracks") or {}
    default_role = "rotation"
    plan = []
    for i, f in enumerate(frames):
        marker = str(f.get("music") or "BED").upper()
        role = f.get("role") or default_role
        tracks = roles.get(role) or roles.get(default_role) or []
        if not tracks:
            raise RuntimeError(f"no tracks configured for role {role!r}")
        plan.append({
            "id": f.get("id"),
            "from": float(f["from"]),
            "to": float(f["to"]),
            "type": f.get("type"),
            "marker": marker,
            "role": role,
            "track": tracks[i % len(tracks)],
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


def build_music_bed(frames, plan, routing, catalog, n_total, clean_dir, out_dir):
    id_to_file = {
        e["id"]: e["file"]
        for e in catalog.get("entries", [])
        if str(e.get("id", "")).startswith("bgm") and e.get("file")
    }
    tracks = {}
    for tid in {p["track"] for p in plan}:
        rel = id_to_file.get(tid)
        if not rel:
            raise RuntimeError(f"bgm {tid} not found in catalog.json")
        tracks[tid] = load_wav(clean_bgm(tid, rel, clean_dir))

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
            part = fade(tile_to(tracks[plan[i]["track"]], n_seg), 0.05, 0.05)
            k = int(round(start * SR))
            m = min(len(part), n_total - k)
            if m > 0:
                bed[k:k + m] += part[:m]
        i = j + 1

    duck_db = float(((routing.get("music_markers") or {}).get("DUCK") or {}).get("duck_db", -9))
    duck_gain = 10.0 ** (duck_db / 20.0)
    env = np.ones(n_total, dtype=np.float32)
    for p in plan:
        a = int(round(p["from"] * SR))
        b = int(round(p["to"] * SR))
        g = 0.0 if p["marker"] == "SILENT" else (duck_gain if p["marker"] == "DUCK" else 1.0)
        env[a:b] = g
    env = smooth(env, max(1, int(0.02 * SR)))
    bed *= env[:, None]
    if np.any(bed):
        bed = normalize_rms(bed, -24.0)
    write_wav(out_dir / "music_bed.wav", bed)
    return bed


def build_sfx_bus(frames, routing, n_total, out_dir):
    allowed = set(routing.get("sfx_allowed") or [])
    bus = np.zeros((n_total, 2), dtype=np.float32)

    def gen(name: str, dur: float | None = None) -> np.ndarray:
        fn = sb.KINDS[name]
        x = fn() if dur is None else fn(dur)
        return np.column_stack([x, x]).astype(np.float32) if x.ndim == 1 else x.astype(np.float32)

    def place(name: str, t: float, gain_db: float):
        if name not in allowed:
            return
        add(bus, fade(gen(name), 0.002, 0.05), t, gain_db)

    if "electrical_hum" in allowed:
        hum = tile_to(gen("electrical_hum", 30.0), n_total)
        peak = max(1e-9, float(np.max(np.abs(hum))))
        bus += hum * (10 ** (-34.0 / 20.0)) / peak

    for f in frames:
        a = float(f["from"])
        typ = f.get("type")
        if typ == "doc":
            place("paper_noise", a + 0.03, -13.0)
            place("marker_noise", a + 0.28, -16.0)
        elif typ == "card":
            place("sub_thud", a, -5.0)
            if str((f.get("card") or {}).get("kind", "")).lower() == "verdict":
                place("sub_thud", a, -3.0)
        elif typ == "graph":
            place("hdd_click", a + 0.15, -22.0)
            place("relay_click", a + 0.60, -24.0)

    write_wav(out_dir / "sfx_bus.wav", bus)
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
    limit = 10.0 ** (true_peak / 20.0)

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
    ap.add_argument("--dry-run", action="store_true",
                    help="load + validate routing/episode and print the plan, no audio")
    args = ap.parse_args()

    if not args.episode:
        ap.error("--episode is required (pilot not selected; pass the brief timeline JSON)")

    routing = load_json(Path(args.routing))
    validate_routing(routing)
    ep = load_json(Path(args.episode))
    frames = ep["frames"]
    validate_markers(frames, routing)

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    clean_dir = out_dir / "clean"
    clean_dir.mkdir(parents=True, exist_ok=True)

    total = float(ep["duration"])
    n_total = int(round(total * SR))
    catalog = load_json(CATALOG)
    plan = plan_music(frames, routing)

    if args.dry_run:
        counts = {}
        for p in plan:
            counts[p["marker"]] = counts.get(p["marker"], 0) + 1
        print(json.dumps({
            "episode": str(args.episode),
            "total_s": total,
            "marker_counts": counts,
            "tracks": sorted({p["track"] for p in plan}),
            "plan": plan,
        }, indent=2))
        return 0

    voice_bus, voice_rows = build_voice_bus(frames, out_dir, n_total)
    bed = build_music_bed(frames, plan, routing, catalog, n_total, clean_dir, out_dir)
    sfx_bus = build_sfx_bus(frames, routing, n_total, out_dir)
    final_path = Path(args.output) if args.output else (ROOT / "public" / "audio" / "episode_final.wav")
    final, measured, gain_db, target_lufs, true_peak = mix_and_master(
        voice_bus, bed, sfx_bus, routing, out_dir, final_path
    )

    report = {
        "total_s": total,
        "measured_lufs_pre": round(float(measured), 3) if np.isfinite(measured) else None,
        "gain_db": round(float(gain_db), 3),
        "target_lufs": target_lufs,
        "target_tp": true_peak,
        "voices": voice_rows,
        "music_markers": {
            m: sum(1 for p in plan if p["marker"] == m) for m in ("BED", "DUCK", "SILENT")
        },
        "tracks_used": sorted({p["track"] for p in plan}),
        "sfx_allowed": routing.get("sfx_allowed", []),
        "release_islands": 0,
    }
    (out_dir / "audio_report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: report[k] for k in ("total_s", "measured_lufs_pre", "gain_db", "target_lufs")}, indent=2))
    print("wrote", final)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
