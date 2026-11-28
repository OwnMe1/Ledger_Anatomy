#!/usr/bin/env python3
"""Stage 2 QA: HAYMAKER artifacts, pronunciation round-trip, af_bella delivery, silence."""
import json
import math
import numpy as np
import soundfile as sf
from pathlib import Path
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "public" / "scenes_v2"
TMP = Path("/tmp/opencode/stage2")
TMP.mkdir(parents=True, exist_ok=True)

HAYMAKER_TEXT = "You don't beat air. You reshape it."


def load(path):
    x, sr = sf.read(path)
    if x.ndim > 1:
        x = x.mean(axis=1)
    return x.astype(np.float64), sr


def rms(x):
    return float(np.sqrt(np.mean(x * x))) if len(x) else 0.0


def artifact_metrics(path):
    x, sr = load(path)
    d = np.abs(np.diff(x))
    d2 = np.abs(np.diff(x, 2))
    spec = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    freqs = np.fft.rfftfreq(len(x), 1 / sr)
    energy = (spec ** 2).sum() + 1e-12
    hf = ((spec[freqs > 4000] ** 2).sum()) / energy
    centroid = float((spec * freqs).sum() / (spec.sum() + 1e-9))
    return {
        "dur": round(len(x) / sr, 3),
        "rms": round(rms(x), 4),
        "peak": round(float(np.max(np.abs(x))), 4),
        "max_jump": round(float(d.max()), 4),
        "jumps>0.3": int((d > 0.3).sum()),
        "max_d2": round(float(d2.max()), 4),
        "hf_ratio": round(float(hf), 4),
        "centroid": round(centroid, 1),
    }


def f0_profile(path):
    x, sr = load(path)
    win = int(0.04 * sr)
    hop = int(0.01 * sr)
    lo, hi = int(sr / 400), int(sr / 60)
    times, vals = [], []
    for i in range(0, len(x) - win, hop):
        frame = x[i : i + win]
        if rms(frame) < 0.02:
            continue
        frame = frame - frame.mean()
        ac = np.correlate(frame, frame, "full")[win - 1 :]
        ac /= ac[0] + 1e-9
        seg = ac[lo:hi]
        lag = lo + int(np.argmax(seg))
        if ac[lag] > 0.3:
            times.append(i / sr)
            vals.append(sr / lag)
    if len(vals) < 3:
        return {"n": len(vals)}
    vals = np.array(vals)
    slope = float(np.polyfit(times, vals, 1)[0])
    return {
        "n": len(vals),
        "median": round(float(np.median(vals)), 1),
        "min": round(float(vals.min()), 1),
        "max": round(float(vals.max()), 1),
        "range": round(float(vals.max() - vals.min()), 1),
        "slope_hz_per_s": round(slope, 1),
    }


def transcribe(paths):
    import whisperx
    from faster_whisper import WhisperModel

    model = WhisperModel("small", device="cpu", compute_type="int8")
    out = {}
    for label, path in paths:
        audio = whisperx.load_audio(str(path))
        segments, _ = model.transcribe(audio, language="en", beam_size=5)
        out[label] = " ".join(seg.text.strip() for seg in segments).strip()
    return out


def main():
    # 1) HAYMAKER 102 at 0.98 vs 1.06
    pipeline = KPipeline(lang_code="a")
    variants = {}
    for speed in (0.98, 1.06):
        path = TMP / f"haymaker_{speed:.2f}.wav"
        chunks = [a for _, _, a in pipeline(HAYMAKER_TEXT, voice="am_adam", speed=speed)]
        audio = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
        sf.write(path, audio, 24000)
        variants[speed] = path

    print("== HAYMAKER 102: 0.98 vs 1.06 ==")
    for speed, path in variants.items():
        print(f"  {speed:.2f}: {artifact_metrics(path)}")

    # 2) Pronunciation round-trip
    targets = [
        ("18_shinkansen", BASE / "frame_018.wav"),
        ("63_nakatsu", BASE / "frame_063.wav"),
        ("87_twentytwo_bella", BASE / "frame_087.wav"),
        ("89_alfaex", BASE / "frame_089.wav"),
        ("96_alfaex", BASE / "frame_096.wav"),
        ("106_twentytwo", BASE / "frame_106.wav"),
    ]
    print("== pronunciation round-trip (faster-whisper small) ==")
    transcripts = transcribe(targets)
    for label, text in transcripts.items():
        print(f"  {label}: {text}")

    # 3) af_bella delivery
    print("== af_bella delivery ==")
    for n in (32, 72, 87):
        p = BASE / f"frame_{n:03d}.wav"
        print(f"  frame {n}: dur={sf.info(p).duration:.2f}s f0={f0_profile(p)}")
    print("  am_adam reference:")
    for n in (18, 20, 74):
        p = BASE / f"frame_{n:03d}.wav"
        print(f"  frame {n}: dur={sf.info(p).duration:.2f}s f0={f0_profile(p)}")

    # 4) Silence
    print("== silence ==")
    for n in (75, 83, 99):
        p = BASE / f"frame_{n:03d}.wav"
        if not p.exists():
            print(f"  frame {n}: NO FILE (true silence, TTS skipped)")
            continue
        x, sr = load(p)
        frame_rms = [rms(x[i : i + int(0.01 * sr)]) for i in range(0, len(x), int(0.01 * sr))]
        floor = sorted(frame_rms)[max(0, int(len(frame_rms) * 0.05))] if frame_rms else 0.0
        print(
            f"  frame {n}: file exists dur={len(x)/sr:.2f}s rms={rms(x):.4f} "
            f"dc={float(np.mean(x)):.5f} p5_frame_rms={floor:.5f} silence_frac={sum(1 for v in frame_rms if v<0.001)/max(1,len(frame_rms)):.2f}"
        )


if __name__ == "__main__":
    main()
