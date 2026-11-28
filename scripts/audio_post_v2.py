#!/usr/bin/env python3
"""Audio post for the AIR = WALL pilot: clean chain per scene + concat manifest."""
import json
import subprocess
import numpy as np
import soundfile as sf
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "public" / "scenes_v2"
POST = BASE / "post"
TIMELINE = BASE / "timeline.json"

MAKEUP_DB = 12
CHAIN = (
    "highpass=f=75,"
    "acompressor=threshold=-18dB:ratio=8:attack=1:release=50,"
    f"volume={MAKEUP_DB}dB,"
    "alimiter=limit=0.65:level=false"
)


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def peak_info(path):
    x, sr = sf.read(path)
    if x.ndim > 1:
        x = x.mean(axis=1)
    if len(x) == 0:
        return 0.0, 0, 0.0
    peak = float(np.max(np.abs(x)))
    clipped = int(np.sum(np.abs(x) >= 0.999))
    return peak, clipped, len(x) / sr


def main():
    POST.mkdir(parents=True, exist_ok=True)
    timeline = json.loads(TIMELINE.read_text(encoding="utf-8"))
    report = []
    for scene in timeline["scenes"]:
        number = scene["number"]
        filename = f"{scene['id']}.wav"
        out = POST / filename
        if scene["silent"]:
            run(
                [
                    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                    "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono",
                    "-t", f"{scene['duration']:.6f}",
                    "-c:a", "pcm_s16le", str(out),
                ]
            )
        else:
            src = BASE / filename
            run(
                [
                    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                    "-i", str(src), "-af", CHAIN,
                    "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", str(out),
                ]
            )
        peak, clipped, dur = peak_info(out)
        report.append(
            {
                "number": number,
                "silent": scene["silent"],
                "dur": round(dur, 3),
                "peak": round(peak, 4),
                "clipped": clipped,
            }
        )

    manifest = {
        "kind": "long",
        "pilot": "AIR = WALL",
        "source": "timeline.json",
        "makeup_db": MAKEUP_DB,
        "chain": CHAIN,
        "scenes": [
            {
                "id": scene["id"],
                "number": scene["number"],
                "file": f"{scene['id']}.wav",
                "phase": scene["phase"],
                "silence_before": scene["gap_before"],
                "duration": scene["duration"],
            }
            for scene in timeline["scenes"]
        ],
    }
    (BASE / "post_manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    peaks = [row["peak"] for row in report if not row["silent"]]
    clipped_total = sum(row["clipped"] for row in report)
    over = [row for row in report if row["peak"] > 0.6501]
    print(f"processed {len(report)} scenes ({sum(1 for r in report if r['silent'])} silent)")
    print(
        f"peak min/mean/max = {min(peaks):.4f}/{sum(peaks)/len(peaks):.4f}/{max(peaks):.4f}"
    )
    print(f"scenes over limiter 0.6501: {[r['number'] for r in over]}")
    print(f"clipped samples (>=0.999): {clipped_total}")
    print(f"post manifest -> {BASE / 'post_manifest.json'}")


if __name__ == "__main__":
    main()
