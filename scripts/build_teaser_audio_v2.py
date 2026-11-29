#!/usr/bin/env python3
"""v2 audio: same voices, fully synthesized forensic SFX layer.

Removes all stock cinematic cues (paper rustle, marker scratch, coins,
braam, whoosh, riser, pitch sweeps). Uses short, dry, low-frequency
textures only. Writes the final mix, voice bus and SFX bus for QC.
"""
from __future__ import annotations
import json, math, subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
DUR = 27.0
N = int(SR * DUR)

SCENES = [
    ("f1_docket", 0.0, 3.4, 0.35),
    ("f2_cfpb", 3.4, 7.7, 3.65),
    ("f3_card", 7.7, 10.9, 8.20),
    ("f4_sankey", 10.9, 14.6, 11.05),
    ("f5_evolve", 14.6, 18.5, 14.80),
    ("f6_card", 18.5, 22.3, 19.00),
    ("f7_card", 22.3, 25.5, 22.80),
    ("f8_echo", 25.5, 27.0, 25.60),
]

def load(path: Path) -> np.ndarray:
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"
    ])
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)

def trim(x: np.ndarray, thresh_db=-45.0, pad=0.03) -> np.ndarray:
    if x.size == 0: return x
    thr = 10 ** (thresh_db / 20) * (np.max(np.abs(x)) or 1.0)
    idx = np.where(np.abs(x) > thr)[0]
    if idx.size == 0: return x
    a = max(0, idx[0] - int(pad * SR)); b = min(len(x), idx[-1] + int(pad * SR))
    return x[a:b]

def write_wav(path: Path, x: np.ndarray, sr=SR, stereo=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(x, -1, 1)
    pcm = (pcm * 32767).astype(np.int16)
    import wave
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2 if stereo else 1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(pcm.tobytes())

def process_voice(raw_path: Path, out_path: Path) -> np.ndarray:
    x = trim(load(raw_path))
    tmp = out_path.with_suffix(".trim.wav")
    write_wav(tmp, x)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(tmp),
        "-af", "highpass=f=75,acompressor=threshold=-18dB:ratio=8:attack=1:release=50,volume=4dB,alimiter=limit=0.65:level=false",
        "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(out_path)
    ], check=True)
    tmp.unlink(missing_ok=True)
    y = load(out_path)
    rms = np.sqrt(np.mean(y ** 2)) or 1e-9
    y = y / rms * (10 ** (-19.5 / 20.0))
    peak = np.max(np.abs(y)) or 1.0
    if peak > 0.72:
        y = y / peak * 0.72
    write_wav(out_path, y)
    return y

def add(dst: np.ndarray, src: np.ndarray, t: float, gain_db: float, pan: float = 0.0):
    if t >= DUR or src.size == 0: return
    i = int(round(t * SR)); n = min(src.size, N - i)
    if n <= 0: return
    g = 10 ** (gain_db / 20)
    seg = src[:n] * g
    dst[i:i+n, 0] += seg * math.sqrt((1 - pan) / 2) * math.sqrt(2)
    dst[i:i+n, 1] += seg * math.sqrt((1 + pan) / 2) * math.sqrt(2)

def fade(x: np.ndarray, in_s=0.01, out_s=0.04) -> np.ndarray:
    y = x.copy(); a = int(in_s*SR); b = int(out_s*SR)
    if a < len(y): y[:a] *= np.linspace(0,1,a)
    if b < len(y): y[-b:] *= np.linspace(1,0,b)
    return y

def main():
    work = ROOT / "public" / "scenes" / "processed_v2"
    work.mkdir(parents=True, exist_ok=True)
    voices = {}
    for sid, start, end, sp in SCENES:
        voices[sid] = process_voice(ROOT / "public" / "scenes" / f"{sid}.wav", work / f"{sid}.wav")
        print(f"voice {sid}: {voices[sid].size/SR:.3f}s")

    voice_bus = np.zeros(N)
    for sid, start, end, sp in SCENES:
        y = voices[sid]; i = int(round(sp*SR)); n = min(y.size, N-i)
        voice_bus[i:i+n] += y[:n]

    sfx_dir = ROOT / "public" / "audio_bank" / "sfx_v2"
    names = ["sub_bed","electrical_hum","tape_hiss","mechanical_click","paper_thud",
             "marker_dry","ledger_tick","impact_soft","sub_thump","data_pulse",
             "flow_texture","room_tone","paper_slide"]
    sfx = {n: load(sfx_dir / f"{n}.wav") for n in names}

    # continuous, very low beds
    sub = np.zeros(N); eh = np.zeros(N); hiss = np.zeros(N); room = np.zeros(N)
    for name, dst, scale in [("sub_bed", sub, 0.040), ("electrical_hum", eh, 0.030),
                             ("tape_hiss", hiss, 0.010), ("room_tone", room, 0.012)]:
        src = sfx[name]
        for k in range(0, N, src.size):
            n = min(src.size, N-k); dst[k:k+n] += src[:n]
        dst *= scale / (np.max(np.abs(dst)) or 1.0)

    # duck the sub bed and hiss under speech; keep electrical hum constant at -30 dB
    env = np.convolve(np.abs(voice_bus), np.ones(int(0.09*SR))/int(0.09*SR), mode="same")
    env = np.convolve(env, np.ones(int(0.30*SR))/int(0.30*SR), mode="same")
    q = np.clip(env / (np.max(env) or 1.0), 0, 1)
    duck = 10 ** (-8.0/20.0 * q)
    sub *= duck; hiss *= duck; room *= duck

    def gate(x, a, b, level=0.0):
        i, j = int(a*SR), int(b*SR); x[i:j] *= level
    # pre-card silence (7.2-8.2) keeps only electrical_hum at -30 dB
    gate(sub, 7.20, 8.20); gate(hiss, 7.20, 8.20); gate(room, 7.20, 8.20)
    gate(eh, 7.20, 8.20, 1.0)
    # full silence before the final verdict, and the vacuum after it
    for arr in (sub, eh, hiss, room):
        gate(arr, 22.10, 22.80); gate(arr, 24.22, 25.50); gate(arr, 26.94, 27.0)
    gate(sub, 0.0, 0.05); gate(hiss, 0.0, 0.05)

    sfx_bus = np.zeros((N, 2))
    for arr in (sub, eh, hiss, room):
        sfx_bus[:, 0] += arr; sfx_bus[:, 1] += arr

    # dry, short cues -- no risers, whooshes, pitch sweeps, coins or braams
    add(sfx_bus, fade(sfx["impact_soft"], 0.002, 0.10), 0.00, -6.0)
    add(sfx_bus, fade(sfx["paper_thud"], 0.002, 0.06), 0.04, -10.0)
    add(sfx_bus, fade(sfx["marker_dry"], 0.003, 0.05), 0.55, -14.0)

    add(sfx_bus, fade(sfx["paper_thud"], 0.002, 0.06), 3.44, -12.0)
    add(sfx_bus, fade(sfx["marker_dry"], 0.003, 0.05), 4.35, -13.0)
    add(sfx_bus, fade(sfx["data_pulse"], 0.003, 0.03), 4.55, -22.0)
    # no riser at 6.9-7.7: electrical_hum only, at -30 dB

    add(sfx_bus, fade(sfx["impact_soft"], 0.002, 0.10), 8.20, -4.0)
    add(sfx_bus, fade(sfx["sub_thump"], 0.002, 0.08), 8.20, -7.0)

    add(sfx_bus, fade(sfx["flow_texture"], 0.15, 0.20), 10.90, -20.0)
    for t in (11.20, 11.80, 12.40, 13.00):
        add(sfx_bus, fade(sfx["ledger_tick"], 0.003, 0.02), t, -26.0)
    add(sfx_bus, fade(sfx["impact_soft"], 0.002, 0.10), 13.35, -6.0)
    add(sfx_bus, fade(sfx["sub_thump"], 0.002, 0.08), 13.35, -9.0)
    add(sfx_bus, fade(sfx["data_pulse"], 0.003, 0.03), 13.35, -14.0)

    add(sfx_bus, fade(sfx["paper_thud"], 0.002, 0.06), 14.64, -12.0)
    add(sfx_bus, fade(sfx["marker_dry"], 0.003, 0.05), 15.35, -13.0)
    add(sfx_bus, fade(sfx["paper_slide"], 0.003, 0.04), 14.85, -20.0)

    add(sfx_bus, fade(sfx["impact_soft"], 0.002, 0.10), 19.00, -4.0)
    add(sfx_bus, fade(sfx["sub_thump"], 0.002, 0.08), 19.00, -7.0)

    add(sfx_bus, fade(sfx["impact_soft"], 0.002, 0.10), 22.80, -2.0)
    add(sfx_bus, fade(sfx["sub_thump"], 0.002, 0.08), 22.80, -5.0)

    add(sfx_bus, fade(sfx["impact_soft"], 0.002, 0.10), 25.50, -9.0)
    add(sfx_bus, fade(sfx["paper_thud"], 0.002, 0.06), 25.53, -12.0)
    add(sfx_bus, fade(sfx["marker_dry"], 0.003, 0.05), 25.90, -13.0)

    mix = np.zeros((N, 2))
    for ch in range(2):
        mix[:, ch] += voice_bus
    mix += sfx_bus
    mix = mix / (np.max(np.abs(mix)) or 1.0) * 0.95

    out_dir = ROOT / "out" / "analysis"; out_dir.mkdir(parents=True, exist_ok=True)
    write_wav(out_dir / "voice_bus_v2.wav", (voice_bus / (np.max(np.abs(voice_bus)) or 1.0) * 0.9), stereo=False)
    write_wav(out_dir / "sfx_bus_v2.wav", sfx_bus / (np.max(np.abs(sfx_bus)) or 1.0) * 0.9, stereo=True)
    raw_path = ROOT / "public" / "audio" / "teaser_mix_raw_v2.wav"
    write_wav(raw_path, mix, stereo=True)

    final = ROOT / "public" / "audio" / "teaser_final_v2.wav"
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw_path),
        "-af", "loudnorm=I=-15.2:TP=-1.5:LRA=11,afade=t=out:st=26.96:d=0.04",
        "-t", "27.0", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(final)
    ], check=True)

    timeline = {
        "fps": 30, "durationInFrames": 810, "durationSeconds": 27.0,
        "scenes": [
            {"id": sid, "start": start, "end": end, "startFrame": round(start*30),
             "endFrame": round(end*30), "speechStart": sp,
             "speechDuration": round(voices[sid].size/SR, 3)}
            for sid, start, end, sp in SCENES
        ],
        "audio": {"file": "audio/teaser_final_v2.wav", "targetLufs": -15}
    }
    (ROOT / "public" / "audio" / "teaser_timeline_v2.json").write_text(json.dumps(timeline, indent=2) + "\n")
    print("wrote", final)

if __name__ == "__main__":
    main()
