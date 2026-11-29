#!/usr/bin/env python3
"""Deterministic local SFX synthesis for Ledger Anatomy.

Generates sub_pulse, pressure/drone, impact, sub_drop, riser,
paper_rustle, marker_scratch, money_flow, silence_tail and tick.
No external samples, no randomness beyond a fixed seed.
"""
from __future__ import annotations

import argparse
import hashlib
import math
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000

def _t(dur: float) -> np.ndarray:
    return np.arange(int(dur * SR), dtype=np.float64) / SR

def _env(n: int, attack: float = 0.005, release: float = 0.15) -> np.ndarray:
    a = max(1, int(attack * SR)); r = max(1, int(release * SR))
    e = np.ones(n)
    if a < n: e[:a] = np.linspace(0, 1, a)
    if r < n: e[-r:] *= np.linspace(1, 0, r)
    return e

def _lp(x: np.ndarray, cutoff: float) -> np.ndarray:
    a = math.exp(-2 * math.pi * cutoff / SR)
    y = np.empty_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc = a * acc + (1 - a) * v
        y[i] = acc
    return y

def _hp(x: np.ndarray, cutoff: float) -> np.ndarray:
    return x - _lp(x, cutoff)

def _noise(n: int, seed: int) -> np.ndarray:
    return np.random.default_rng(seed).standard_normal(n)

def _norm(x: np.ndarray, peak: float = 0.9) -> np.ndarray:
    m = float(np.max(np.abs(x))) or 1.0
    return x / m * peak

def sub_pulse(dur=4.0, bpm=52.0, freq=48.0, seed=1):
    t = _t(dur); n = len(t)
    beat = 60.0 / bpm
    phase = (t % beat) / beat
    pulse = np.exp(-phase * 7.0) * (phase < 0.55)
    body = np.sin(2 * math.pi * freq * t) * (0.65 + 0.35 * pulse)
    rumble = _lp(_noise(n, seed), 90.0) * 0.25
    return _norm((body + rumble) * _env(n, 0.05, 0.3), 0.55)

def drone(dur=6.0, seed=2):
    t = _t(dur); n = len(t)
    s = (np.sin(2 * math.pi * 54.0 * t) + 0.7 * np.sin(2 * math.pi * 54.7 * t)
         + 0.45 * np.sin(2 * math.pi * 81.0 * t) + 0.2 * np.sin(2 * math.pi * 108.0 * t))
    air = _lp(_noise(n, seed), 1400.0) * 0.22
    rise = np.linspace(0.25, 1.0, n) ** 1.4
    return _norm((s * 0.6 + air) * rise * _env(n, 0.2, 0.4), 0.5)

def impact(dur=1.3, seed=3):
    t = _t(dur); n = len(t)
    body = np.sin(2 * math.pi * (62 - 18 * t / dur) * t) * np.exp(-t * 4.2)
    knock = _lp(_noise(n, seed), 400.0) * np.exp(-t * 22.0)
    click = _hp(_noise(n, seed + 1), 2500.0) * np.exp(-t * 80.0)
    return _norm((body * 1.0 + knock * 0.8 + click * 0.5), 0.92)

def sub_drop(dur=1.8, seed=4):
    t = _t(dur); n = len(t)
    f = 120 * np.exp(-t * 2.2) + 30
    s = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t * 2.0)
    whoosh = _lp(_noise(n, seed), 700.0) * np.exp(-t * 5.0) * 0.5
    return _norm(s + whoosh, 0.9)

def riser(dur=1.2, seed=5):
    t = _t(dur); n = len(t)
    f = 180 + 900 * (t / dur) ** 2
    tone = np.sin(2 * math.pi * np.cumsum(f) / SR) * 0.4
    noise = _hp(_noise(n, seed), 900.0)
    amp = (t / dur) ** 2.2
    return _norm((tone + noise * 0.8) * amp * _env(n, 0.02, 0.04), 0.65)

def paper_rustle(dur=0.45, seed=6):
    t = _t(dur); n = len(t)
    nz = _hp(_noise(n, seed), 1800.0)
    env = np.zeros(n)
    for c in (0.12, 0.3, 0.52, 0.74, 0.9):
        env += np.exp(-((t - c * dur) ** 2) / (2 * (0.035 ** 2)))
    env = np.clip(env, 0, 1.4)
    return _norm(nz * env * _env(n, 0.01, 0.05), 0.5)

def marker_scratch(dur=0.5, seed=7):
    t = _t(dur); n = len(t)
    nz = _hp(_noise(n, seed), 1200.0)
    env = np.clip(np.sin(math.pi * t / dur) ** 0.5, 0, 1)
    jitter = 0.6 + 0.4 * np.sign(np.sin(2 * math.pi * 23 * t))
    return _norm(nz * env * jitter * _env(n, 0.01, 0.08), 0.42)

def money_flow(dur=3.0, seed=8):
    t = _t(dur); n = len(t)
    shimmer = _hp(_noise(n, seed), 3000.0) * 0.35
    pulses = np.zeros(n)
    for k in range(max(2, int(dur * 3.2))):
        c = (k + 0.5) / max(2, int(dur * 3.2))
        pulses += np.exp(-((t - c * dur) ** 2) / (2 * (0.05 ** 2))) * (0.4 + 0.6 * math.sin(k * 1.7) ** 2)
    tone = np.sin(2 * math.pi * 220 * t) * 0.12
    return _norm((shimmer + _lp(pulses, 2500.0) * 0.5 + tone) * _env(n, 0.08, 0.2), 0.4)

def silence_tail(dur=0.7, seed=9):
    t = _t(dur); n = len(t)
    room = _lp(_noise(n, seed), 300.0) * 0.02
    return room * _env(n, 0.05, 0.4)

def tick(dur=0.09, seed=10):
    t = _t(dur); n = len(t)
    click = _hp(_noise(n, seed), 3000.0) * np.exp(-t * 90.0)
    body = np.sin(2 * math.pi * 1900 * t) * np.exp(-t * 55.0) * 0.4
    return _norm(click + body, 0.55)


# --- v2 forensic set: no risers, no pitch sweeps, no coin/braam cues ---

def sub_bed(dur=27.0, freq=47.0, seed=21):
    t = _t(dur); n = len(t)
    mod = 0.55 + 0.45 * (0.5 + 0.5 * np.sin(2 * math.pi * 0.07 * t))
    body = np.sin(2 * math.pi * freq * t) * mod
    rumble = _lp(_noise(n, seed), 110.0) * 0.35
    return _norm((body * 0.75 + rumble) * _env(n, 0.4, 0.6), 0.45)

def electrical_hum(dur=27.0, seed=22):
    t = _t(dur); n = len(t)
    hum = (0.55 * np.sin(2 * math.pi * 50 * t) + 0.22 * np.sin(2 * math.pi * 100 * t)
           + 0.10 * np.sin(2 * math.pi * 150 * t))
    air = _lp(_noise(n, seed), 380.0) * 0.18
    mod = 0.75 + 0.25 * (0.5 + 0.5 * np.sin(2 * math.pi * 0.11 * t + 1.3))
    return _norm((hum * 0.6 + air) * mod * _env(n, 0.5, 0.7), 0.35)

def tape_hiss(dur=27.0, seed=23):
    t = _t(dur); n = len(t)
    nz = _hp(_noise(n, seed), 1800.0) * 0.55 + _hp(_noise(n, seed + 1), 4200.0) * 0.2
    return _norm(nz * _env(n, 0.4, 0.7), 0.22)

def mechanical_click(dur=0.08, seed=24):
    t = _t(dur); n = len(t)
    click = _hp(_noise(n, seed), 1600.0) * np.exp(-t * 120.0)
    body = np.sin(2 * math.pi * 130 * t) * np.exp(-t * 55.0) * 0.35
    return _norm(click + body, 0.55)

def paper_thud(dur=0.26, seed=25):
    t = _t(dur); n = len(t)
    body = np.sin(2 * math.pi * 88 * t) * np.exp(-t * 18.0)
    nz = _lp(_noise(n, seed), 500.0) * np.exp(-t * 28.0) * 0.55
    return _norm((body + nz) * _env(n, 0.004, 0.06), 0.45)

def marker_dry(dur=0.16, seed=26):
    t = _t(dur); n = len(t)
    nz = _hp(_lp(_noise(n, seed), 6200.0), 1900.0)
    env = np.clip(np.sin(math.pi * t / dur) ** 0.7, 0, 1) * (0.7 + 0.3 * (np.sin(2 * math.pi * 31 * t) > 0))
    return _norm(nz * env * _env(n, 0.006, 0.04), 0.34)

def ledger_tick(dur=0.055, seed=27):
    t = _t(dur); n = len(t)
    nz = _hp(_noise(n, seed), 2400.0) * np.exp(-t * 140.0)
    body = np.sin(2 * math.pi * 780 * t) * np.exp(-t * 90.0) * 0.18
    return _norm(nz + body, 0.4)

def impact_soft(dur=0.36, seed=28):
    t = _t(dur); n = len(t)
    body = np.sin(2 * math.pi * 54 * t) * np.exp(-t * 13.0)
    nz = _lp(_noise(n, seed), 420.0) * np.exp(-t * 20.0) * 0.45
    return _norm((body + nz) * _env(n, 0.003, 0.08), 0.8)

def sub_thump(dur=0.30, seed=29):
    t = _t(dur); n = len(t)
    body = np.sin(2 * math.pi * 44 * t) * np.exp(-t * 16.0)
    return _norm(body * _env(n, 0.004, 0.08), 0.7)

def data_pulse(dur=0.12, seed=30):
    t = _t(dur); n = len(t)
    nz = _hp(_lp(_noise(n, seed), 4800.0), 900.0)
    return _norm(nz * np.exp(-t * 35.0) * _env(n, 0.004, 0.03), 0.3)

def flow_texture(dur=3.0, seed=31):
    t = _t(dur); n = len(t)
    nz = _lp(_noise(n, seed), 950.0)
    mod = 0.6 + 0.4 * (0.5 + 0.5 * np.sin(2 * math.pi * 0.9 * t + 0.7))
    return _norm(nz * mod * _env(n, 0.15, 0.3), 0.3)

def room_tone(dur=27.0, seed=32):
    t = _t(dur); n = len(t)
    nz = _lp(_noise(n, seed), 260.0) * 0.6
    hum = np.sin(2 * math.pi * 60 * t) * 0.04
    return _norm((nz + hum) * _env(n, 0.6, 0.8), 0.18)

def paper_slide(dur=0.20, seed=33):
    t = _t(dur); n = len(t)
    nz = _hp(_lp(_noise(n, seed), 5200.0), 1200.0)
    env = np.clip(np.sin(math.pi * t / dur) ** 0.6, 0, 1)
    return _norm(nz * env * _env(n, 0.005, 0.05), 0.3)

# ============================================================================
# TZ #1 music-layer primitives (strict defaults)
# ============================================================================

def seed_from_case_number(case_number: str) -> int:
    """SHA-256(case_number) -> big-endian uint32. Pure function."""
    digest = hashlib.sha256(case_number.encode("utf-8")).digest()
    return int.from_bytes(digest[:4], byteorder="big", signed=False)


def _tri(phase: np.ndarray) -> np.ndarray:
    return 2.0 / np.pi * np.arcsin(np.sin(phase))


def _saw(phase: np.ndarray) -> np.ndarray:
    return 2.0 * (phase / (2.0 * np.pi) - np.floor(phase / (2.0 * np.pi) + 0.5))


def pulse_seq(
    bpm: float = 115.0,
    root_hz: float = 73.42,
    steps: list[float] = [1.0, 0.0, 0.5, 0.0, 1.0, 0.0, 0.75, 0.25],
    timbre: str = "sine",
    decay_ms: float = 140.0,
    accent_pattern: list[float] = [1.0, 0.6, 0.8, 0.6],
    duration_ms: float = 15000.0,
    seed: int = 42,
    sample_rate: int = 48000,
) -> np.ndarray:
    """Short-step pulse sequence, closed LPF. Stereo float32 [N, 2]."""
    if steps is None:
        steps = [1.0, 0.0, 0.5, 0.0, 1.0, 0.0, 0.75, 0.25]
    if accent_pattern is None:
        accent_pattern = [1.0, 0.6, 0.8, 0.6]
    if timbre not in ("sine", "triangle", "saw_filtered"):
        raise ValueError("timbre must be sine, triangle or saw_filtered")
    n = int(duration_ms * 48)
    out = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(seed)
    cutoff = 250.0 + float(rng.uniform(-15.0, 15.0))
    sos_lpf = signal.butter(2, cutoff, btype="low", fs=sample_rate, output="sos")
    step_dur = (60.0 / bpm) / 2.0  # eighth note; 8 steps = one 4/4 bar
    total_steps = int(np.ceil((duration_ms / 1000.0) / step_dur)) + 1
    for k in range(total_steps):
        vel = float(steps[k % len(steps)])
        if vel <= 0.0:
            continue
        t0 = k * step_dur
        if t0 * sample_rate >= n:
            break
        accent = float(accent_pattern[(k // 2) % len(accent_pattern)])
        length = int(min(decay_ms / 1000.0 + 0.02, step_dur) * sample_rate)
        if length <= 1:
            continue
        t = np.arange(length, dtype=np.float64) / sample_rate
        phase = 2.0 * np.pi * root_hz * t
        if timbre == "sine":
            osc = np.sin(phase)
        elif timbre == "triangle":
            osc = _tri(phase)
        else:
            osc = _saw(phase)
        attack = max(1, int(0.003 * sample_rate))
        env = np.ones(length, dtype=np.float64)
        if attack < length:
            env[:attack] = np.linspace(0.0, 1.0, attack)
        env *= np.exp(-np.maximum(0.0, t - 0.003) / (decay_ms / 1000.0))
        start = int(round(t0 * sample_rate))
        end = min(n, start + length)
        out[start:end] += (osc * env * vel * accent)[: end - start]
    out = signal.sosfilt(sos_lpf, out)
    peak = float(np.max(np.abs(out))) or 1.0
    out = out / peak * 0.8
    return np.column_stack([out, out]).astype(np.float32)


def ambient_pad(
    root_hz: float = 73.42,
    fifth_ratio: float = 1.5,
    lfo_hz: float = 0.08,
    lfo_depth: float = 0.35,
    duration_ms: float = 30000.0,
    tape_saturation: bool = True,
    seed: int = 42,
    sample_rate: int = 48000,
) -> np.ndarray:
    """Two detuned oscillators, 3rd-order LPF 250 Hz, 90-degree stereo LFO."""
    n = int(duration_ms * 48)
    t = np.arange(n, dtype=np.float64) / sample_rate
    rng = np.random.default_rng(seed)
    detune = float(rng.uniform(-0.6, 0.6))
    root = root_hz + detune
    fifth = root_hz * fifth_ratio - detune * 0.5
    left = (
        np.sin(2.0 * np.pi * root * t)
        + 0.60 * np.sin(2.0 * np.pi * (root * 1.003) * t)
        + 0.50 * np.sin(2.0 * np.pi * fifth * t)
    )
    right = (
        np.sin(2.0 * np.pi * (root * 1.001) * t)
        + 0.60 * np.sin(2.0 * np.pi * (root * 1.004) * t)
        + 0.50 * np.sin(2.0 * np.pi * (fifth * 1.002) * t)
    )
    sos_lpf = signal.butter(3, 250.0, btype="low", fs=sample_rate, output="sos")
    left = signal.sosfilt(sos_lpf, left)
    right = signal.sosfilt(sos_lpf, right)
    lfo_l = 1.0 - lfo_depth / 2.0 + (lfo_depth / 2.0) * np.sin(2.0 * np.pi * lfo_hz * t)
    lfo_r = 1.0 - lfo_depth / 2.0 + (lfo_depth / 2.0) * np.sin(2.0 * np.pi * lfo_hz * t + np.pi / 2.0)
    left *= lfo_l
    right *= lfo_r
    if tape_saturation:
        left = np.tanh(left * 1.4)
        right = np.tanh(right * 1.4)
    stereo = np.column_stack([left, right])
    peak = float(np.max(np.abs(stereo))) or 1.0
    stereo = stereo / peak * 0.7
    return stereo.astype(np.float32)


def kick_soft(
    freq_hz: float = 68.0,
    decay_ms: float = 180.0,
    click_amount: float = 0.15,
    sample_rate: int = 48000,
) -> np.ndarray:
    """Mono soft kick: pitch drop to ~0.7*f0 in 30 ms + sub + 4 ms click."""
    n = int((decay_ms + 20.0) / 1000.0 * sample_rate)
    t = np.arange(n, dtype=np.float64) / sample_rate
    f = freq_hz * (0.7 + 0.3 * np.exp(-t / 0.012))
    phase = 2.0 * np.pi * np.cumsum(f) / sample_rate
    body = np.sin(phase) * np.exp(-t / (decay_ms / 1000.0))
    sub = np.sin(2.0 * np.pi * (freq_hz * 0.5) * t) * np.exp(-t / (decay_ms / 1000.0)) * 0.5
    click = np.sin(2.0 * np.pi * 1200.0 * t) * np.exp(-t / 0.001) * (t < 0.004) * click_amount
    out = body + sub + click
    peak = float(np.max(np.abs(out))) or 1.0
    return (out / peak * 0.9).astype(np.float32)


def sidechain_gain(
    voice_stem: np.ndarray,
    threshold_db: float = -32.0,
    ratio: float = 4.0,
    attack_ms: float = 15.0,
    release_ms: float = 450.0,
    hold_ms: float = 180.0,
    lookahead_ms: float = 10.0,
    max_gr_db: float = -7.5,
    sample_rate: int = 48000,
) -> np.ndarray:
    """Mono linear gain [N] from the voice stem. Pure function.

    hold_ms keeps the current (low) gain after the voice falls below the
    threshold before the release starts; it prevents gain jumps in short
    word-gaps without changing the release time constant.
    """
    x = np.asarray(voice_stem, dtype=np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    n = len(x)
    look = int(round(lookahead_ms * 48))
    if look > 0:
        x = np.concatenate([x[look:], np.zeros(look, dtype=np.float64)])
    win = max(1, int(0.010 * sample_rate))
    sq = x * x
    rms = np.sqrt(np.convolve(sq, np.ones(win) / win, mode="same") + 1e-12)
    db = 20.0 * np.log10(rms + 1e-9)
    over = np.maximum(0.0, db - threshold_db)
    gr_db = over * (1.0 - 1.0 / ratio)
    gr_db = np.minimum(gr_db, -max_gr_db)
    target = 10.0 ** (-gr_db / 20.0)
    alpha_att = 1.0 - math.exp(-1.0 / (attack_ms / 1000.0 * sample_rate))
    alpha_rel = 1.0 - math.exp(-1.0 / (release_ms / 1000.0 * sample_rate))
    hold_samples = max(0, int(round(hold_ms / 1000.0 * sample_rate)))
    env = np.empty(n, dtype=np.float64)
    e = target[0]
    hold_left = 0
    for i in range(n):
        if target[i] < e:
            # attack; reset the hold so a new low level is held before release
            e = e + alpha_att * (target[i] - e)
            hold_left = hold_samples
        elif hold_left > 0:
            # hold the current low gain
            hold_left -= 1
        else:
            e = e + alpha_rel * (target[i] - e)
        env[i] = e
    return np.clip(env, 0.0, 1.0).astype(np.float32)


def _peaking_sos(freq: float, gain_db: float, q: float, sample_rate: int) -> np.ndarray:
    """RBJ peaking EQ biquad as a single SOS row."""
    a = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * np.pi * freq / sample_rate
    alpha = np.sin(w0) / (2.0 * q)
    b0 = 1.0 + alpha * a
    b1 = -2.0 * np.cos(w0)
    b2 = 1.0 - alpha * a
    a0 = 1.0 + alpha / a
    a1 = -2.0 * np.cos(w0)
    a2 = 1.0 - alpha / a
    b = np.array([b0, b1, b2]) / a0
    aa = np.array([a0, a1, a2]) / a0
    return np.concatenate([b, aa]).reshape(1, 6)


def music_bus_chain(
    input_audio: np.ndarray,
    sidechain_source: np.ndarray,
    hpf_hz: float = 75.0,
    dynamic_eq_bands: list[tuple[float, float, float]] = [(150.0, -3.0, 2.5), (2500.0, -3.0, 3.0)],
    target_lufs: float = -24.0,
    sample_rate: int = 48000,
) -> np.ndarray:
    """HPF -> dynamic EQ -> sidechain -> LUFS normalization. Stereo float32."""
    if dynamic_eq_bands is None:
        dynamic_eq_bands = [(150.0, -3.0, 2.5), (2500.0, -3.0, 3.0)]
    try:
        import pyloudnorm
    except ModuleNotFoundError as exc:
        raise RuntimeError("pyloudnorm is required for music_bus_chain; escalate instead of approximating") from exc
    x = np.asarray(input_audio, dtype=np.float64)
    if x.ndim == 1:
        x = np.column_stack([x, x])
    if x.shape[1] == 1:
        x = np.column_stack([x[:, 0], x[:, 0]])
    sos_hp = signal.butter(4, hpf_hz, btype="high", fs=sample_rate, output="sos")
    x = signal.sosfilt(sos_hp, x, axis=0)
    gain = sidechain_gain(sidechain_source, sample_rate=sample_rate)
    min_gain = 10.0 ** (-7.5 / 20.0)
    env = np.clip((1.0 - gain) / (1.0 - min_gain), 0.0, 1.0)
    for freq, gain_db, q in dynamic_eq_bands:
        sos_peak = _peaking_sos(float(freq), float(gain_db), float(q), sample_rate)
        filtered = signal.sosfilt(sos_peak, x, axis=0)
        x = (1.0 - env)[:, None] * x + env[:, None] * filtered
    x = x * gain[:, None]
    target = float(target_lufs)
    meter = pyloudnorm.Meter(sample_rate)
    loudness = meter.integrated_loudness(x)
    if not np.isfinite(loudness):
        raise RuntimeError("cannot normalize silent music bus")
    x = x * (10.0 ** ((target - loudness) / 20.0))
    return x.astype(np.float32)


KINDS = {
    "sub_pulse": sub_pulse, "pressure": drone, "drone": drone, "impact": impact,
    "sub_drop": sub_drop, "riser": riser, "paper_rustle": paper_rustle,
    "marker_scratch": marker_scratch, "money_flow": money_flow,
    "silence_tail": silence_tail, "tick": tick,
    "sub_bed": sub_bed, "electrical_hum": electrical_hum, "tape_hiss": tape_hiss,
    "mechanical_click": mechanical_click, "paper_thud": paper_thud,
    "marker_dry": marker_dry, "ledger_tick": ledger_tick, "impact_soft": impact_soft,
    "sub_thump": sub_thump, "data_pulse": data_pulse, "flow_texture": flow_texture,
    "room_tone": room_tone, "paper_slide": paper_slide,
}

def write_stereo(path: Path, mono: np.ndarray, sr=SR):
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), np.column_stack([mono, mono]), sr, subtype="PCM_16")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--kind", choices=sorted(KINDS))
    ap.add_argument("--duration", type=float, default=None)
    ap.add_argument("--out", default=None)
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--all-v2", action="store_true")
    ap.add_argument("--dir", default="public/audio_bank/sfx")
    args = ap.parse_args()
    outdir = Path(args.dir)
    if args.all_v2:
        durations = {"sub_bed": 27.0, "electrical_hum": 27.0, "tape_hiss": 27.0,
                     "mechanical_click": 0.08, "paper_thud": 0.26, "marker_dry": 0.16,
                     "ledger_tick": 0.055, "impact_soft": 0.36, "sub_thump": 0.30,
                     "data_pulse": 0.12, "flow_texture": 3.0, "room_tone": 27.0,
                     "paper_slide": 0.20}
        for kind, dur in durations.items():
            write_stereo(outdir / f"{kind}.wav", KINDS[kind](dur))
            print("wrote", outdir / f"{kind}.wav")
        return
    if args.all or not args.kind:
        durations = {"sub_pulse": 27.0, "drone": 6.0, "impact": 1.3, "sub_drop": 1.8,
                     "riser": 1.2, "paper_rustle": 0.45, "marker_scratch": 0.5,
                     "money_flow": 3.0, "silence_tail": 0.7, "tick": 0.09}
        for kind, dur in durations.items():
            write_stereo(outdir / f"{kind}.wav", KINDS[kind](dur))
            print("wrote", outdir / f"{kind}.wav")
        return
    dur = args.duration
    if dur is None:
        dur = 4.0
    out = Path(args.out) if args.out else outdir / f"{args.kind}.wav"
    write_stereo(out, KINDS[args.kind](dur))
    print("wrote", out)

if __name__ == "__main__":
    raise SystemExit(main())
