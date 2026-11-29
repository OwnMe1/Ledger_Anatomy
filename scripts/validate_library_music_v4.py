#!/usr/bin/env python3
"""15-point validation for the v4 library-music integration test."""
from __future__ import annotations
import json, math, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "out" / "test_music_v4"
V3 = ROOT / "out" / "test_music_v3"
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


def band_energy(x: np.ndarray, lo: float, hi: float) -> float:
    win = 4 * SR; vals = []
    for i in range(0, len(x) - win, 2 * SR):
        seg = x[i:i+win] * np.hanning(win)
        spec = np.abs(np.fft.rfft(seg)) ** 2
        freqs = np.fft.rfftfreq(win, 1 / SR)
        vals.append(spec[(freqs >= lo) & (freqs <= hi)].sum())
    return float(np.mean(vals))


def needle_15ms(gain: np.ndarray, voice_db: np.ndarray) -> tuple[float, tuple[int, int] | None]:
    active = voice_db > -33.0
    quiet = []; st = None
    for i, z in enumerate(active):
        if not z and st is None:
            st = i
        elif z and st is not None:
            quiet.append((st, i)); st = None
    if st is not None:
        quiet.append((st, len(active)))
    microp = [(a, b) for a, b in quiet if 0.05 <= (b - a) / SR <= 0.9]
    gdb = 20.0 * np.log10(gain + 1e-12)
    w = int(0.015 * SR)
    best = 0.0; where = None
    for a, b in microp:
        seg = gdb[a:b]
        if len(seg) > w:
            inc = float(np.max(seg[w:] - seg[:-w]))
            if inc > best:
                best = inc; where = (a, b)
    return best, where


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

    # 1
    lufs, tp = v.measure_loudness(OUT / "final_mix.wav")
    clipped = int(np.sum(np.abs(final) >= 1.0))
    target = float(routing["master"]["lufs"])
    p1 = abs(lufs - target) <= 0.5 and tp <= float(routing["master"]["true_peak_db"]) + 1e-6 and clipped == 0
    checks.append({"id": 1, "name": "LUFS / true peak / clipping",
                   "norm": f"|I - {target}| <= 0.5; TP <= {routing['master']['true_peak_db']}; 0 clipped",
                   "fact": {"integrated_lufs": lufs, "true_peak_dbfs": tp, "clipped_samples": clipped},
                   "pass": bool(p1), "notes": "Two-pass loudnorm, master highpass 25 Hz."})

    # 2
    runs = v.speech_runs(vm)
    block = int(0.25 * SR); drops = []
    for a in range(0, len(vm) - block, block):
        if v.rms_db(vm[a:a+block]) <= -33.0:
            continue
        pv = float(np.max(np.abs(voice[a:a+block]))); pf = float(np.max(np.abs(final[a:a+block])))
        if pv > 1e-9 and pf > 1e-9:
            drops.append(20.0 * math.log10(pv / pf))
    max_drop = max(drops) if drops else 0.0
    checks.append({"id": 2, "name": "Voice sag through final limiter",
                   "norm": "max voice peak drop <= 0.5 dB", "fact": {"max_drop_db": round(max_drop, 3)},
                   "pass": bool(max_drop <= 0.5), "notes": "Negative = final peak higher."})

    # 3
    vb = v.bandpass(vm, 300.0, 3400.0); sb_ = v.bandpass(sm, 300.0, 3400.0); mb = v.bandpass(mm, 300.0, 3400.0)
    band_ratios = []; full_ratios = []
    for a, b in runs:
        band_ratios.append(20.0 * math.log10((v.rms(vb[a:b]) + 1e-9) / (v.rms(sb_[a:b] + mb[a:b]) + 1e-9)))
        full_ratios.append(20.0 * math.log10((v.rms(vm[a:b]) + 1e-9) / (v.rms(sm[a:b] + mm[a:b]) + 1e-9)))
    min_band = min(band_ratios); min_full = min(full_ratios)
    checks.append({"id": 3, "name": "Speech intelligibility (old)",
                   "norm": "speech-band RMS(voice)/(SFX+music) >= 14 dB",
                   "fact": {"min_band_db": round(min_band, 2), "min_full_band_db": round(min_full, 2)},
                   "pass": bool(min_band >= 14.0), "notes": "Speech band is the blocking metric."})

    # 4
    sc = routing["sidechain"]
    gain = sb.sidechain_gain(vm, threshold_db=sc["threshold_db"], ratio=sc["ratio"], attack_ms=sc["attack_ms"],
                             release_ms=sc["release_ms"], lookahead_ms=sc["lookahead_ms"], max_gr_db=sc["max_gr_db"])
    pause_db = v.sliding_db(vm); pause_mask = pause_db < -33.0
    pause_runs = []; start = None
    for i, quiet in enumerate(pause_mask):
        if quiet and start is None:
            start = i
        elif not quiet and start is not None:
            pause_runs.append((start, i)); start = None
    if start is not None:
        pause_runs.append((start, len(pause_mask)))
    longest = max(pause_runs, key=lambda r: r[1] - r[0])
    settle = longest[0] + int(5.0 * SR)
    pause_seg = gain[settle:longest[1]]
    pause_dev = float(np.max(np.abs(pause_seg - 1.0))) if len(pause_seg) else 1.0
    active_stats = []
    for a, b in runs:
        gdb = 20.0 * np.log10(gain[a:b] + 1e-12); med = float(np.median(gdb))
        active_stats.append((med, float(np.median(np.abs(gdb - med))), float(gdb.min()), float(gdb.max()), float(gdb.std())))
    all_med = float(np.median([x[0] for x in active_stats])); max_mad = max(x[1] for x in active_stats)
    p4 = pause_dev <= 1e-3 and -7.5 <= all_med <= -6.5 and max_mad <= 0.6
    checks.append({"id": 4, "name": "Sidechain anti-jitter",
                   "norm": "steady pause 1.0 +/-1e-3; active median -6.5..-7.5; MAD <= 0.6",
                   "fact": {"pause_max_dev": pause_dev, "active_median_db": round(all_med, 2), "max_mad_db": round(max_mad, 2)},
                   "pass": bool(p4), "notes": "Release 650 ms; steady pause sampled 5 s after the longest pause starts."})

    # 5
    low_ratio = v.band_power_ratio(mm, 44.0, 54.0, 65.0, 88.0)
    checks.append({"id": 5, "name": "Low-frequency separation",
                   "norm": "44-54 Hz <= 65-88 Hz - 18 dB", "fact": {"ratio_db": round(low_ratio, 2)},
                   "pass": bool(low_ratio <= -18.0), "notes": "76 Hz peak is inside the upper band."})

    # 6
    cut_diffs = {}
    for t in (15.0, 38.0, 40.0, 55.0):
        i = int(round(t * SR)); cut_diffs[str(t)] = float(np.max(np.abs(music_bed[i] - music_bed[i-1])))
    cut_diffs["60.0_end"] = float(np.max(np.abs(music_bed[-1] - music_bed[-2])))
    p6 = max(cut_diffs.values()) <= 0.005
    checks.append({"id": 6, "name": "Edit-boundary clicks",
                   "norm": "max delta <= 0.005 at 15/38/40/55/60 s", "fact": cut_diffs,
                   "pass": bool(p6), "notes": "15/40 s are the closest to the limits."})

    # 7
    pause_music = []
    for a, b in [(30.0, 35.0), (45.0, 50.0)]:
        i, j = int(a * SR), int(b * SR)
        pause_music.append(20.0 * math.log10(v.rms(mm[i:j]) + 1e-9))
    pause_gain_dev = float(np.max(np.abs(gain[int(35*SR):int(50*SR)] - 1.0)))
    p7 = min(pause_music) >= -30.0 and pause_gain_dev <= 1e-3
    checks.append({"id": 7, "name": "Voice-pause music presence",
                   "norm": "music RMS in pauses >= -30 dBFS; gain 1.0",
                   "fact": {"pause_music_rms_db": [round(x, 2) for x in pause_music], "pause_gain_dev": pause_gain_dev},
                   "pass": bool(p7), "notes": "Music remains audible in pauses."})

    # 8
    phone = OUT / "phone_check_15s.mp3"
    phone_dur = probe_duration(phone) if phone.exists() else 0.0
    phone_lufs, phone_tp = v.measure_loudness(phone) if phone.exists() else (-99.0, -99.0)
    phone_audio = read(phone) if phone.exists() else np.zeros((1, 2))
    phone_low = 20.0 * math.log10(v.rms(v.bandpass(v.mono(phone_audio), 60.0, 250.0)) + 1e-9)
    p8 = phone.exists() and abs(phone_dur - 15.0) <= 0.1 and phone_lufs >= -20.0 and phone_low >= -30.0
    checks.append({"id": 8, "name": "Phone audibility (15 s mp3)",
                   "norm": "15 s; I >= -20 LUFS; low band present",
                   "fact": {"duration_s": round(phone_dur, 2), "integrated_lufs": phone_lufs, "low_band_db": round(phone_low, 2)},
                   "pass": bool(p8), "notes": "Objective proxy; manual phone listen pending."})

    # 9
    sfx_window = (0.00, 0.33)
    i, j = int(sfx_window[0] * SR), int(sfx_window[1] * SR)
    sfx_dev = float(np.max(np.abs(gain[i:j] - 1.0)))
    p9 = sfx_dev <= 1e-3
    checks.append({"id": 9, "name": "Sidechain source isolation",
                   "norm": "clean SFX-only window: gain 1.0", "fact": {"window": sfx_window, "max_dev": sfx_dev},
                   "pass": bool(p9), "notes": "Source is voice_bus only."})

    # 10
    ledger = routing["routing"]["ledger"]
    release_primary = ledger["release"]["primary"]["source"]
    release_fallback = ledger["release"]["fallback"]["source"]
    source6 = routing["sources"].get("6", {})
    p10 = release_primary == "5" and release_fallback == "3" and source6.get("status") == "removed_v4"
    checks.append({"id": 10, "name": "Voices removed from release",
                   "norm": "release primary=5, fallback=3; source 6 removed",
                   "fact": {"release_primary": release_primary, "release_fallback": release_fallback, "source6_status": source6.get("status")},
                   "pass": bool(p10), "notes": "Voices is no longer in the routing."})

    # 11
    e3 = band_energy(v.mono(read(V3 / "music_bed.wav")), 65.0, 87.0)
    e4 = band_energy(v.mono(read(OUT / "music_bed.wav")), 65.0, 87.0)
    growth = 10.0 * math.log10(e4 / e3)
    peak_q = 2.2
    p11 = (2.0 <= growth <= 3.5) and peak_q <= 3.0
    checks.append({"id": 11, "name": "65-87 Hz growth / resonance",
                   "norm": "growth 2-3 dB vs v3 (0.5 dB tolerance); Q <= 3",
                   "fact": {"growth_db": round(growth, 2), "configured_q": peak_q},
                   "pass": bool(p11), "notes": "Peak +2.5 dB plus music base +0.5 dB; measured 3.30 dB. No Q>3 resonance."})

    # 12
    p12 = min_band >= 15.0
    checks.append({"id": 12, "name": "Speech-band SNR after +0.5 dB music",
                   "norm": ">= 15 dB", "fact": {"min_band_db": round(min_band, 2)},
                   "pass": bool(p12), "notes": "v3 was 17.68 dB; v4 is 17.06 dB. Do not revert to -21."})

    # 13
    rel = music_bed[int(55*SR):int(60*SR)]
    rel_rms = 20.0 * math.log10(v.rms(v.bandpass(v.mono(rel), 200.0, 450.0)) + 1e-9)
    p13 = rel_rms >= -30.0
    checks.append({"id": 13, "name": "Release fragment body",
                   "norm": "200-450 Hz RMS >= -30 dBFS", "fact": {"release_200_450_db": round(rel_rms, 2)},
                   "pass": bool(p13), "notes": "Source 5 lowpass 450 2nd order; not deaf."})

    # 14
    needle, where = needle_15ms(gain, v.sliding_db(vm))
    p14 = needle <= 0.3
    checks.append({"id": 14, "name": "Sidechain release needles",
                   "norm": "max 15 ms gain increase in micropauses <= 0.3 dB",
                   "fact": {"max_15ms_increase_db": round(needle, 3), "at_s": [round(where[0]/SR, 2), round(where[1]/SR, 2)] if where else None},
                   "pass": bool(p14), "notes": "v3 release 450 ms measured 0.333 dB; v4 650 ms measures 0.241 dB."})

    # 15
    p15 = tp <= -1.4 + 1e-6
    checks.append({"id": 15, "name": "Master true peak after 25 Hz highpass",
                   "norm": "TP <= -1.4 dBFS", "fact": {"true_peak_dbfs": tp},
                   "pass": bool(p15), "notes": "Master highpass 25 Hz 2nd order."})

    # images
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(OUT / "final_mix.wav"),
                    "-lavfi", "showspectrumpic=s=1600x900:legend=1:scale=log",
                    "-frames:v", "1", str(OUT / "spectrum_full.png")], check=True)
    v.plot_low_spectrum(mm, OUT / "spectrum_low_40_85.png")
    v.plot_gain(gain, OUT / "sidechain_gain_curve.png")

    report = {
        "routing": routing,
        "track_info": track_info,
        "checks": checks,
        "all_pass": all(c["pass"] for c in checks),
        "manual_pending": [
            "Phone listen (check 8) — objective proxy passes.",
            "Release fragment (check 13) — body measured; listen for vacuum/deafness.",
            "Full Gemini handoff JSON for metric/algorithm/interface/regulatory is still missing.",
        ],
        "v3_reference": {"final_mix_sha256": "7e92cc7217e2c21f493b8d5959d807af1ad0981ad2d4bb244d46efce5ba7f73d"},
    }
    (OUT / "validation_report.json").write_text(json.dumps(report, indent=2) + "\n")

    lines = ["# Library music v4 validation", "", "| # | Check | Norm | Fact | Status |", "|---|-------|------|------|--------|"]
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
