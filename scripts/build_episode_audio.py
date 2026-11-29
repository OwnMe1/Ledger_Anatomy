#!/usr/bin/env python3
"""Build the 14:00 Synapse episode audio from the episode timeline.

- voice scenes are synthesized separately (public/episode/voice/*.wav)
- music bed is assembled from audio_routing.json ledger segments
- SFX are synthesized/local only (public/audio_bank/sfx_v2)
- final mix: -15.5 LUFS, TP -1.4 dBFS
"""
from __future__ import annotations
import json, math, subprocess, sys
from pathlib import Path
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
EP = ROOT / "src" / "forensic" / "episode" / "episode.json"
ROUTING = ROOT / "public" / "audio_bank" / "audio_routing.json"
OUT = ROOT / "out" / "episode"
CLEAN = OUT / "clean"
OUT.mkdir(parents=True, exist_ok=True)
CLEAN.mkdir(parents=True, exist_ok=True)

ep = json.loads(EP.read_text())
routing = json.loads(ROUTING.read_text())
TOTAL = float(ep["duration"])
N = int(round(TOTAL * SR))

def load(path: Path, mono: bool = False) -> np.ndarray:
    x, sr = sf.read(str(path), always_2d=True, dtype="float32")
    if sr != SR:
        raise RuntimeError(f"sample rate {sr} != {SR}: {path}")
    if mono:
        return x.mean(axis=1).astype(np.float32)
    return x.astype(np.float32)

def write(path: Path, x: np.ndarray):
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
            dst[i:i+n] += seg * g
        else:
            dst[i:i+n, 0] += seg * g * math.sqrt((1 - pan) / 2) * math.sqrt(2)
            dst[i:i+n, 1] += seg * g * math.sqrt((1 + pan) / 2) * math.sqrt(2)
    else:
        if dst.ndim == 1:
            dst[i:i+n] += seg.mean(axis=1) * g
        else:
            dst[i:i+n] += seg * g

def fade(x: np.ndarray, in_s=0.0, out_s=0.0) -> np.ndarray:
    y = x.copy()
    a = int(round(in_s * SR)); b = int(round(out_s * SR))
    if a > 0 and a < len(y):
        y[:a] *= np.linspace(0, 1, a, dtype=np.float32)[:, None] if y.ndim == 2 else np.linspace(0, 1, a, dtype=np.float32)
    if b > 0 and b < len(y):
        env = np.linspace(1, 0, b, dtype=np.float32)
        if y.ndim == 2:
            y[-b:] *= env[:, None]
        else:
            y[-b:] *= env
    return y

def process_voice(src: Path, dst: Path) -> np.ndarray:
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(src),
        "-af", "highpass=f=75,acompressor=threshold=-18dB:ratio=8:attack=1:release=50,volume=4dB,alimiter=limit=0.65:level=false",
        "-ar", str(SR), "-ac", "1", "-c:a", "pcm_f32le", str(dst)
    ], check=True)
    y = load(dst, mono=True)
    rms = float(np.sqrt(np.mean(y * y))) or 1e-9
    y = y / rms * (10 ** (-19.5 / 20.0))
    peak = float(np.max(np.abs(y))) or 1.0
    if peak > 0.72:
        y = y / peak * 0.72
    return y.astype(np.float32)

def clean_track(source_id: str) -> Path:
    src = routing["sources"][source_id]
    out = CLEAN / f"source_{source_id}.wav"
    chain = routing["track_chain"]
    stages = 2 if int(chain.get("highpass_poles", 2)) >= 4 else 1
    filters = [f"highpass=f={chain['highpass_hz']}:p=2"] * stages
    for band in chain["eq"]:
        filters.append(f"equalizer=f={band['freq_hz']}:t=q:w={band['q']}:g={band['gain_db']}")
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(ROOT / src["file"]),
        "-af", ",".join(filters), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(out)
    ], check=True)
    return out

def lowpass_slice(src: np.ndarray, start_s: float, duration_s: float, cutoff_hz: float, order: int) -> np.ndarray:
    from scipy import signal
    a = int(round(start_s * SR)); n = int(round(duration_s * SR))
    seg = src[a:a+n].copy()
    if len(seg) < n:
        seg = np.pad(seg, ((0, n - len(seg)), (0, 0)))
    sos = signal.butter(order, cutoff_hz, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, seg, axis=0).astype(np.float32)

# ---- voice bus ----
voice_bus = np.zeros(N, dtype=np.float32)
voice_rows = []
for f in ep["frames"]:
    v = f.get("voice") or {}
    text = (v.get("text") or "").strip()
    if not text:
        continue
    src = ROOT / "public" / "episode" / "voice" / f"{f['id']}.wav"
    if not src.exists():
        raise RuntimeError(f"missing TTS {src}")
    y = process_voice(src, OUT / f"voice_{f['id']}.wav")
    start = float(f["from"]) + float(v.get("silence_before") or 0.0)
    add(voice_bus, y, start, 0.0)
    voice_rows.append({
        "id": f["id"], "frame_start": f["from"], "voice_start": round(start, 3),
        "duration": round(len(y) / SR, 3), "voice_end": round(start + len(y) / SR, 3),
        "frame_end": f["to"], "speaker": v.get("speaker"), "text": text,
    })
write(OUT / "voice_bus.wav", voice_bus)
(OUT / "voice_timeline.json").write_text(json.dumps({"total_s": TOTAL, "scenes": voice_rows}, indent=2) + "\n")

# ---- music bed ----
tracks = {sid: load(clean_track(sid)) for sid in ("3", "5")}
led = routing["routing"]["ledger"]
bed = np.zeros((N, 2), dtype=np.float32)
for seg in led.get("segments", []):
    a = float(seg["slot_start_s"]); b = float(seg["slot_end_s"])
    n = int(round((b - a) * SR))
    src = tracks[str(seg["source"])]
    s0 = int(round(float(seg["loop_start_s"]) * SR))
    part = src[s0:s0+n].copy()
    if len(part) < n:
        part = np.pad(part, ((0, n - len(part)), (0, 0)))
    part = fade(part, float(seg.get("fade_in_s", 0.0)), float(seg.get("fade_out_s", 0.0)))
    i = int(round(a * SR))
    bed[i:i+len(part)] += part[:max(0, len(bed) - i)]

for seg in led.get("release_islands", []):
    a = float(seg["slot_start_s"]); b = float(seg["slot_end_s"])
    src = tracks[str(seg["source"])]
    part = lowpass_slice(src, float(seg["loop_start_s"]), b - a, float(seg["lowpass_hz"]), int(seg.get("lowpass_order", 2)))
    part = fade(part, float(seg.get("fade_in_s", 0.0)), float(seg.get("fade_out_s", 0.0)))
    i = int(round(a * SR))
    bed[i:i+len(part)] += part[:max(0, len(bed) - i)]

# base level
loud = 20.0 * math.log10(max(1e-9, float(np.sqrt(np.mean(bed * bed)))))
bed *= 10.0 ** ((float(routing.get("music_base_lufs", -20.0)) - loud) / 20.0)

# fast sidechain: 20 ms frames, attack/release smoothing, then interpolate
sc = routing["sidechain"]
frame = max(1, int(0.020 * SR))
frames = int(math.ceil(N / frame))
pad = np.zeros(frames * frame, dtype=np.float32)
pad[:N] = np.abs(voice_bus)
rms = np.sqrt(np.mean(pad.reshape(frames, frame) ** 2, axis=1) + 1e-12)
db = 20.0 * np.log10(rms + 1e-9)
over = np.maximum(0.0, db - float(sc["threshold_db"]))
gr_db = np.minimum(over * (1.0 - 1.0 / float(sc["ratio"])), -abs(float(sc["max_gr_db"])))
target = (10.0 ** (-gr_db / 20.0)).astype(np.float32)
att = 1.0 - math.exp(-1.0 / (float(sc["attack_ms"]) / 1000.0 * (SR / frame)))
rel = 1.0 - math.exp(-1.0 / (float(sc["release_ms"]) / 1000.0 * (SR / frame)))
env = np.empty(frames, dtype=np.float32)
e = float(target[0])
for i in range(frames):
    a = att if target[i] < e else rel
    e = e + a * (float(target[i]) - e)
    env[i] = e
gain = np.interp(np.arange(N), np.arange(frames) * frame, env).astype(np.float32)
bed *= gain[:, None]
write(OUT / "music_bed.wav", bed)

# ---- SFX bus ----
sfx_dir = ROOT / "public" / "audio_bank" / "sfx_v2"
sfx = {n: load(sfx_dir / f"{n}.wav") for n in [
    "electrical_hum", "paper_thud", "marker_dry", "impact_soft", "sub_thump",
    "ledger_tick", "data_pulse", "flow_texture", "paper_slide"
]}
sfx_bus = np.zeros((N, 2), dtype=np.float32)

# continuous low hum (DNA); keep it low and constant
hum = load(sfx_dir / "electrical_hum.wav", mono=True)
hum_loop = np.zeros(N, dtype=np.float32)
for k in range(0, N, len(hum)):
    n = min(len(hum), N - k)
    hum_loop[k:k+n] += hum[:n]
hum_loop *= 10 ** (-34.0 / 20.0) / (max(1e-9, float(np.max(np.abs(hum_loop)))) )
sfx_bus[:, 0] += hum_loop; sfx_bus[:, 1] += hum_loop

for f in ep["frames"]:
    a = float(f["from"])
    if f["type"] == "doc":
        add(sfx_bus, fade(sfx["paper_thud"], 0.002, 0.06), a + 0.03, -13.0)
        add(sfx_bus, fade(sfx["marker_dry"], 0.003, 0.05), a + 0.28, -15.0)
        add(sfx_bus, fade(sfx["paper_slide"], 0.003, 0.04), a + 0.12, -21.0)
    elif f["type"] == "card":
        add(sfx_bus, fade(sfx["impact_soft"], 0.002, 0.10), a, -4.0)
        add(sfx_bus, fade(sfx["sub_thump"], 0.002, 0.08), a, -7.0)
    elif f["type"] == "graph":
        add(sfx_bus, fade(sfx["data_pulse"], 0.003, 0.03), a + 0.20, -24.0)
        add(sfx_bus, fade(sfx["ledger_tick"], 0.003, 0.02), a + 0.75, -27.0)
        if f.get("graph", {}).get("kind") == "sankey":
            add(sfx_bus, fade(sfx["flow_texture"], 0.15, 0.20), a, -22.0)

# duck hum under speech a little
speech_env = np.abs(voice_bus)
win = int(0.25 * SR)
speech_env = np.convolve(speech_env, np.ones(win, dtype=np.float32) / win, mode="same")
q = np.clip(speech_env / (float(np.max(speech_env)) or 1.0), 0, 1)
hum_duck = (1.0 - 0.35 * q).astype(np.float32)
sfx_bus[:, 0] *= hum_duck; sfx_bus[:, 1] *= hum_duck
write(OUT / "sfx_bus.wav", sfx_bus)

# ---- mix + master ----
pre = OUT / "pre_master.wav"
subprocess.run([
    "ffmpeg", "-y", "-v", "error",
    "-i", str(OUT / "voice_bus.wav"), "-i", str(OUT / "music_bed.wav"), "-i", str(OUT / "sfx_bus.wav"),
    "-filter_complex",
    "[0:a]pan=stereo|c0=c0|c1=c0[v];[1:a][2:a][v]amix=inputs=3:weights=1 1 1:normalize=0[m]",
    "-map", "[m]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(pre)
], check=True)

import pyloudnorm
x, sr = sf.read(str(pre), always_2d=True, dtype="float64")
meter = pyloudnorm.Meter(sr)
measured = meter.integrated_loudness(x)
target_lufs = float(routing["master"]["lufs"])
gain_db = target_lufs - measured
final = ROOT / "public" / "audio" / "episode_final.wav"
subprocess.run([
    "ffmpeg", "-y", "-v", "error", "-i", str(pre),
    "-af", f"volume={gain_db:.3f}dB,alimiter=limit=0.85:level=false",
    "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(final)
], check=True)

report = {
    "total_s": TOTAL,
    "measured_lufs_pre": round(float(measured), 3),
    "gain_db": round(float(gain_db), 3),
    "target_lufs": target_lufs,
    "target_tp": routing["master"]["true_peak_db"],
    "voices": voice_rows,
    "music_segments": len(led.get("segments", [])),
    "release_islands": len(led.get("release_islands", [])),
}
(OUT / "audio_report.json").write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps({k: report[k] for k in ("total_s", "measured_lufs_pre", "gain_db", "target_lufs")}, indent=2))
print("wrote", final)
