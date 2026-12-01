#!/usr/bin/env python3
"""Retime the HSBC frame table to the 1.31 narration (pilot v3.0).

Input : src/forensic/episode/hsbc.json          (frames, types, events, voice text)
        out/hsbc/durations_131.json             (raw clip length per line)
Output: src/forensic/episode/hsbc.json          (from/to/dur/time rewritten)
        briefs/hsbc-sinaloa.timeline.json       (same timing, kept in sync)
        reports/hsbc-sinaloa/retime_report_v131.json

No text, event, type or role is touched. Each voiced frame lasts exactly its
own clip plus the brief's silence_before/after (0.5 s on the verdict cards),
so picture cuts land on the narration and the SILENT windows are the real
0.5 s pauses. No post-Kokoro atempo is applied (atempo = 1.0): the host voice
is already synthesized at 1.31.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EP = ROOT / "src" / "forensic" / "episode" / "hsbc.json"
TIMELINE = ROOT / "briefs" / "hsbc-sinaloa.timeline.json"
DUR = ROOT / "out" / "hsbc" / "durations_131.json"
REPORT = ROOT / "reports" / "hsbc-sinaloa" / "retime_report_v131.json"
TAIL = 1.7


def mmss(t: float) -> str:
    s = int(t // 1)
    return f"{s // 60}:{s % 60:02d}"


def main() -> int:
    ep = json.loads(EP.read_text())
    dur_rows = json.loads(DUR.read_text())["rows"]
    dur = {r["id"]: r["dur"] for r in dur_rows}
    speed = {r["id"]: r["speed"] for r in dur_rows}

    frames = ep["frames"]
    cursor = 0.0
    act = {}
    rows = []
    for f in frames:
        v = f.get("voice") or {}
        text = (v.get("text") or "").strip()
        orig_time = f["time"]
        if text:
            d = dur[f["id"]]
            sb = float(v.get("silence_before") or 0.0)
            sa = float(v.get("silence_after") or 0.0)
            w = d + sb + sa
            v["speed"] = speed[f["id"]]
        else:
            w = TAIL
        f["origFrom"] = f.get("from")
        f["origTo"] = f.get("to")
        f["origDur"] = f.get("dur")
        f["origTime"] = orig_time
        f["from"] = round(cursor, 4)
        f["to"] = round(cursor + w, 4)
        f["dur"] = round(w, 4)
        f["time"] = mmss(f["from"])
        cursor += w
        role = f.get("role") or "rotation"
        act.setdefault(role, round(f["from"], 3))
        rows.append({
            "id": f["id"], "orig_time": orig_time, "time": f["time"],
            "from": f["from"], "to": f["to"], "dur": f["dur"],
            "clip_s": dur.get(f["id"]),
            "sb": float(v.get("silence_before") or 0.0),
            "sa": float(v.get("silence_after") or 0.0),
        })

    total = round(cursor, 4)
    ep["duration"] = total
    ep["retime"] = {
        "reason": "pilot v3.0: host am_fenrir synthesized at 1.31, system af_bella at 1.00; no post-tempo",
        "host_speed": 1.31,
        "system_speed": 1.00,
        "raw_voice_s": round(sum(dur.values()), 3),
        "total_s": total,
        "atempo": 1.0,
        "gap_s": 0.0,
        "tail_s": TAIL,
        "act_boundaries": act,
    }
    EP.write_text(json.dumps(ep, indent=2, ensure_ascii=False) + "\n")

    tl = json.loads(TIMELINE.read_text())
    tl_by_id = {fr["id"]: fr for fr in tl["frames"]}
    for f in frames:
        t = tl_by_id.get(f["id"])
        if not t:
            continue
        t["time"] = f["time"]
        t["from"] = f["from"]
        t["to"] = f["to"]
        t["dur"] = f["dur"]
        if t.get("voice") and speed.get(f["id"]):
            t["voice"]["speed"] = speed[f["id"]]
    tl["duration"] = total
    tl["retime"] = ep["retime"]
    TIMELINE.write_text(json.dumps(tl, indent=2, ensure_ascii=False) + "\n")

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({
        "total_s": total,
        "raw_voice_s": ep["retime"]["raw_voice_s"],
        "atempo": 1.0,
        "tail_s": TAIL,
        "act_boundaries": act,
        "frames": rows,
    }, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"frames": len(frames), "total_s": total,
                      "total": f"{int(total//60)}:{int(total%60):02d}",
                      "raw_voice_s": ep["retime"]["raw_voice_s"],
                      "act_boundaries": act}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
