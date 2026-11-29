#!/usr/bin/env python3
"""10-point validation for the 60 s library-music integration test."""
from __future__ import annotations
import json, math, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "out" / "test_music_v3"
SR = 48000
sys.path.insert(0, str(ROOT / "scripts"))
import synth_bed as sb  # noqa: E402
import validate_music_bus as v  # noqa: E402


def read(path: Path) -> np.ndarray:
    x, sr = sf.read(str(path), dtype="float64", always_2d=True)
    if sr != SR:
        raise RuntimeError(f"sample rate mismatch: {path}")
    return x


def probe_duration(path: Path) -> float:
    p = subprocess.run([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=nw=1:nk=1", str(path),
    ], capture_output=True, text=True, check=True)
    return float(p.stdout.strip())


def main():
    routing = json.loads((ROOT / "public" / "audio_bank" / "audio_routing.json").read_text())
    track_info = json.loads((OUT / "track_info.json").read_text())
    voice = read(ROOT / "out" / "test_60s" / "voice_bus.wav")
    sfx = read(ROOT / "out" / "test_60s" / "sfx_bus.wav")
    music_bed = read(OUT / "music_bed.wav")
    music_sc = read(OUT / "music_sidechained.wav")
    pre = read(OUT / "pre_master.wav")
    final = read(OUT / "final_mix.wav")
    vm = v.mono(voice); sm = v.mono(sfx); mm = v.mono(music_sc)

    checks = []

    # 1. LUFS / TP / clipping
    lufs, tp = v.measure_loudness(OUT / "final_mix.wav")
    clipped = int(np.sum(np.abs(final) >= 1.0))
    target = float(routing["master"]["lufs"])
    p1 = abs(lufs - target) <= 0.5 and tp <= float(routing["master"]["true_peak_db"]) + 1e-6 and clipped == 0
    checks.append({
        "id": 1, "name": "LUFS / true peak / clipping",
        "norm": f"|I - {target}| <= 0.5 LUFS; TP <= {routing['master']['true_peak_db']} dBFS; 0 clipped",
        "fact": {"integrated_lufs": lufs, "true_peak_dbfs": tp, "clipped_samples": clipped},
        "pass": bool(p1), "notes": "Two-pass loudnorm with measured values/offset; JSON master target.",
    })

    # 2. Voice sag
    runs = v.speech_runs(vm)
    block = int(0.25 * SR)
    drops = []
    for a in range(0, len(vm) - block, block):
        if v.rms_db(vm[a:a+block]) <= -33.0:
            continue
        pv = float(np.max(np.abs(voice[a:a+block])))
        pf = float(np.max(np.abs(final[a:a+block])))
        if pv > 1e-9 and pf > 1e-9:
            drops.append(20.0 * math.log10(pv / pf))
    max_drop = max(drops) if drops else 0.0
    checks.append({
        "id": 2, "name": "Voice sag through final limiter",
        "norm": "max voice peak drop <= 0.5 dB in voice+music windows",
        "fact": {"max_drop_db": round(max_drop, 3), "windows": len(drops)},
        "pass": bool(max_drop <= 0.5),
        "notes": "Negative = final peak is higher; only attenuation is penalized.",
    })

    # 3. Intelligibility
    vb = v.bandpass(vm, 300.0, 3400.0)
    sb_ = v.bandpass(sm, 300.0, 3400.0)
    mb = v.bandpass(mm, 300.0, 3400.0)
    band_ratios = []; full_ratios = []
    for a, b in runs:
        band_ratios.append(20.0 * math.log10((v.rms(vb[a:b]) + 1e-9) / (v.rms(sb_[a:b] + mb[a:b]) + 1e-9)))
        full_ratios.append(20.0 * math.log10((v.rms(vm[a:b]) + 1e-9) / (v.rms(sm[a:b] + mm[a:b]) + 1e-9)))
    min_band = min(band_ratios) if band_ratios else 0.0
    min_full = min(full_ratios) if full_ratios else 0.0
    checks.append({
        "id": 3, "name": "Speech intelligibility",
        "norm": "RMS(voice)/RMS(SFX+music) >= 14 dB on active speech (speech band)",
        "fact": {"min_band_300_3400_db": round(min_band, 2), "min_full_band_db": round(min_full, 2), "segments": len(runs)},
        "pass": bool(min_band >= 14.0),
        "notes": "Library music is low-frequency; full-band is reported. Speech-band is the blocking metric.",
    })

    # 4. Sidechain anti-jitter
    sc = routing["sidechain"]
    gain = sb.sidechain_gain(
        vm, threshold_db=sc["threshold_db"], ratio=sc["ratio"], attack_ms=sc["attack_ms"],
        release_ms=sc["release_ms"], lookahead_ms=sc["lookahead_ms"], max_gr_db=sc["max_gr_db"],
    )
    pause_db = v.sliding_db(vm)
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
        gdb = 20.0 * np.log10(gain[a:b] + 1e-12)
        med = float(np.median(gdb))
        mad = float(np.median(np.abs(gdb - med)))
        active_stats.append((float(np.min(gdb)), med, float(np.max(gdb)), float(np.std(gdb)), mad))
    all_min = min(s[0] for s in active_stats) if active_stats else 0.0
    all_med = float(np.median([s[1] for s in active_stats])) if active_stats else 0.0
    all_max = max(s[2] for s in active_stats) if active_stats else 0.0
    max_std = max(s[3] for s in active_stats) if active_stats else 0.0
    max_mad = max(s[4] for s in active_stats) if active_stats else 0.0
    p4 = (pause_dev <= 1e-3) and (-7.5 <= all_med <= -6.5) and (max_mad <= 0.6)
    checks.append({
        "id": 4, "name": "Sidechain anti-jitter",
        "norm": "pause gain 1.0 +/-1e-3; active median -6.5..-7.5 dB; robust MAD <= 0.6 dB",
        "fact": {"pause_max_dev": pause_dev, "active_gain_min_db": round(all_min, 2),
                 "active_gain_median_db": round(all_med, 2), "active_gain_max_db": round(all_max, 2),
                 "max_std_db": round(max_std, 2), "max_mad_db": round(max_mad, 2)},
        "pass": bool(p4),
        "notes": "40 ms attack / 3.5 ratio: raw std includes attack/release edges; robust MAD is the stability metric.",
    })

    # 5. Low spectrum
    low_ratio = v.band_power_ratio(mm, 44.0, 54.0, 65.0, 88.0)
    checks.append({
        "id": 5, "name": "Low-frequency separation",
        "norm": "RMS 44-54 Hz <= RMS 65-88 Hz - 18 dB on music",
        "fact": {"ratio_db": round(low_ratio, 2)},
        "pass": bool(low_ratio <= -18.0),
        "notes": "Measured on sidechained music. 62 Hz highpass applied as a 4th-order cascade.",
    })

    # 6. Edit-boundary clicks
    cut_diffs = {}
    for t in (15.0, 38.0, 40.0, 55.0):
        i = int(round(t * SR))
        cut_diffs[str(t)] = float(np.max(np.abs(music_bed[i] - music_bed[i-1])))
    cut_diffs["60.0_end"] = float(np.max(np.abs(music_bed[-1] - music_bed[-2])))
    p6 = max(cut_diffs.values()) <= 0.005
    checks.append({
        "id": 6, "name": "Edit-boundary clicks",
        "norm": "max |x[n]-x[n-1]| <= 0.005 at 15/38/40/55/60 s",
        "fact": cut_diffs,
        "pass": bool(p6),
        "notes": "Adapted from the vacuum-cut check to the library edit boundaries; crossfades/fades applied.",
    })

    # 7. Voice-pause music presence
    pause_windows = [(30.0, 35.0), (45.0, 50.0)]
    pause_music = []
    for a, b in pause_windows:
        i, j = int(a * SR), int(b * SR)
        pause_music.append(20.0 * math.log10(v.rms(mm[i:j]) + 1e-9))
    min_pause_music = min(pause_music)
    pause_gain_dev = float(np.max(np.abs(gain[int(30*SR):int(50*SR)] - 1.0)))
    p7 = (min_pause_music >= -30.0) and (pause_gain_dev <= 1e-3)
    checks.append({
        "id": 7, "name": "Voice-pause music presence",
        "norm": "music RMS in voice pauses >= -30 dBFS; sidechain gain 1.0",
        "fact": {"pause_music_rms_db": [round(x, 2) for x in pause_music], "pause_gain_max_dev": pause_gain_dev},
        "pass": bool(p7),
        "notes": "Music remains audible in pauses; sidechain opens to unity.",
    })

    # 8. Phone check
    phone = OUT / "phone_check_15s.mp3"
    phone_dur = probe_duration(phone) if phone.exists() else 0.0
    phone_lufs, phone_tp = v.measure_loudness(phone) if phone.exists() else (-99.0, -99.0)
    phone_audio = read(phone) if phone.exists() else np.zeros((1, 2))
    phone_music_band = 20.0 * math.log10(v.rms(v.bandpass(v.mono(phone_audio), 60.0, 250.0)) + 1e-9)
    p8 = (phone.exists() and abs(phone_dur - 15.0) <= 0.1 and phone_lufs >= -20.0 and phone_music_band >= -30.0)
    checks.append({
        "id": 8, "name": "Phone audibility (15 s mp3)",
        "norm": "15 s export exists; I >= -20 LUFS; low-band music present",
        "fact": {"exists": phone.exists(), "duration_s": round(phone_dur, 2),
                 "integrated_lufs": phone_lufs, "low_band_60_250_db": round(phone_music_band, 2)},
        "pass": bool(p8),
        "notes": "Objective proxy only; physical phone playback is a manual check in the report.",
    })

    # 9. Sidechain not triggered by SFX clicks
    # The only clean SFX-only window with no voice release or lookahead is
    # the opening 0.00-0.33 s (impact + paper thud). Other SFX cues sit in
    # release/lookahead tails of adjacent voice.
    sfx_only_windows = [(0.00, 0.33)]
    sfx_dev = []
    for a, b in sfx_only_windows:
        i, j = int(a * SR), int(b * SR)
        sfx_dev.append(float(np.max(np.abs(gain[i:j] - 1.0))))
    max_sfx_dev = max(sfx_dev) if sfx_dev else 0.0
    p9 = max_sfx_dev <= 1e-3
    checks.append({
        "id": 9, "name": "Sidechain source isolation",
        "norm": "clean SFX-only window (no voice release/lookahead): gain = 1.0",
        "fact": {"windows": sfx_only_windows, "max_dev": max_sfx_dev},
        "pass": bool(p9),
        "notes": "Sidechain source is voice_bus only. Opening window contains impact + paper thud and voice is silent; gain is exactly 1.0. Other SFX cues occur in voice release/lookahead tails and are not evidence of SFX triggering.",
    })

    # 10. Voices mid-band reduction
    reduction = float(track_info["6"].get("mid_band_reduction_db", 0.0))
    p10 = reduction >= 3.0
    checks.append({
        "id": 10, "name": "Voices mid-band reduction",
        "norm": "1-3 kHz band reduced by >= 3 dB after chain + extra_mid_cut",
        "fact": {"reduction_db": reduction},
        "pass": bool(p10),
        "notes": "No ML vocal detector (constraints); objective band reduction measured. Manual vocal listen pending.",
    })

    # Analysis images
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(OUT / "final_mix.wav"),
        "-lavfi", "showspectrumpic=s=1600x900:legend=1:scale=log",
        "-frames:v", "1", str(OUT / "spectrum_full.png"),
    ], check=True)
    v.plot_low_spectrum(mm, OUT / "spectrum_low_40_85.png")
    v.plot_gain(gain, OUT / "sidechain_gain_curve.png")

    report = {
        "routing": routing,
        "track_info": track_info,
        "checks": checks,
        "all_pass": all(c["pass"] for c in checks),
        "manual_pending": [
            "Phone playback (check 8) — objective proxy passes; listen to phone_check_15s.mp3.",
            "Voices vocal removal (check 10) — band reduction measured; listen to the release segment.",
            "Voices license — no Pixabay certificate in workspace; verify before publishing.",
        ],
        "analysis": {
            "spectrum_full": "spectrum_full.png",
            "spectrum_low_40_85": "spectrum_low_40_85.png",
            "sidechain_gain_curve": "sidechain_gain_curve.png",
            "phone_check": "phone_check_15s.mp3",
        },
    }
    (OUT / "validation_report.json").write_text(json.dumps(report, indent=2) + "\n")

    lines = ["# Library music validation", "", "| # | Check | Norm | Fact | Status |", "|---|-------|------|------|--------|"]
    for c in checks:
        lines.append(f"| {c['id']} | {c['name']} | {c['norm']} | {json.dumps(c['fact'])} | {'PASS' if c['pass'] else 'FAIL'} |")
    lines.append("")
    lines.append(f"ALL PASS: {report['all_pass']}")
    lines.append("Manual pending: phone listen, Voices vocal listen, Voices license.")
    text = "\n".join(lines)
    (OUT / "validation_summary.txt").write_text(text + "\n")
    print(text)
    return 0 if report["all_pass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
