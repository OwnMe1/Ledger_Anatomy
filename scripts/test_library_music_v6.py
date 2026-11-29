#!/usr/bin/env python3
"""60 s integration test: voice + synthesized SFX + library music.

All music/sidechain/LUFS/edit parameters come from
public/audio_bank/audio_routing.json. synth_bed.py defaults are not
changed; sidechain_gain is called with the routing values.
"""
from __future__ import annotations
import json, math, re, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "out" / "test_music_v6"
CLEAN = OUT / "clean"
SR = 48000
DUR_S = 60.0
N = int(DUR_S * SR)
sys.path.insert(0, str(ROOT / "scripts"))
import synth_bed as sb  # noqa: E402


def load_audio(path: Path) -> np.ndarray:
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"
    ])
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return x.reshape(-1, 2)


def write_audio(path: Path, x: np.ndarray):
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), np.asarray(x, dtype=np.float32), SR, subtype="FLOAT")


def probe(path: Path) -> dict:
    p = subprocess.run([
        "ffprobe", "-v", "error", "-show_entries", "format=duration,bit_rate",
        "-show_entries", "stream=sample_rate,channels,codec_name",
        "-of", "json", str(path),
    ], capture_output=True, text=True, check=True)
    d = json.loads(p.stdout)
    stream = d["streams"][0]
    return {
        "duration_s": round(float(d["format"]["duration"]), 3),
        "bit_rate": int(d["format"].get("bit_rate", 0)),
        "sample_rate": int(stream["sample_rate"]),
        "channels": int(stream["channels"]),
        "codec": stream["codec_name"],
    }


def clean_track(routing: dict, source_id: str) -> Path:
    src = routing["sources"][source_id]
    out = CLEAN / f"source_{source_id}.wav"
    chain = routing["track_chain"]
    stages = 2 if int(chain.get("highpass_poles", 2)) >= 4 else 1
    filters = [f"highpass=f={chain['highpass_hz']}:p=2"] * stages
    for band in chain["eq"]:
        filters.append(f"equalizer=f={band['freq_hz']}:t=q:w={band['q']}:g={band['gain_db']}")
    if src.get("extra_mid_cut"):
        mid = chain["voices_extra_mid_cut"]
        filters.append(f"equalizer=f={mid['freq_hz']}:t=q:w={mid['q']}:g={mid['gain_db']}")
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(ROOT / src["file"]),
        "-af", ",".join(filters), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(out),
    ], check=True)
    return out


def place(dst: np.ndarray, src: np.ndarray, dst_start_s: float, src_start_s: float,
          duration_s: float, fade_in_s=0.0, fade_out_s=0.0):
    a = int(round(dst_start_s * SR)); b = int(round(src_start_s * SR))
    n = int(round(duration_s * SR))
    seg = src[b:b+n].copy()
    if len(seg) < n:
        seg = np.pad(seg, ((0, n - len(seg)), (0, 0)))
    fi = int(round(fade_in_s * SR)); fo = int(round(fade_out_s * SR))
    if fi > 0:
        seg[:fi] *= (0.5 * (1.0 - np.cos(np.pi * np.arange(fi) / fi)))[:, None]
    if fo > 0:
        seg[-fo:] *= (0.5 * (1.0 + np.cos(np.pi * np.arange(fo) / fo)))[:, None]
    end = min(len(dst), a + n)
    dst[a:end] += seg[:end-a]


def band_rms_db(x: np.ndarray, lo: float, hi: float) -> float:
    sos = signal.butter(4, [lo, hi], btype="band", fs=SR, output="sos")
    y = signal.sosfilt(sos, x.mean(axis=1))
    return 20.0 * math.log10(float(np.sqrt(np.mean(y * y) + 1e-12)) + 1e-9)


def lowpass_slice(src: np.ndarray, start_s: float, duration_s: float,
                   cutoff_hz: float, order: int = 2) -> np.ndarray:
    a = int(round(start_s * SR)); n = int(round(duration_s * SR))
    seg = src[a:a+n].copy()
    if len(seg) < n:
        seg = np.pad(seg, ((0, n - len(seg)), (0, 0)))
    sos = signal.butter(order, cutoff_hz, btype="low", fs=SR, output="sos")
    return signal.sosfilt(sos, seg, axis=0)


def main():
    OUT.mkdir(parents=True, exist_ok=True); CLEAN.mkdir(parents=True, exist_ok=True)
    routing = json.loads((ROOT / "public" / "audio_bank" / "audio_routing.json").read_text())
    if routing.get("defect_type") != "ledger":
        raise RuntimeError("this test expects the ledger routing")

    track_info = {}
    for sid in ("3", "4", "5", "6"):
        src = routing["sources"][sid]
        info = probe(ROOT / src["file"])
        info.update({"title": src["title"], "artist": src["artist"], "license": src["license"],
                     "certificate": src.get("certificate"), "role": src["role"]})
        track_info[sid] = info
        print(sid, info["duration_s"], info["sample_rate"], info["channels"])

    cleaned = {sid: clean_track(routing, sid) for sid in ("3", "4", "5")}
    tracks = {sid: load_audio(path) for sid, path in cleaned.items()}

    r = routing["routing"]["ledger"]
    bed = np.zeros((N, 2), dtype=np.float64)
    h = r["hook"]
    h_len = h["slot_end_s"] - h["slot_start_s"]
    place(bed, tracks[h["source"]], h["slot_start_s"], h["loop_start_s"], h_len,
          h.get("fade_in_s", 0.0), h.get("fade_out_s", 0.0))
    a12 = r["act_1_2"]
    a12_len = a12["slot_end_s"] - a12["slot_start_s"]
    place(bed, tracks[a12["source"]], a12["slot_start_s"], a12["loop_start_s"], a12_len,
          a12.get("fade_in_s", 0.0), a12.get("crossfade_s", 0.0))
    a3 = r["act_3"]
    cf = a3.get("crossfade_s", 0.0)
    a3_place = a3["slot_start_s"] - cf
    a3_len = (a3["slot_end_s"] - a3["slot_start_s"]) + cf
    place(bed, tracks[a3["source"]], a3_place, a3["loop_start_s"], a3_len,
          cf, a3.get("fade_out_s", 0.0))
    rel = r["release"]
    primary = rel["primary"]
    rel_len = rel["slot_end_s"] - rel["slot_start_s"]
    release_seg = lowpass_slice(tracks[primary["source"]], primary["loop_start_s"], rel_len,
                                primary["lowpass_hz"], primary.get("lowpass_order", 2))
    place(bed, release_seg, rel["slot_start_s"], 0.0, rel_len,
          rel.get("fade_in_s", 0.0), rel.get("fade_out_s", 0.0))

    import pyloudnorm
    meter = pyloudnorm.Meter(SR)
    loud = meter.integrated_loudness(bed)
    if not np.isfinite(loud):
        raise RuntimeError("music bed is silent")
    bed *= 10.0 ** ((routing["music_base_lufs"] - loud) / 20.0)

    voice = load_audio(ROOT / "out" / "test_60s" / "voice_bus.wav")
    sfx = load_audio(ROOT / "out" / "test_60s" / "sfx_bus.wav")
    sc = routing["sidechain"]
    gain = sb.sidechain_gain(
        voice.mean(axis=1), threshold_db=sc["threshold_db"], ratio=sc["ratio"],
        attack_ms=sc["attack_ms"], release_ms=sc["release_ms"], hold_ms=180.0,
        lookahead_ms=sc["lookahead_ms"], max_gr_db=sc["max_gr_db"], sample_rate=SR,
    )
    music_sc = bed * gain[:, None]
    pre = voice + sfx + music_sc

    write_audio(OUT / "music_bed.wav", bed)
    write_audio(OUT / "music_sidechained.wav", music_sc)
    write_audio(OUT / "pre_master.wav", pre)

    # Two-pass loudnorm (same approach as the validated 60 s test).
    m = routing["master"]
    probe_ln = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(OUT / "pre_master.wav"),
        "-af", f"highpass=f={m['highpass_hz']}:p={m.get('highpass_poles', 2)},loudnorm=I={m['lufs']}:TP={m['true_peak_db']}:LRA={m['lra']}:print_format=json",
        "-f", "null", "-",
    ], capture_output=True, text=True, check=True)
    match = re.search(r"\{[^{}]+\}", probe_ln.stderr, re.S)
    if not match:
        raise RuntimeError("loudnorm pass 1 did not return JSON")
    measured = json.loads(match.group(0))
    master_af = (
        f"highpass=f={m['highpass_hz']}:p={m.get('highpass_poles', 2)},"
        f"loudnorm=I={m['lufs']}:TP={m['true_peak_db']}:LRA={m['lra']}:"
        f"measured_I={measured['input_i']}:measured_TP={measured['input_tp']}:"
        f"measured_LRA={measured['input_lra']}:measured_thresh={measured['input_thresh']}:"
        f"offset={measured['target_offset']}"
    )
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(OUT / "pre_master.wav"),
        "-af", master_af, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le",
        str(OUT / "final_mix.wav"),
    ], check=True)

    # 15 s phone check segment: 15-30 s (voice + act 1-2 music).
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-ss", "15", "-t", "25", "-i", str(OUT / "final_mix.wav"),
        "-c:a", "libmp3lame", "-b:a", "192k", str(OUT / "phone_check_25s.mp3"),
    ], check=True)

    (OUT / "track_info.json").write_text(json.dumps(track_info, indent=2) + "\n")
    (OUT / "routing_used.json").write_text(json.dumps(routing, indent=2) + "\n")
    print("music bed LUFS target", routing["music_base_lufs"], "measured pre-norm", round(loud, 2))
    print("wrote", OUT / "final_mix.wav")


if __name__ == "__main__":
    main()
