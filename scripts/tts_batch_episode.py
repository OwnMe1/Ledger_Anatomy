#!/usr/bin/env python3
"""Synthesize every voiced frame, then run one batched word-level sync pass.

Draft builds may pass --no-word-sync to skip ASR (it roughly doubles build time).
Word timings are written to public/audio_bank/<episode>_words.json by
scripts/word_sync.py.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import brief_jsonl as bj  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("timeline", nargs="?", default=str(ROOT / "briefs/hsbc-sinaloa.timeline.json"))
    ap.add_argument("--no-word-sync", action="store_true",
                    help="draft: skip the batched ASR word-level sync pass")
    ap.add_argument("--words-out", default=None)
    ap.add_argument("--tolerance-ms", type=float, default=None)
    ap.add_argument("--escalate-ms", type=float, default=None)
    args = ap.parse_args()

    timeline = Path(args.timeline)
    try:
        data = bj.load_brief(timeline)
    except bj.BriefFormatError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    outdir = ROOT / "public" / "episode" / "voice"
    outdir.mkdir(parents=True, exist_ok=True)
    pipes = {}
    rows = []
    for frame in data["frames"]:
        voice = frame.get("voice")
        if not voice:
            continue
        name = voice["voice"]
        speed = float(voice["speed"])
        text = voice["text"].strip()
        lang = "b" if name.startswith(("bm_", "bf_")) else "a"
        if lang not in pipes:
            pipes[lang] = KPipeline(lang_code=lang)
        gen = pipes[lang](text, voice=name, speed=speed)
        chunks = [a for _, _, a in gen]
        if not chunks:
            raise RuntimeError("no audio " + frame["id"])
        audio = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
        out = outdir / f"{frame['id']}.wav"
        sf.write(out, audio, 24000)
        dur = len(audio) / 24000
        rows.append({"id": frame["id"], "dur": round(dur, 3), "words": len(text.split()),
                     "text": text, "voice": name, "speed": speed})
        print(f"{frame['id']} {dur:6.2f}s {len(text.split()):3d}w", flush=True)
    (ROOT / "out").mkdir(parents=True, exist_ok=True)
    json.dump(rows, open(ROOT / "out" / "tts_durations.json", "w"), indent=2)
    total = sum(r["dur"] for r in rows)
    print("TOTAL", round(total, 2), "s =", round(total / 60, 2), "min; lines", len(rows))

    if args.no_word_sync:
        print("SKIP: word-level sync disabled (--no-word-sync, draft build)")
        return 0

    cmd = [
        sys.executable, str(ROOT / "scripts" / "word_sync.py"),
        "--episode", str(timeline),
    ]
    if args.words_out:
        cmd += ["--out", str(args.words_out)]
    if args.tolerance_ms is not None:
        cmd += ["--tolerance-ms", str(args.tolerance_ms)]
    if args.escalate_ms is not None:
        cmd += ["--escalate-ms", str(args.escalate_ms)]
    result = subprocess.run(cmd)
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
