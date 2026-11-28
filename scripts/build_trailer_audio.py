#!/usr/bin/env python3
"""Build the 12.5 s trailer voice track from the 10 TTS lines."""
import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
TTS = ROOT / "public" / "trailer" / "tts"
OUT = ROOT / "public" / "trailer"
SR = 24000
TOTAL = 12.5
PLACEMENTS = {
    1: 0.10,
    2: 1.20,
    3: 2.00,
    4: 3.50,
    5: None,  # computed from the "out" word of line 4
    6: 5.25,
    7: 6.50,
    8: 7.55,
    9: 8.35,
    10: 9.55,
}
T04_OUT_IN_FILE = 0.943


def load(path):
    x, sr = sf.read(path)
    if x.ndim > 1:
        x = x.mean(axis=1)
    if sr != SR:
        raise RuntimeError(f"unexpected sample rate {sr} for {path}")
    return x.astype(np.float64)


def trim(x, threshold=0.01, pad=0.03):
    win = int(0.01 * SR)
    rms = np.array([np.sqrt(np.mean(x[i : i + win] ** 2)) for i in range(0, len(x) - win, win)])
    voiced = np.where(rms > threshold)[0]
    if len(voiced) == 0:
        return x, 0.0
    start = max(0, voiced[0] * win - int(pad * SR))
    end = min(len(x), (voiced[-1] + 1) * win + int(pad * SR))
    return x[start:end], start / SR


def main():
    lines = {}
    starts = {}
    for number in range(1, 11):
        x = load(TTS / f"t{number:02d}.wav")
        trimmed, trim_start = trim(x)
        lines[number] = trimmed
        starts[number] = trim_start

    t05 = PLACEMENTS[4] + (T04_OUT_IN_FILE - starts[4])
    placements = dict(PLACEMENTS)
    placements[5] = t05

    total_samples = int(TOTAL * SR)
    mix = np.zeros(total_samples, dtype=np.float64)
    for number, at in placements.items():
        y = lines[number]
        begin = int(round(at * SR))
        end = min(total_samples, begin + len(y))
        mix[begin:end] += y[: end - begin]

    peak = float(np.max(np.abs(mix)))
    if peak > 0:
        mix = mix / peak * 0.85

    raw_path = OUT / "voice_raw.wav"
    sf.write(raw_path, mix, SR)
    final_path = OUT / "full_audio.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(raw_path),
            "-af", "highpass=f=75,acompressor=threshold=-18dB:ratio=8:attack=1:release=50,volume=6dB,alimiter=limit=0.65:level=false",
            "-ar", str(SR), "-ac", "1", str(final_path),
        ],
        check=True,
    )
    print("placements", {k: round(v, 3) for k, v in placements.items()})
    print("impact (out) at", round(t05, 3), "s")
    print("wrote", final_path, "duration", sf.info(final_path).duration)


if __name__ == "__main__":
    main()
