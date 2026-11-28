#!/usr/bin/env python3
"""In-process batch TTS for the AIR = WALL pilot (loads Kokoro once)."""
import argparse
import json
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ROOT = Path(__file__).resolve().parent.parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", default=str(ROOT / "public" / "scenes_v2" / "manifest.json"))
    parser.add_argument("--only", default=None, help="comma-separated frame numbers")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    manifest_path = Path(args.manifest).resolve()
    base = manifest_path.parent
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    only = {int(x) for x in args.only.split(",")} if args.only else None

    pipeline = KPipeline(lang_code="a")
    done = 0
    skipped = 0
    failures = []
    t_all = time.time()

    for scene in manifest["scenes"]:
        number = int(scene["number"])
        if only is not None and number not in only:
            continue
        if args.limit is not None and done >= args.limit:
            break
        if scene.get("silent"):
            skipped += 1
            continue
        out = base / scene["file"]
        if out.exists() and not args.force:
            skipped += 1
            continue
        text = scene.get("tts_text") or ""
        if not text:
            failures.append((number, "empty text"))
            continue
        t0 = time.time()
        try:
            chunks = [audio for _, _, audio in pipeline(text, voice=scene["voice"], speed=float(scene["speed"]))]
            if not chunks:
                raise RuntimeError("no audio chunks")
            audio = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
            out.parent.mkdir(parents=True, exist_ok=True)
            sf.write(out, audio, 24000)
            dur = len(audio) / 24000
            print(
                f"[{number:03d}] {scene['voice']} speed={scene['speed']} "
                f"dur={dur:.2f}s synth={time.time()-t0:.1f}s :: {text[:60]}",
                flush=True,
            )
            done += 1
        except Exception as exc:  # noqa: BLE001
            failures.append((number, repr(exc)))
            print(f"[{number:03d}] FAIL {exc!r}", flush=True)

    print(f"done={done} skipped={skipped} failures={len(failures)} total={time.time()-t_all:.1f}s")
    if failures:
        print("FAILURES:", failures)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
