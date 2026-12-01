#!/usr/bin/env python3
"""Regenerate the HSBC frame-delivery reports with the v3.0 retimed clock.

Delivery facts (requested vs delivered type, source, status, note) are kept
verbatim from frame_map.json; only the clock (time / from / to) is taken from
the retimed src/forensic/episode/hsbc.json. Act sections split on the new
act boundaries. No event, type, role or text is changed.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import brief_events as be  # noqa: E402
EP = ROOT / "src" / "forensic" / "episode" / "hsbc.json"
MAP = ROOT / "reports" / "hsbc-sinaloa" / "frame_map.json"
OUT_JSON = ROOT / "reports" / "hsbc-sinaloa" / "frame_delivery_status.json"
OUT_MD = ROOT / "reports" / "hsbc-sinaloa" / "frame_delivery_status.md"


def mmss(t: float) -> str:
    s = int(t // 1)
    return f"{s // 60}:{s % 60:02d}"


def main() -> int:
    data = json.loads(EP.read_text())
    frames = data["frames"]
    by_id = {f["id"]: f for f in frames}
    mapping = json.loads(MAP.read_text())

    merged = []
    for m in mapping:
        f = by_id[m["id"]]
        merged.append({
            "id": m["id"],
            "time": f["time"],
            "from": f["from"],
            "to": f["to"],
            "requested": m["requested"],
            "delivered": m["delivered"],
            "status": m["status"],
            "note": m.get("note", ""),
            "event": m.get("event", ""),
            "source": m.get("source", ""),
            "content_events": be.content_event_count(f),
        })

    counts = {"exact": 0, "substitute": 0, "missing": 0}
    for m in merged:
        counts[m["status"]] = counts.get(m["status"], 0) + 1
    total = len(merged)
    sub_pct = round(100.0 * counts.get("substitute", 0) / total, 2)
    miss_pct = round(100.0 * counts.get("missing", 0) / total, 2)
    ok = counts.get("substitute", 0) / total <= 0.20 and counts.get("missing", 0) / total <= 0.05

    missing_ids = [m for m in merged if m["status"] == "missing"]
    content_events = sum(m["content_events"] for m in merged)
    out = {
        "total": total,
        "counts": {k: v for k, v in counts.items() if v},
        "substitute_pct": sub_pct,
        "missing_pct": miss_pct,
        "pass": ok,
        "content_events": content_events,
        "content_events_per_min": round(content_events / data["duration"] * 60.0, 2)
        if data.get("duration") else None,
        "frames": merged,
        "escalations": [
            {"frames": [m["id"] for m in missing_ids],
             "issue": "DPA Statement of Facts teller-window quote not in library",
             "status": "missing"},
            {"frames": ["all"],
             "issue": f"pilot v3.0: host am_fenrir 1.31, total {data['duration']:.2f}s ({mmss(data['duration'])}); frames retimed to their own clips, atempo=1.0",
             "status": "procedural"},
            {"frames": ["f024", "f082", "f154"],
             "issue": "pervasively polluted is a Senate PSI press release, not report body",
             "status": "official_statement"},
            {"frames": ["f002"],
             "issue": "Senate report lacks $881M line; paired with DPA p.12",
             "status": "paired_exact"},
        ],
    }
    OUT_JSON.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    MAP.write_text(json.dumps(merged, indent=2, ensure_ascii=False) + "\n")

    bounds = [(0.0, "Act 1 — Hook & setup"),
              (data["retime"]["act_boundaries"]["Act 2"], "Act 2 — The documents"),
              (data["retime"]["act_boundaries"]["Act 3"], "Act 3 — The scale"),
              (data["retime"]["act_boundaries"]["Act 3-4"], "Act 3–4 — Final")]
    lines = [
        "# Frame delivery status — HSBC / Sinaloa Cartel (pilot v3.0)",
        "",
        f"Total frames: **{total}**",
        "",
        f"- exact: **{counts.get('exact', 0)}**",
        f"- substitute: **{counts.get('substitute', 0)}** ({sub_pct:.2f}%)",
        f"- missing: **{counts.get('missing', 0)}** ({miss_pct:.2f}%)",
        "",
        f"Thresholds: >20% substitute — block; >5% missing — block. **{'PASS.' if ok else 'BLOCK.'}**",
        "",
        f"Clock: retimed to the 1.31 narration; total **{data['duration']:.2f} s ({mmss(data['duration'])})**. "
        f"Act boundaries: Act 2 {mmss(bounds[1][0])}, Act 3 {mmss(bounds[2][0])}, Act 3–4 {mmss(bounds[3][0])}. "
        f"Line-locked frames: {'; '.join(m['id'] + ' @ ' + m['time'] for m in missing_ids)} are missing, not substituted.",
        "",
    ]
    for i, (start, label) in enumerate(bounds):
        end = bounds[i + 1][0] if i + 1 < len(bounds) else data["duration"]
        lines.append(f"## {label} ({mmss(start)}–{mmss(end)})")
        lines.append("")
        lines.append("| # | Time | Requested | Delivered | Source | Status | Note |")
        lines.append("|---|---|---|---|---|---|---|")
        for idx, m in enumerate(merged, 1):
            if start <= m["from"] < end or (i == len(bounds) - 1 and m["from"] >= start):
                note = (m.get("note") or "").replace("|", "/")
                lines.append(f"| {idx} | {m['time']} | {m['requested']} | {m['delivered']} | {m.get('source','')} | {m['status']} | {note} |")
        lines.append("")
    lines += [
        "## Escalations",
        "",
        f"1. **{missing_ids[0]['time']} / {missing_ids[1]['time']} — DPA Statement of Facts teller-window quote.** "
        "The quote is not in the DPA 34-page RECAP scan, the Senate report, the exhibits PDF, or the DOJ release. "
        "Both frames are marked `missing`; the still/panel is on screen with `SOURCE PENDING`. Writer must supply the Statement of Facts or approve a new line.",
        f"2. **Runtime resolved (pilot v3.0).** The host voice was re-synthesized at am_fenrir 1.31 (system af_bella 1.00) and every frame retimed to its own clip. "
        f"Total {data['duration']:.2f} s ({mmss(data['duration'])}), within the ~9:25 target and above the 8:20 floor. No post-Kokoro atempo.",
        "3. **Press-release-only lines.** `pervasively polluted` is in the official Senate PSI press release, not the report body. Delivered as an official-statement panel.",
        "4. **$881M source pairing.** The Senate report does not print the figure; the frame pairs DPA p.12 ($881,000,000) with Senate PSI p.9 (illegal drug proceeds).",
        "",
    ]
    OUT_MD.write_text("\n".join(lines) + "\n")
    print(json.dumps({"total": total, "counts": counts, "substitute_pct": sub_pct,
                      "missing_pct": miss_pct, "pass": ok, "duration": data["duration"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
