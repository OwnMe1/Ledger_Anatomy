#!/usr/bin/env python3
"""Re-time the HSBC frames to their narrated lines while keeping 8:40 total.

The brief's 2-3 s frame table is denser than the script can be spoken at
Kokoro 1.06-1.08. We keep every frame, type, event and voice line, but derive
each frame's duration from its trimmed TTS clip so picture and narration stay
locked. The total stays 520 s; a short tail is left after the last line.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
from hsbc_audio_common import trim_to_file

ROOT = Path(__file__).resolve().parent.parent
EP = ROOT / "src" / "forensic" / "episode" / "hsbc.json"
REPORT = ROOT / "reports" / "hsbc-sinaloa" / "retime_report.json"
TARGET = 520.0
TAIL = 0.6
GAP = 0.055


TRIM = ROOT / "out" / "hsbc" / "trim"


def trimmed_duration(path: Path, fid: str) -> float:
    return trim_to_file(path, TRIM / f"{fid}.wav")


def main() -> int:
    data = json.loads(EP.read_text())
    frames = data["frames"]
    weights = []
    for f in frames:
        v = f.get("voice") or {}
        if v.get("text"):
            p = ROOT / "public" / "episode" / "voice" / f"{f['id']}.wav"
            if not p.exists():
                raise SystemExit(f"missing voice {p}")
            dur = trimmed_duration(p, f['id'])
            weights.append(dur + GAP)
        else:
            weights.append(1.2)
    raw = sum(weights)
    target_voice = TARGET - TAIL
    factor = raw / target_voice
    cursor = 0.0
    old_act = {}
    new_act = {}
    act_times = {"0:00": "Act 1", "1:15": "Act 2", "4:45": "Act 3", "7:25": "Act 3-4"}
    for f, w in zip(frames, weights):
        orig = f["time"]
        if orig in act_times:
            old_act[act_times[orig]] = f["from"]
        f["origFrom"] = f["from"]
        f["origTo"] = f["to"]
        f["origDur"] = f["dur"]
        f["from"] = round(cursor, 3)
        f["to"] = round(cursor + w / factor, 3)
        f["dur"] = round(f["to"] - f["from"], 3)
        if orig in act_times:
            new_act[act_times[orig]] = f["from"]
        cursor += w / factor
    frames[-1]["to"] = TARGET
    frames[-1]["dur"] = round(TARGET - frames[-1]["from"], 3)
    data["duration"] = TARGET
    data["retime"] = {
        "reason": "narrated script is 550 s raw / 548 s trimmed; brief frame table is 518 s",
        "raw_voice_s": round(raw, 3),
        "target_voice_s": round(target_voice, 3),
        "atempo": round(factor, 4),
        "gap_s": GAP,
        "tail_s": TAIL,
        "act_boundaries": {k: round(v, 3) for k, v in new_act.items()},
    }
    EP.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({
        "target_s": TARGET,
        "raw_voice_s": round(raw, 3),
        "target_voice_s": round(target_voice, 3),
        "atempo": round(factor, 4),
        "act_boundaries_old_s": old_act,
        "act_boundaries_new_s": {k: round(v, 3) for k, v in new_act.items()},
        "frames": [
            {"id": f["id"], "brief_time": f["time"], "from": f["from"], "to": f["to"],
             "dur": f["dur"], "orig_dur": f["origDur"]}
            for f in frames
        ],
    }, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"raw_voice_s": round(raw, 3), "atempo": round(factor, 4),
                      "act_boundaries": data["retime"]["act_boundaries"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
