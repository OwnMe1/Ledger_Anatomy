#!/usr/bin/env python3
"""Mix trailer voice + music/SFX slots into a 12.5 s limited master."""
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SR = 24000
TOTAL = 12.5


def load(path):
    x, _ = librosa.load(str(ROOT / path), sr=SR, mono=True)
    return x.astype(np.float64)


def place(mix, x, at, volume, start=0.0, duration=None):
    if start > 0:
        x = x[int(start * SR):]
    if duration is not None:
        x = x[: int(duration * SR)]
    begin = int(at * SR)
    end = min(len(mix), begin + len(x))
    if end > begin:
        mix[begin:end] += x[: end - begin] * volume


def main():
    voice = load("public/trailer/full_audio.wav")
    mix = np.zeros(int(TOTAL * SR), dtype=np.float64)
    end = min(len(mix), len(voice))
    mix[:end] += voice[:end]

    place(mix, load("public/audio_bank/slot_a_sub.wav"), 0.0, 0.22, 0.0, 1.2)
    place(mix, load("public/audio_bank/slot_a_sub.wav"), 7.5, 0.12, 0.0, 0.9)
    place(mix, load("public/audio_bank/slot_a_sub.wav"), 8.4, 0.15, 0.0, 1.1)
    place(mix, load("public/audio_bank/slot_a2_dry_kick.wav"), 4.3, 0.18, 0.0, 1.2)
    place(mix, load("public/audio_bank/slot_e_memories.mp3"), 5.5, 0.2, 0.0, 0.9)
    place(mix, load("public/audio_bank/slot_g_ambient_pad.mp3"), 9.5, 0.16, 0.0, 3.0)
    place(mix, load("public/audio_bank/sfx_riser.mp3"), 1.2, 0.3, 6.4, 1.7)

    impact = load("public/audio_bank/sfx_impact_metal.mp3")
    sub = load("public/audio_bank/sfx_subdrop.wav")
    place(mix, impact, 0.05, 0.35, 0.0, 1.2)
    place(mix, impact, 4.193, 0.55)
    place(mix, sub, 4.193, 0.55)
    place(mix, impact, 4.3, 0.4)
    place(mix, impact, 4.7, 0.5)
    place(mix, impact, 5.1, 0.65)
    place(mix, impact, 7.4, 0.5)

    peak = float(np.max(np.abs(mix)))
    if peak > 0:
        mix = mix / peak
    mix = np.tanh(mix * 1.25) / np.tanh(1.25) * 0.89

    out = ROOT / "public" / "trailer" / "trailer_mix.wav"
    sf.write(out, mix, SR)
    print("wrote", out, "peak", round(float(np.max(np.abs(mix))), 4), "duration", sf.info(out).duration)


if __name__ == "__main__":
    main()
