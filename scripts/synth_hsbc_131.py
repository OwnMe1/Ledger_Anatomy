#!/usr/bin/env python3
"""Synthesize the HSBC narration at the pilot v3.0 host speed.

Host voice am_fenrir: 1.31. System verdict voice af_bella stays at its base
1.00 (AGENTS §5). Text is read verbatim from src/forensic/episode/hsbc.json;
nothing in the script is edited. The raw (untrimmed) clip duration of every
line is recorded so the picture can be retimed to the real audio.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent
EP = ROOT / "src" / "forensic" / "episode" / "hsbc.json"
OUTDIR = ROOT / "public" / "episode" / "voice"
OUTDIR.mkdir(parents=True, exist_ok=True)
REPORT = ROOT / "out" / "hsbc" / "durations_131.json"

HOST_SPEED = 1.31
SYSTEM_SPEED = 1.00


def speed_for(voice: str) -> float:
    return SYSTEM_SPEED if voice.startswith(("af_", "bf_")) else HOST_SPEED


def main() -> int:
    data = json.loads(EP.read_text())
    frames = data["frames"]
    pipe = KPipeline(lang_code="a")
    rows = []
    total = 0.0
    for f in frames:
        v = f.get("voice") or {}
        text = (v.get("text") or "").strip()
        if not text:
            continue
        voice = v.get("voice", "am_fenrir")
        speed = speed_for(voice)
        gen = pipe(text, voice=voice, speed=speed)
        chunks = [a for _, _, a in gen]
        if not chunks:
            raise RuntimeError(f"no audio for {f['id']}")
        audio = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
        out = OUTDIR / f"{f['id']}.wav"
        sf.write(out, audio, 24000)
        dur = len(audio) / 24000
        total += dur
        rows.append({
            "id": f["id"],
            "dur": round(dur, 4),
            "voice": voice,
            "speed": speed,
            "words": len(text.split()),
        })
        print(f"{f['id']} {dur:6.3f}s {voice} {speed}", flush=True)
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({
        "host_speed": HOST_SPEED,
        "system_speed": SYSTEM_SPEED,
        "lines": len(rows),
        "raw_total_s": round(total, 3),
        "raw_total_min": round(total / 60, 3),
        "rows": rows,
    }, indent=2) + "\n")
    print(f"RAW TOTAL {total:.2f}s = {total/60:.2f}min, lines {len(rows)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
