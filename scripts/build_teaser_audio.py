#!/usr/bin/env python3
"""Build the 27s teaser audio: per-scene TTS processing, SFX bed, ducking, mastering."""
from __future__ import annotations
import json, math, subprocess, tempfile
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
DUR = 27.0
N = int(SR * DUR)

SCENES = [
    # id, start, end, speech_start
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

def write_wav(path: Path, x: np.ndarray, sr=SR):
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(x, -1, 1)
    pcm = (pcm * 32767).astype(np.int16)
    import wave
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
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
    i = int(round(t * SR))
    n = min(src.size, N - i)
    if n <= 0: return
    g = 10 ** (gain_db / 20)
    seg = src[:n] * g
    dst[i:i+n, 0] += seg * math.sqrt((1 - pan) / 2) * math.sqrt(2)
    dst[i:i+n, 1] += seg * math.sqrt((1 + pan) / 2) * math.sqrt(2)

def fade(x: np.ndarray, in_s=0.02, out_s=0.05) -> np.ndarray:
    y = x.copy(); a = int(in_s*SR); b = int(out_s*SR)
    if a < len(y): y[:a] *= np.linspace(0,1,a)
    if b < len(y): y[-b:] *= np.linspace(1,0,b)
    return y

def main():
    work = ROOT / "public" / "scenes" / "processed"
    work.mkdir(parents=True, exist_ok=True)
    voices = {}
    for sid, start, end, sp in SCENES:
        voices[sid] = process_voice(ROOT / "public" / "scenes" / f"{sid}.wav", work / f"{sid}.wav")
        print(f"voice {sid}: {voices[sid].size/SR:.3f}s")

    # speech bus
    speech = np.zeros(N)
    for sid, start, end, sp in SCENES:
        y = voices[sid]; i = int(round(sp*SR)); n = min(y.size, N-i)
        speech[i:i+n] += y[:n]

    # load sfx
    sfx = {}
    for name in ["sub_pulse","drone","impact","sub_drop","riser","paper_rustle","marker_scratch","money_flow","silence_tail","tick"]:
        sfx[name] = load(ROOT / "public" / "audio_bank" / "sfx" / f"{name}.wav")
    fs = ROOT / "public" / "audio_bank" / "freesound"
    sfx["fs_paper"] = load(fs / "fs_353125.mp3")
    sfx["fs_marker"] = load(fs / "fs_211247.mp3")
    sfx["fs_money"] = load(fs / "fs_334969.mp3")
    sfx["fs_impact"] = load(fs / "fs_825783.mp3")

    # bed: sub pulse over the whole teaser
    bed = np.zeros(N)
    sp = sfx["sub_pulse"]
    for k in range(0, N, sp.size):
        n = min(sp.size, N-k); bed[k:k+n] += sp[:n]
    # low room tone from drone, very quiet, for texture
    dr = sfx["drone"]
    for k in range(0, N, dr.size):
        n = min(dr.size, N-k); bed[k:k+n] += dr[:n] * 0.35
    bed = bed / (np.max(np.abs(bed)) or 1.0) * 0.055  # ~ -25 dBFS peak

    # ducking envelope from speech (8 dB, fast attack / slow release)
    env = np.convolve(np.abs(speech), np.ones(int(0.09*SR))/int(0.09*SR), mode="same")
    env = np.convolve(env, np.ones(int(0.30*SR))/int(0.30*SR), mode="same")
    q = np.clip(env / (np.max(env) or 1.0), 0, 1)
    bed *= 10 ** (-8.0/20.0 * q)

    # gate the bed: pre-card silence, verdict vacuum, final cut
    def gate(a, b, level=0.0):
        i, j = int(a*SR), int(b*SR); bed[i:j] *= level
    gate(7.55, 8.20)       # 0.5s before status card
    gate(22.10, 22.80)     # full silence before final card
    gate(24.22, 25.55)     # vacuum after verdict
    gate(0.0, 0.06)        # let the first impact land
    gate(26.94, 27.0)      # hard cut to black

    mix = np.zeros((N, 2))
    for ch in range(2):
        mix[:, ch] += speech
    # add bed stereo
    mix[:, 0] += bed; mix[:, 1] += bed

    # events
    add(mix, fade(sfx["impact"], 0.001, 0.9), 0.00, -4.0)
    add(mix, fade(sfx["fs_impact"], 0.001, 1.2), 0.00, -9.0)
    add(mix, fade(sfx["fs_paper"], 0.005, 0.2), 0.04, -7.0)
    add(mix, fade(sfx["fs_marker"], 0.005, 0.15), 0.55, -9.0)

    add(mix, fade(sfx["fs_paper"], 0.005, 0.2), 3.44, -11.0)
    add(mix, fade(sfx["drone"], 0.2, 0.4), 3.40, -16.0)
    add(mix, fade(sfx["fs_marker"], 0.005, 0.15), 4.35, -8.0)
    add(mix, fade(sfx["riser"], 0.05, 0.15), 6.90, -13.0)

    add(mix, fade(sfx["impact"], 0.001, 0.9), 8.20, -1.0)
    add(mix, fade(sfx["sub_drop"], 0.005, 1.0), 8.20, -3.0)
    add(mix, fade(sfx["silence_tail"], 0.1, 0.2), 9.90, -8.0)

    add(mix, fade(sfx["fs_money"], 0.05, 0.5), 10.95, -13.0)
    add(mix, fade(sfx["drone"], 0.4, 0.5), 10.90, -17.0)
    add(mix, fade(sfx["impact"], 0.001, 0.9), 13.35, -2.0)
    add(mix, fade(sfx["sub_drop"], 0.005, 1.0), 13.35, -4.0)

    add(mix, fade(sfx["fs_paper"], 0.005, 0.2), 14.64, -8.0)
    add(mix, fade(sfx["fs_marker"], 0.005, 0.15), 15.35, -8.0)
    add(mix, fade(sfx["drone"], 0.4, 0.5), 14.60, -22.0)

    add(mix, fade(sfx["riser"], 0.05, 0.15), 18.15, -11.0)
    add(mix, fade(sfx["impact"], 0.001, 0.9), 19.00, -1.0)
    add(mix, fade(sfx["sub_drop"], 0.005, 1.0), 19.00, -3.0)
    add(mix, fade(sfx["silence_tail"], 0.1, 0.2), 20.90, -9.0)

    add(mix, fade(sfx["impact"], 0.001, 1.0), 22.80, 0.0)
    add(mix, fade(sfx["sub_drop"], 0.005, 1.1), 22.80, -2.0)

    add(mix, fade(sfx["impact"], 0.001, 1.2), 25.50, -6.0)
    add(mix, fade(sfx["fs_paper"], 0.005, 0.2), 25.53, -9.0)
    add(mix, fade(sfx["fs_marker"], 0.005, 0.15), 25.90, -7.0)

    # gentle bus glue and safety
    mix = mix / (np.max(np.abs(mix)) or 1.0) * 0.95
    out_dir = ROOT / "public" / "audio"; out_dir.mkdir(parents=True, exist_ok=True)
    raw_path = out_dir / "teaser_mix_raw.wav"
    # write stereo
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    import wave
    with wave.open(str(raw_path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())

    final = out_dir / "teaser_final.wav"
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw_path),
        "-af", "loudnorm=I=-15:TP=-1.5:LRA=11,afade=t=out:st=26.96:d=0.04",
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
        "audio": {"file": "audio/teaser_final.wav", "targetLufs": -15}
    }
    (out_dir / "teaser_timeline.json").write_text(json.dumps(timeline, indent=2) + "\n")
    print("wrote", final)

if __name__ == "__main__":
    main()
