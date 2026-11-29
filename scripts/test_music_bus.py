#!/usr/bin/env python3
"""60 s isolated music-bus test: voice + SFX + System Pulse + Cold Ambient.

Rebuilds the v2 voice/SFX stems at mix level from the processed voice
files and the v2 SFX cue map, pads them to 60 s, adds the seeded music
layer, runs sidechain/EQ/LUFS chain, then masters with ffmpeg.
"""
from __future__ import annotations
import json, math, re, subprocess, sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_teaser_audio_v2 as v2  # noqa: E402
import synth_bed as sb  # noqa: E402

OUT = ROOT / "out" / "test_60s"
SR = 48000
DUR_S = 60.0
N60 = int(DUR_S * SR)


def _read(path: Path) -> np.ndarray:
    x, sr = sf.read(str(path), dtype="float64", always_2d=True)
    if sr != SR:
        raise RuntimeError(f"sample rate mismatch: {path} {sr}")
    return x


def _write(path: Path, x: np.ndarray):
    path.parent.mkdir(parents=True, exist_ok=True)
    x = np.asarray(x, dtype=np.float32)
    if x.ndim == 1:
        x = np.column_stack([x, x])
    sf.write(str(path), x, SR, subtype="FLOAT")


def build_v2_stems() -> tuple[np.ndarray, np.ndarray]:
    """Exact v2 voice/SFX stems at the levels used in the teaser mix."""
    voice = np.zeros(v2.N, dtype=np.float64)
    for sid, start, end, sp in v2.SCENES:
        x = _read(ROOT / "public" / "scenes" / "processed_v2" / f"{sid}.wav")[:, 0]
        i = int(round(sp * SR)); n = min(len(x), v2.N - i)
        voice[i:i+n] += x[:n]
    voice_st = np.column_stack([voice, voice])

    sfx_dir = ROOT / "public" / "audio_bank" / "sfx_v2"
    names = ["sub_bed","electrical_hum","tape_hiss","mechanical_click","paper_thud",
             "marker_dry","ledger_tick","impact_soft","sub_thump","data_pulse",
             "flow_texture","room_tone","paper_slide"]
    sfx = {n: v2.load(sfx_dir / f"{n}.wav") for n in names}

    sub = np.zeros(v2.N); eh = np.zeros(v2.N); hiss = np.zeros(v2.N); room = np.zeros(v2.N)
    for name, dst, scale in [("sub_bed", sub, 0.040), ("electrical_hum", eh, 0.030),
                             ("tape_hiss", hiss, 0.010), ("room_tone", room, 0.012)]:
        src = sfx[name]
        for k in range(0, v2.N, src.size):
            n = min(src.size, v2.N - k); dst[k:k+n] += src[:n]
        dst *= scale / (np.max(np.abs(dst)) or 1.0)

    env = np.convolve(np.abs(voice), np.ones(int(0.09*SR))/int(0.09*SR), mode="same")
    env = np.convolve(env, np.ones(int(0.30*SR))/int(0.30*SR), mode="same")
    q = np.clip(env / (np.max(env) or 1.0), 0, 1)
    duck = 10 ** (-8.0/20.0 * q)
    sub *= duck; hiss *= duck; room *= duck

    def gate(x, a, b, level=0.0):
        i, j = int(a*SR), int(b*SR); x[i:j] *= level
    gate(sub, 7.20, 8.20); gate(hiss, 7.20, 8.20); gate(room, 7.20, 8.20)
    for arr in (sub, eh, hiss, room):
        gate(arr, 22.10, 22.80); gate(arr, 24.22, 25.50); gate(arr, 26.94, 27.0)
    gate(sub, 0.0, 0.05); gate(hiss, 0.0, 0.05)

    sfx_bus = np.zeros((v2.N, 2))
    for arr in (sub, eh, hiss, room):
        sfx_bus[:, 0] += arr; sfx_bus[:, 1] += arr

    v2.add(sfx_bus, v2.fade(sfx["impact_soft"], 0.002, 0.10), 0.00, -6.0)
    v2.add(sfx_bus, v2.fade(sfx["paper_thud"], 0.002, 0.06), 0.04, -10.0)
    v2.add(sfx_bus, v2.fade(sfx["marker_dry"], 0.003, 0.05), 0.55, -14.0)
    v2.add(sfx_bus, v2.fade(sfx["paper_thud"], 0.002, 0.06), 3.44, -12.0)
    v2.add(sfx_bus, v2.fade(sfx["marker_dry"], 0.003, 0.05), 4.35, -13.0)
    v2.add(sfx_bus, v2.fade(sfx["data_pulse"], 0.003, 0.03), 4.55, -22.0)
    v2.add(sfx_bus, v2.fade(sfx["impact_soft"], 0.002, 0.10), 8.20, -4.0)
    v2.add(sfx_bus, v2.fade(sfx["sub_thump"], 0.002, 0.08), 8.20, -7.0)
    v2.add(sfx_bus, v2.fade(sfx["flow_texture"], 0.15, 0.20), 10.90, -20.0)
    for t in (11.20, 11.80, 12.40, 13.00):
        v2.add(sfx_bus, v2.fade(sfx["ledger_tick"], 0.003, 0.02), t, -26.0)
    v2.add(sfx_bus, v2.fade(sfx["impact_soft"], 0.002, 0.10), 13.35, -6.0)
    v2.add(sfx_bus, v2.fade(sfx["sub_thump"], 0.002, 0.08), 13.35, -9.0)
    v2.add(sfx_bus, v2.fade(sfx["data_pulse"], 0.003, 0.03), 13.35, -14.0)
    v2.add(sfx_bus, v2.fade(sfx["paper_thud"], 0.002, 0.06), 14.64, -12.0)
    v2.add(sfx_bus, v2.fade(sfx["marker_dry"], 0.003, 0.05), 15.35, -13.0)
    v2.add(sfx_bus, v2.fade(sfx["paper_slide"], 0.003, 0.04), 14.85, -20.0)
    v2.add(sfx_bus, v2.fade(sfx["impact_soft"], 0.002, 0.10), 19.00, -4.0)
    v2.add(sfx_bus, v2.fade(sfx["sub_thump"], 0.002, 0.08), 19.00, -7.0)
    v2.add(sfx_bus, v2.fade(sfx["impact_soft"], 0.002, 0.10), 22.80, -2.0)
    v2.add(sfx_bus, v2.fade(sfx["sub_thump"], 0.002, 0.08), 22.80, -5.0)
    v2.add(sfx_bus, v2.fade(sfx["impact_soft"], 0.002, 0.10), 25.50, -9.0)
    v2.add(sfx_bus, v2.fade(sfx["paper_thud"], 0.002, 0.06), 25.53, -12.0)
    v2.add(sfx_bus, v2.fade(sfx["marker_dry"], 0.003, 0.05), 25.90, -13.0)
    return voice_st, sfx_bus


def pad60(x: np.ndarray) -> np.ndarray:
    out = np.zeros((N60, 2), dtype=np.float64)
    n = min(len(x), N60)
    if x.ndim == 1:
        out[:n, 0] = x[:n]; out[:n, 1] = x[:n]
    else:
        out[:n, :] = x[:n, :]
    return out


def vacuum_cut(x: np.ndarray, start_s=42.0, end_s=43.2, fade_ms=15.0) -> np.ndarray:
    y = x.copy()
    a = int(round(start_s * SR)); b = int(round(end_s * SR)); f = int(round(fade_ms / 1000.0 * SR))
    t = np.arange(f, dtype=np.float64) / f
    # raised-cosine fade out ending at zero at a
    y[a-f:a, :] *= (0.5 * (1.0 + np.cos(np.pi * t)))[:, None]
    y[a:b, :] = 0.0
    # raised-cosine fade in starting from zero at b
    y[b:b+f, :] *= (0.5 * (1.0 - np.cos(np.pi * t)))[:, None]
    return y


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    voice_st, sfx_bus = build_v2_stems()
    voice60 = pad60(voice_st)
    sfx60 = pad60(sfx_bus)

    seed = sb.seed_from_case_number("1:24-bk-10646-MB")
    rng = np.random.default_rng(seed)
    bpm = int(rng.integers(112, 121))
    root_hz = float(rng.choice([65.41, 73.42, 87.31]))

    pulse = sb.pulse_seq(
        bpm=bpm, root_hz=root_hz,
        steps=[1.0, 0.0, 0.5, 0.0, 1.0, 0.0, 0.75, 0.25],
        timbre="sine", decay_ms=140.0, duration_ms=60000.0, seed=seed,
    )
    pad = sb.ambient_pad(
        root_hz=root_hz, fifth_ratio=1.501, lfo_hz=0.07, lfo_depth=0.35,
        duration_ms=60000.0, tape_saturation=True, seed=seed + 1,
    )
    raw_music = pulse + pad * 0.5
    raw_music = vacuum_cut(raw_music, 42.0, 43.2, 15.0)

    processed_music = sb.music_bus_chain(
        raw_music, voice60, hpf_hz=75.0,
        dynamic_eq_bands=[(150.0, -3.0, 2.5), (2500.0, -3.0, 3.0)],
        target_lufs=-24.0,
    )
    pre_master = voice60 + sfx60 + processed_music

    _write(OUT / "voice_bus.wav", voice60)
    _write(OUT / "sfx_bus.wav", sfx60)
    _write(OUT / "raw_music.wav", raw_music)
    _write(OUT / "processed_music.wav", processed_music)
    _write(OUT / "pre_master.wav", pre_master)

    # Two-pass loudnorm: the single-pass dynamic mode undershoots (-16.5)
    # on this wide-LRA 60 s program. Pass 1 measures, pass 2 applies the
    # same I/TP/LRA with measured values and the reported target offset.
    probe = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(OUT / "pre_master.wav"),
        "-af", "highpass=f=32:p=2,loudnorm=I=-15.0:TP=-1.4:LRA=7:print_format=json",
        "-f", "null", "-",
    ], capture_output=True, text=True, check=True)
    match = re.search(r"\{[^{}]+\}", probe.stderr, re.S)
    if not match:
        raise RuntimeError("loudnorm pass 1 did not return JSON")
    measured = json.loads(match.group(0))
    master_af = (
        "highpass=f=32:p=2,loudnorm=I=-15.0:TP=-1.4:LRA=7:"
        f"measured_I={measured['input_i']}:measured_TP={measured['input_tp']}:"
        f"measured_LRA={measured['input_lra']}:measured_thresh={measured['input_thresh']}:"
        f"offset={measured['target_offset']}"
    )
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(OUT / "pre_master.wav"),
        "-af", master_af, "-ar", "48000", "-ac", "2", "-c:a", "pcm_f32le",
        str(OUT / "final_mix.wav"),
    ], check=True)

    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(OUT / "final_mix.wav"),
        "-filter_complex", "[0:a]showwaves=s=1600x400:mode=line:colors=white:rate=30,format=yuv420p[v]",
        "-map", "[v]", "-map", "0:a", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast",
        "-c:a", "aac", "-b:a", "192k", "-shortest", str(OUT / "waveform_preview.mp4"),
    ], check=True)

    params = {
        "case_number": "1:24-bk-10646-MB",
        "seed": seed,
        "bpm": bpm,
        "root_hz": root_hz,
        "fifth_ratio": 1.501,
        "lfo_hz": 0.07,
        "lfo_depth": 0.35,
        "vacuum_cut_s": [42.0, 43.2],
        "vacuum_fade_ms": 15.0,
        "target_lufs_music": -24.0,
        "source": "v2 stems rebuilt at mix level from processed_v2 and sfx_v2 cue map",
        "voice_pad": "0-27 s original v2 voice; 27-60 s silence",
        "sfx_pad": "0-27 s original v2 SFX; 27-60 s silence",
    }
    (OUT / "params.json").write_text(json.dumps(params, indent=2) + "\n")
    print(json.dumps(params, indent=2))
    print("wrote", OUT / "final_mix.wav")


if __name__ == "__main__":
    main()
