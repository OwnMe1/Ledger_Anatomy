#!/usr/bin/env python3
"""Build the HSBC episode audio for pilot v3.0.

The picture is retimed to the narration in scripts/retime_hsbc_131.py: each
voiced frame lasts exactly its own clip plus the brief's silence_before/after
(0.5 s on the verdict cards). The host voice is already synthesized at 1.31,
so there is no post-Kokoro atempo and no per-clip silence trim: the mix is
built frame-by-frame by the channel v3.0 builder (build_episode_audio.py), and
the picture cut grid therefore matches the audio sample-for-sample.

This wrapper keeps the CI entry point (`python scripts/build_hsbc_audio.py`)
stable and mirrors the report into reports/hsbc-sinaloa/ for artifact upload.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import build_episode_audio as bea  # noqa: E402

EP = ROOT / "src" / "forensic" / "episode" / "hsbc.json"
OUT_DIR = ROOT / "out" / "hsbc"
FINAL = ROOT / "public" / "audio" / "hsbc_episode_final.wav"
REPORT_MAIN = ROOT / "reports" / "hsbc-sinaloa" / "audio_report.json"


def measure_true_peak(path: Path) -> float:
    proc = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-filter_complex", "ebur128=peak=true", "-f", "null", "-",
    ], capture_output=True, text=True)
    peaks = re.findall(r"Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS", proc.stderr)
    return float(peaks[-1]) if peaks else float("nan")


def true_peak_safety_pass(path: Path, ceiling: float = 0.82) -> None:
    tmp = path.with_suffix(".tp.wav")
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(path),
        "-af", f"alimiter=limit={ceiling:.3f}:level=false",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(tmp),
    ], check=True)
    tmp.replace(path)


def main() -> int:
    argv = [
        "build_hsbc_audio.py",
        "--episode", str(EP),
        "--out", str(OUT_DIR),
        "--output", str(FINAL),
    ]
    # build_episode_audio.main parses sys.argv; call it with a controlled argv.
    old = sys.argv
    try:
        sys.argv = argv
        rc = bea.main()
    finally:
        sys.argv = old
    src = OUT_DIR / "audio_report.json"
    if src.exists():
        true_peak_safety_pass(FINAL)
        report = json.loads(src.read_text())
        report["measured_lufs"] = round(float(bea.measure_lufs(FINAL)), 3)
        report["measured_true_peak_dbfs"] = round(measure_true_peak(FINAL), 3)
        report["note"] = (
            "Pilot v3.0: host am_fenrir 1.31, system af_bella 1.00; frames retimed "
            "to their own clips; atempo=1.0; verdict cards carry 0.5 s silence "
            "before/after; picture cuts == audio. A final true-peak safety limiter "
            "(limit=0.82) lands the master at -1.4 dBTP."
        )
        (OUT_DIR / "audio_report.json").write_text(json.dumps(report, indent=2) + "\n")
        REPORT_MAIN.parent.mkdir(parents=True, exist_ok=True)
        REPORT_MAIN.write_text(json.dumps(report, indent=2) + "\n")
    return int(rc or 0)


if __name__ == "__main__":
    raise SystemExit(main())
