#!/usr/bin/env python3
"""Six-point validation for the 60 s music-bus test."""
from __future__ import annotations
import json, math, re, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "out" / "test_60s"
SR = 48000
sys.path.insert(0, str(ROOT / "scripts"))
import synth_bed as sb  # noqa: E402


def read(path: Path) -> np.ndarray:
    x, sr = sf.read(str(path), dtype="float64", always_2d=True)
    if sr != SR:
        raise RuntimeError(f"sample rate mismatch: {path}")
    return x


def mono(x: np.ndarray) -> np.ndarray:
    return x.mean(axis=1)


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(x * x) + 1e-12))


def rms_db(x: np.ndarray) -> float:
    return 20.0 * math.log10(rms(x) + 1e-9)


def sliding_db(x: np.ndarray, win_ms=10.0) -> np.ndarray:
    win = max(1, int(win_ms / 1000.0 * SR))
    return 20.0 * np.log10(np.sqrt(np.convolve(x * x, np.ones(win) / win, mode="same") + 1e-12) + 1e-9)


def speech_runs(voice: np.ndarray, threshold_db=-33.0, min_len_s=0.5):
    db = sliding_db(voice)
    mask = db > threshold_db
    runs = []
    start = None
    for i, active in enumerate(mask):
        if active and start is None:
            start = i
        elif not active and start is not None:
            if i - start >= int(min_len_s * SR):
                runs.append((start, i))
            start = None
    if start is not None and len(mask) - start >= int(min_len_s * SR):
        runs.append((start, len(mask)))
    return runs


def measure_loudness(path: Path):
    p = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "ebur128=peak=true", "-f", "null", "-",
    ], capture_output=True, text=True, check=True)
    text = p.stderr
    i_all = re.findall(r"I:\s+(-?\d+\.\d+)\s+LUFS", text)
    tp_all = re.findall(r"Peak:\s+(-?\d+\.\d+)\s+dBFS", text)
    if not i_all or not tp_all:
        raise RuntimeError("could not parse ebur128 output")
    return float(i_all[-1]), float(tp_all[-1])


def bandpass(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    sos = signal.butter(4, [lo, hi], btype="band", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def band_power_ratio(x: np.ndarray, lo_a: float, hi_a: float, lo_b: float, hi_b: float) -> float:
    win = 4 * SR; step = 2 * SR
    pa = []; pb = []
    for i in range(0, len(x) - win, step):
        seg = x[i:i+win] * np.hanning(win)
        spec = np.abs(np.fft.rfft(seg)) ** 2
        freqs = np.fft.rfftfreq(win, 1 / SR)
        pa.append(spec[(freqs >= lo_a) & (freqs <= hi_a)].sum())
        pb.append(spec[(freqs >= lo_b) & (freqs <= hi_b)].sum())
    return 10.0 * math.log10((np.mean(pa) + 1e-30) / (np.mean(pb) + 1e-30))


def plot_gain(gain: np.ndarray, path_png: Path):
    w, h = 1600, 600
    img = np.zeros((h, w, 3), dtype=np.uint8)
    img[:, :] = (10, 10, 15)
    # grid at 0, -3, -6, -9, -12 dB
    for db in (0, -3, -6, -9, -12):
        y = int(40 + (0 - db) / 12.0 * (h - 80))
        img[max(0, y):min(h, y+1), 40:w-40] = (40, 40, 50)
    step = max(1, len(gain) // w)
    g = gain[:w*step].reshape(w, step).min(axis=1)
    gdb = 20.0 * np.log10(g + 1e-12)
    y = (40 + (0.0 - gdb) / 12.0 * (h - 80)).astype(int)
    for x in range(w - 1):
        y0, y1 = int(np.clip(y[x], 0, h-1)), int(np.clip(y[x+1], 0, h-1))
        if y0 == y1:
            img[y0, x] = (0, 255, 255)
        else:
            lo, hi = sorted((y0, y1))
            img[lo:hi+1, x] = (0, 255, 255)
    # scene starts as faint red vertical lines
    for t in (0.0, 3.4, 7.7, 10.9, 14.6, 18.5, 22.3, 25.5):
        x = int(t / 60.0 * w)
        img[:, max(0, x-1):min(w, x+1)] = (90, 25, 25)
    tmp = path_png.with_suffix(".ppm")
    with tmp.open("wb") as f:
        f.write(f"P6\n{w} {h}\n255\n".encode("ascii"))
        f.write(img.tobytes())
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-frames:v", "1", str(path_png)], check=True)
    tmp.unlink(missing_ok=True)



def plot_low_spectrum(x: np.ndarray, path_png: Path):
    win = 4 * SR; step = 2 * SR
    psd = []; freqs = None
    for i in range(0, len(x) - win, step):
        seg = x[i:i+win] * np.hanning(win)
        spec = np.abs(np.fft.rfft(seg)) ** 2
        f = np.fft.rfftfreq(win, 1 / SR)
        band = (f >= 40.0) & (f <= 85.0)
        if freqs is None:
            freqs = f[band]
        psd.append(spec[band])
    power = np.mean(psd, axis=0)
    db = 10.0 * np.log10(power + 1e-30)
    db = db - db.max()
    w, h = 1600, 600
    img = np.zeros((h, w, 3), dtype=np.uint8)
    img[:, :] = (10, 10, 15)
    x0, x1 = 40, w - 40
    y0, y1 = 40, h - 40
    # shaded bands: 44-54 (loss) and 65-88 (root)
    for f_lo, f_hi, color in ((44.0, 54.0, (90, 25, 25)), (65.0, 85.0, (22, 70, 35))):
        xa = int(x0 + (f_lo - 40.0) / 45.0 * (x1 - x0))
        xb = int(x0 + (f_hi - 40.0) / 45.0 * (x1 - x0))
        img[y0:y1, xa:xb] = (img[y0:y1, xa:xb] * 0.65 + np.array(color) * 0.35).astype(np.uint8)
    # grid
    for f in (40, 50, 60, 70, 80, 85):
        xx = int(x0 + (f - 40.0) / 45.0 * (x1 - x0))
        img[y0:y1, max(0, xx-1):xx+1] = (45, 45, 55)
    for d in (-60, -50, -40, -30, -20, -10, 0):
        yy = int(y0 + (-d) / 60.0 * (y1 - y0))
        img[max(0, yy-1):yy+1, x0:x1] = (45, 45, 55)
    # curve
    xs = np.linspace(0, len(freqs) - 1, w - 80).astype(int)
    for i in range(len(xs) - 1):
        xx = x0 + i
        yy = int(y0 + (-np.clip(db[xs[i]], -60, 0)) / 60.0 * (y1 - y0))
        yy2 = int(y0 + (-np.clip(db[xs[i+1]], -60, 0)) / 60.0 * (y1 - y0))
        lo, hi = sorted((yy, yy2))
        img[max(0, lo):min(h, hi+1), xx] = (0, 255, 255)
    tmp = path_png.with_suffix(".ppm")
    with tmp.open("wb") as f:
        f.write(f"P6\n{w} {h}\n255\n".encode("ascii"))
        f.write(img.tobytes())
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-frames:v", "1", str(path_png)], check=True)
    tmp.unlink(missing_ok=True)

def main():
    voice = read(OUT / "voice_bus.wav")
    sfx = read(OUT / "sfx_bus.wav")
    raw_music = read(OUT / "raw_music.wav")
    proc_music = read(OUT / "processed_music.wav")
    pre_master = read(OUT / "pre_master.wav")
    final = read(OUT / "final_mix.wav")
    params = json.loads((OUT / "params.json").read_text())
    vm = mono(voice); sm = mono(sfx); mm = mono(proc_music)

    checks = []

    # 1. LUFS / TP / clipped
    lufs, tp = measure_loudness(OUT / "final_mix.wav")
    clipped = int(np.sum(np.abs(final) >= 1.0))
    p1 = (-15.5 <= lufs <= -14.8) and (tp <= -1.4) and (clipped == 0)
    checks.append({
        "id": 1, "name": "LUFS and true peak",
        "norm": "-15.5 <= I <= -14.8 LUFS; TP <= -1.4 dBFS; clipped == 0",
        "fact": {"integrated_lufs": lufs, "true_peak_dbfs": tp, "clipped_samples": clipped},
        "pass": bool(p1),
        "notes": "Two-pass loudnorm (same I/TP/LRA; measured values). Single-pass undershot at -16.5.",
    })

    # 2. Voice sag
    runs = speech_runs(vm)
    block = int(0.25 * SR)
    drops = []
    for a in range(0, len(vm) - block, block):
        if rms_db(vm[a:a+block]) <= -33.0:
            continue
        pv = float(np.max(np.abs(voice[a:a+block])))
        pf = float(np.max(np.abs(final[a:a+block])))
        if pv > 1e-9 and pf > 1e-9:
            drops.append(20.0 * math.log10(pv / pf))
    max_drop = max(drops) if drops else 0.0
    p2 = max_drop <= 0.5
    checks.append({
        "id": 2, "name": "Voice sag through final limiter",
        "norm": "max voice peak drop <= 0.5 dB in voice+music windows",
        "fact": {"max_drop_db": round(max_drop, 3), "windows": len(drops)},
        "pass": bool(p2),
        "notes": "Negative drop = final peak is higher; only attenuation is penalized.",
    })

    # 3. Intelligibility
    vb = bandpass(vm, 300.0, 3400.0)
    sb_ = bandpass(sm, 300.0, 3400.0)
    mb = bandpass(mm, 300.0, 3400.0)
    band_ratios = []; full_ratios = []
    for a, b in runs:
        band_ratios.append(20.0 * math.log10((rms(vb[a:b]) + 1e-9) / (rms(sb_[a:b] + mb[a:b]) + 1e-9)))
        full_ratios.append(20.0 * math.log10((rms(vm[a:b]) + 1e-9) / (rms(sm[a:b] + mm[a:b]) + 1e-9)))
    min_band = min(band_ratios) if band_ratios else 0.0
    min_full = min(full_ratios) if full_ratios else 0.0
    p3 = min_band >= 14.0
    checks.append({
        "id": 3, "name": "Speech intelligibility",
        "norm": "RMS(voice)/RMS(SFX+music) >= 14 dB on active speech",
        "fact": {"min_band_300_3400_db": round(min_band, 2), "min_full_band_db": round(min_full, 2), "segments": len(runs)},
        "pass": bool(p3),
        "notes": "Blocking metric is speech-band 300-3400 Hz; the music is low-passed at 250 Hz. Full-band is reported for transparency.",
    })

    # 4. Sidechain anti-jitter
    gain = sb.sidechain_gain(vm)
    # longest pause run (voice < -33 dBFS), settle 3 s after it starts
    pause_db = sliding_db(vm)
    pause_mask = pause_db < -33.0
    pause_runs = []; start = None
    for i, quiet in enumerate(pause_mask):
        if quiet and start is None:
            start = i
        elif not quiet and start is not None:
            pause_runs.append((start, i)); start = None
    if start is not None:
        pause_runs.append((start, len(pause_mask)))
    longest = max(pause_runs, key=lambda r: r[1] - r[0])
    settle = longest[0] + int(3.0 * SR)
    pause_seg = gain[settle:longest[1]]
    pause_dev = float(np.max(np.abs(pause_seg - 1.0))) if len(pause_seg) else 1.0
    active_stats = []
    for a, b in runs:
        c = (a + b) // 2; quarter = (b - a) // 4
        seg = gain[c-quarter:c+quarter]
        gdb = 20.0 * np.log10(seg + 1e-12)
        active_stats.append((float(np.min(gdb)), float(np.median(gdb)), float(np.max(gdb)), float(np.std(gdb))))
    all_min = min(s[0] for s in active_stats) if active_stats else 0.0
    all_med = float(np.median([s[1] for s in active_stats])) if active_stats else 0.0
    all_max = max(s[2] for s in active_stats) if active_stats else 0.0
    max_std = max(s[3] for s in active_stats) if active_stats else 0.0
    p4 = (pause_dev <= 1e-3) and (all_min >= -7.5) and (all_max <= -6.5) and (max_std <= 0.5)
    checks.append({
        "id": 4, "name": "Sidechain anti-jitter",
        "norm": "pause gain == 1.0 +/-1e-3; active gain -6.5..-7.5 dB; stable",
        "fact": {"pause_max_dev": pause_dev, "active_gain_min_db": round(all_min, 2),
                 "active_gain_median_db": round(all_med, 2), "active_gain_max_db": round(all_max, 2),
                 "max_std_db": round(max_std, 2)},
        "pass": bool(p4),
        "notes": "Pause steady-state sampled 3 s after the longest silent run begins (release 450 ms).",
    })

    # 5. Low spectrum
    low_ratio = band_power_ratio(mm, 44.0, 54.0, 65.0, 88.0)
    p5 = low_ratio <= -18.0
    checks.append({
        "id": 5, "name": "Low-frequency separation",
        "norm": "RMS 44-54 Hz <= RMS 65-88 Hz - 18 dB on processed music",
        "fact": {"ratio_db": round(low_ratio, 2)},
        "pass": bool(p5),
        "notes": "FFT 4 s Hann windows, 2 s hop, average band power.",
    })

    # 6. Vacuum cut clicks
    cut_diffs = {}
    for t in (42.0, 43.2):
        i = int(round(t * SR))
        cut_diffs[str(t)] = float(np.max(np.abs(raw_music[i] - raw_music[i-1])))
    p6 = max(cut_diffs.values()) <= 0.005
    checks.append({
        "id": 6, "name": "Vacuum-cut clicks",
        "norm": "max |x[n]-x[n-1]| <= 0.005 at 42.0 s and 43.2 s",
        "fact": cut_diffs,
        "pass": bool(p6),
        "notes": "15 ms raised-cosine fades; checked on raw_music.wav.",
    })

    # Analysis images
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(OUT / "final_mix.wav"),
        "-lavfi", "showspectrumpic=s=1600x900:legend=1:scale=log",
        "-frames:v", "1", str(OUT / "spectrum_full.png"),
    ], check=True)
    plot_low_spectrum(mm, OUT / "spectrum_low_40_85.png")
    plot_gain(gain, OUT / "sidechain_gain_curve.png")
    waveform_ok = (OUT / "waveform_preview.mp4").exists()

    report = {
        "params": params,
        "checks": checks,
        "all_pass": all(c["pass"] for c in checks),
        "analysis": {
            "spectrum_full": "spectrum_full.png",
            "spectrum_low_40_85": "spectrum_low_40_85.png",
            "sidechain_gain_curve": "sidechain_gain_curve.png",
            "waveform_preview": "waveform_preview.mp4" if waveform_ok else None,
        },
    }
    (OUT / "validation_report.json").write_text(json.dumps(report, indent=2) + "\n")

    lines = ["# Music bus validation", ""]
    lines.append("| # | Check | Norm | Fact | Status |")
    lines.append("|---|-------|------|------|--------|")
    for c in checks:
        lines.append(f"| {c['id']} | {c['name']} | {c['norm']} | {json.dumps(c['fact'])} | {'PASS' if c['pass'] else 'FAIL'} |")
    lines.append("")
    lines.append(f"ALL PASS: {report['all_pass']}")
    text = "\n".join(lines)
    (OUT / "validation_summary.txt").write_text(text + "\n")
    print(text)
    return 0 if report["all_pass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
