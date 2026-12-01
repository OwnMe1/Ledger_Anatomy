#!/usr/bin/env python3
"""Word-level sync for a brief (concept v3.2 §3).

One batched ASR pass (the Whisper/align model is loaded once) over all scene
clips, then every transition word is matched to its scene-local ASR timestamp:

  |shift| <= tolerance_ms      -> snap the event time to the word boundary
  tolerance < |shift| <= esc   -> snap + warning
  |shift| > escalate_ms        -> escalation to the writer
  word not found               -> escalation to the writer

Timings are written to public/audio_bank/<episode>_words.json.
--episode accepts BRIEF_LINES v1 (.lines), BRIEF_BLOCKS v1 (.blocks),
JSONL, or a legacy JSON brief.

Draft builds may pass --no-word-sync to skip ASR entirely.
"""
from __future__ import annotations

import argparse
import datetime as dt
import difflib
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import brief_events as be  # noqa: E402
import brief_jsonl as bj  # noqa: E402

DEFAULT_ROUTING = ROOT / "public" / "audio_bank" / "audio_routing.json"


def load_json(path: Path):
    return json.loads(Path(path).read_text())


def voice_path(frame: dict) -> Path:
    voice = frame.get("voice") or {}
    rel = voice.get("file")
    if rel:
        return ROOT / rel
    return ROOT / "public" / "episode" / "voice" / f"{frame['id']}.wav"


def build_combined(frames: list[dict], total_s: float, out_path: Path):
    placed = []
    sample_rate = 24000
    for f in frames:
        voice = f.get("voice") or {}
        if not (voice.get("text") or "").strip():
            continue
        src = voice_path(f)
        if not src.exists():
            raise RuntimeError(f"missing TTS {src} (run TTS before word sync)")
        audio, sr = sf.read(str(src), always_2d=True, dtype="float32")
        sample_rate = sr
        monoaudio = audio.mean(axis=1)
        start = float(f["from"]) + float(voice.get("silence_before") or 0.0)
        placed.append((f["id"], start, monoaudio))

    n_total = int(round(total_s * sample_rate))
    bus = np.zeros(n_total, dtype=np.float32)
    scenes = []
    for frame_id, start, audio in placed:
        i = int(round(start * sample_rate))
        n = min(len(audio), max(0, n_total - i))
        if n > 0:
            bus[i:i + n] += audio[:n]
        scenes.append({
            "id": frame_id,
            "voice_start": round(start, 3),
            "voice_end": round(start + len(audio) / sample_rate, 3),
        })
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_path), bus, sample_rate, subtype="FLOAT")
    return scenes, sample_rate


def word_match(target: str, words: list[dict], target_sec: float):
    target_norm = be.normalize_word(target)
    if not target_norm:
        return None
    candidates = []
    for word in words:
        norm = be.normalize_word(word["word"])
        if not norm:
            continue
        if norm == target_norm:
            score = 1.0
        elif target_norm in norm or norm in target_norm:
            score = 0.9
        else:
            score = difflib.SequenceMatcher(None, target_norm, norm).ratio()
        if score >= 0.8:
            candidates.append((abs(float(word["local_start"]) - target_sec), score, word))
    if not candidates:
        return None
    candidates.sort(key=lambda c: (c[0], -c[1]))
    return candidates[0][2]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--routing", default=str(DEFAULT_ROUTING))
    ap.add_argument("--audio-dir", default=str(ROOT / "public" / "episode" / "voice"))
    ap.add_argument("--out", default=None,
                    help="default: public/audio_bank/<episode>_words.json")
    ap.add_argument("--python", default=str(Path.home() / "kokoro" / "venv" / "bin" / "python"))
    ap.add_argument("--transcriber", default=str(Path.home() / "kokoro" / "transcribe_local.py"))
    ap.add_argument("--tolerance-ms", type=float, default=None)
    ap.add_argument("--escalate-ms", type=float, default=None)
    ap.add_argument("--combined", default="/tmp/ledger_word_sync_combined.wav")
    ap.add_argument("--no-word-sync", action="store_true",
                    help="draft mode: skip ASR and write nothing")
    args = ap.parse_args()

    if args.no_word_sync:
        print("SKIP: word-level sync disabled (--no-word-sync, draft build)")
        return 0

    routing = load_json(Path(args.routing))
    ws = routing.get("word_sync") or {}
    tolerance_ms = float(args.tolerance_ms if args.tolerance_ms is not None
                         else ws.get("tolerance_ms", 100))
    escalate_ms = float(args.escalate_ms if args.escalate_ms is not None
                        else ws.get("escalate_over_ms", 150))
    if escalate_ms <= tolerance_ms:
        ap.error("--escalate-ms must be greater than --tolerance-ms")

    try:
        ep = bj.load_brief(Path(args.episode))
    except bj.BriefFormatError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    frames = ep.get("frames") or []
    total_s = float(ep.get("duration") or (frames[-1]["to"] if frames else 0.0))
    slug = Path(args.episode).stem
    for suffix in (".timeline", ".brief"):
        if slug.endswith(suffix):
            slug = slug[: -len(suffix)]
            break
    out_path = Path(args.out) if args.out else (
        ROOT / ws.get("timings_dir", "public/audio_bank") / f"{slug}{ws.get('timings_suffix', '_words.json')}"
    )

    combined = Path(args.combined)
    scenes, sample_rate = build_combined(frames, total_s, combined)

    transcriber = Path(args.transcriber)
    python_bin = Path(args.python)
    if not transcriber.exists() or not python_bin.exists():
        print(f"ERROR: ASR not available ({transcriber} / {python_bin})", file=sys.stderr)
        return 1

    global_words_path = combined.with_suffix(".words.json")
    proc = subprocess.run([str(python_bin), str(transcriber), str(combined), str(global_words_path)])
    if proc.returncode != 0:
        print("ERROR: transcriber failed", file=sys.stderr)
        return 1
    global_words = load_json(global_words_path)

    scene_by_id = {s["id"]: s for s in scenes}
    scene_words: dict[str, list[dict]] = {s["id"]: [] for s in scenes}
    for word in global_words:
        gstart = float(word.get("start") or 0.0)
        gend = float(word.get("end") or 0.0)
        for scene in scenes:
            if scene["voice_start"] <= gstart < scene["voice_end"]:
                local_start = gstart - scene["voice_start"]
                local_end = gend - scene["voice_start"]
                scene_words[scene["id"]].append({
                    "word": word.get("word", ""),
                    "start": round(gstart, 3),
                    "end": round(gend, 3),
                    "local_start": round(local_start, 3),
                    "local_end": round(local_end, 3),
                })
                break

    checks = []
    escalations = []
    warnings = []
    for f in frames:
        target = be.transition_word(f)
        if not target:
            continue
        words = scene_words.get(f["id"], [])
        wanted_sec = float(f.get("transition_event_sec") or 0.0)
        match = word_match(target, words, wanted_sec)
        if match is None:
            escalations.append({
                "id": f["id"],
                "issue": "transition word not found in ASR",
                "word": target,
                "wanted_sec": wanted_sec,
            })
            checks.append({"id": f["id"], "word": target, "status": "escalate"})
            continue
        shift_ms = (float(match["local_start"]) - wanted_sec) * 1000.0
        if abs(shift_ms) > escalate_ms:
            status = "escalate"
            escalations.append({
                "id": f["id"],
                "issue": "word shift exceeds escalation threshold",
                "word": target,
                "matched": match["word"],
                "wanted_sec": wanted_sec,
                "word_sec": match["local_start"],
                "shift_ms": round(shift_ms, 1),
            })
        elif abs(shift_ms) > tolerance_ms:
            status = "snap_warn"
            warnings.append({
                "id": f["id"],
                "word": target,
                "shift_ms": round(shift_ms, 1),
            })
        else:
            status = "ok"
        checks.append({
            "id": f["id"],
            "word": target,
            "matched": match["word"],
            "wanted_sec": wanted_sec,
            "event_sec_snapped": match["local_start"],
            "shift_ms": round(shift_ms, 1),
            "status": status,
        })

    report = {
        "episode": str(args.episode),
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "total_s": round(total_s, 3),
        "sample_rate": sample_rate,
        "tolerance_ms": tolerance_ms,
        "escalate_over_ms": escalate_ms,
        "asr": {"transcriber": str(transcriber), "words": len(global_words)},
        "scenes": {
            scene_id: {"voice_start": scene_by_id[scene_id]["voice_start"],
                       "voice_end": scene_by_id[scene_id]["voice_end"],
                       "words": words}
            for scene_id, words in scene_words.items()
        },
        "checks": checks,
        "escalations": escalations,
        "warnings": warnings,
        "status": "block" if escalations else "pass",
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({
        "out": str(out_path),
        "scenes": len(scenes),
        "words": len(global_words),
        "checks": len(checks),
        "escalations": len(escalations),
        "warnings": len(warnings),
        "status": report["status"],
    }, indent=2))
    for escalation in escalations:
        print(f"ESCALATE: {escalation}", file=sys.stderr)
    return 1 if escalations else 0


if __name__ == "__main__":
    raise SystemExit(main())
