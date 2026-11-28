#!/usr/bin/env python3
"""WhisperX forced alignment + timeline.json for the AIR = WALL pilot."""
import json
import re
import soundfile as sf
import whisperx
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "public" / "scenes_v2"
MANIFEST = BASE / "manifest.json"

GAP_PART = 0.92
SILENT_GAP = 0.60
HAYMAKER_EXTRA = 3.0
SILENT_DUR = {15: 3.0, 16: 3.0, 17: 3.0, 75: 2.5, 83: 4.0}
PART_ORDER = ["ХУК", "ВДОХ", "ЭСК.1", "ЭСК.2", "ЭСК.3", "ЭСК.4", "ФИНАЛ"]


def gap_after(prev, number):
    if prev["silent"]:
        return SILENT_GAP
    line_type = prev["line_type"]
    if line_type == "JAB":
        return round(0.35 + 0.10 * (number % 2), 3)
    if line_type == "HAYMAKER":
        return round(0.90 + 0.20 * (number % 2) + HAYMAKER_EXTRA, 3)
    return round(0.55 + 0.10 * ((number % 3) / 2), 3)


def norm_tokens(text):
    return re.findall(r"[a-z0-9]+", text.lower())


def resolve_cue(cue, words):
    tokens = norm_tokens(cue)
    if not tokens or not words:
        return None
    word_tokens = [norm_tokens(w["word"]) for w in words]
    best = None
    for i in range(len(words)):
        length = 0
        for n in range(1, min(8, len(tokens)) + 1):
            if i + n > len(words):
                break
            if word_tokens[i + n - 1] != [tokens[n - 1]]:
                break
            length = n
        if length >= 2 and (best is None or length > best[0]):
            best = (length, i)
    if best is None:
        for i, wt in enumerate(word_tokens):
            if wt and wt[0] == tokens[0]:
                best = (1, i)
                break
    if best is None:
        return None
    index = best[1]
    return {
        "word": words[index]["word"],
        "word_index": index,
        "start": words[index]["start"],
        "end": words[index]["end"],
    }


def main():
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    device = "cpu"
    model_a, metadata = whisperx.load_align_model(language_code="en", device=device)

    scenes = []
    cursor = 0.0
    prev_part = None
    spoken = 0.0
    sil = 0.0
    gaps = 0.0
    failures = []

    for scene in manifest["scenes"]:
        number = int(scene["number"])
        part = scene["part"]
        gap = 0.0
        if scenes:
            if part != prev_part:
                gap = GAP_PART
            else:
                gap = gap_after(prev, number)
        prev_part = part
        prev = scene

        if scene["silent"]:
            duration = SILENT_DUR.get(number, 2.5)
            words = []
            sil += duration
        else:
            audio_path = BASE / scene["file"]
            duration = sf.info(audio_path).duration
            audio = whisperx.load_audio(str(audio_path))
            segment = [{"text": scene["tts_text"], "start": 0.0, "end": duration}]
            try:
                result = whisperx.align(
                    segment, model_a, metadata, audio, device, return_char_alignments=False
                )
                raw = []
                for seg in result.get("segments", []):
                    raw.extend(seg.get("words", []))
            except Exception as exc:  # noqa: BLE001
                failures.append((number, repr(exc)))
                raw = []
            words = []
            for word in raw:
                if word.get("start") is None or word.get("end") is None:
                    continue
                words.append(
                    {
                        "word": word["word"],
                        "start": round(float(word["start"]), 3),
                        "end": round(float(word["end"]), 3),
                        "score": round(float(word.get("score", 0.0)), 3),
                    }
                )
            if not words:
                failures.append((number, "no aligned words"))
            spoken += duration

        start = round(cursor + gap, 3)
        end = round(start + duration, 3)
        cursor = end
        gaps += gap

        for word in words:
            word["start"] = round(word["start"] + start, 3)
            word["end"] = round(word["end"] + start, 3)

        cues = []
        for cue in scene["cues"]:
            hit = resolve_cue(cue["text"], words)
            if hit is None:
                cues.append(
                    {
                        "text": cue["text"],
                        "kind": cue["kind"],
                        "resolved": False,
                        "fallback": True,
                        "note": "cue not in this frame's narration (visual/audio hold)",
                        "word": None,
                        "word_index": None,
                        "start": start,
                        "end": start,
                        "relative_start": 0.0,
                    }
                )
            else:
                cues.append(
                    {
                        "text": cue["text"],
                        "kind": cue["kind"],
                        "resolved": True,
                        "fallback": False,
                        "note": None,
                        **hit,
                        "relative_start": round(hit["start"] - start, 3),
                    }
                )

        scenes.append(
            {
                "id": scene["id"],
                "number": number,
                "part": part,
                "phase": scene["phase"],
                "voice": scene["voice"],
                "line_type": scene["line_type"],
                "speed": scene["speed"],
                "silent": scene["silent"],
                "gap_before": round(gap, 3),
                "start": start,
                "duration": round(duration, 3),
                "end": end,
                "audio_file": None if scene["silent"] else f"scenes_v2/{scene['file']}",
                "narration": scene["tts_text"],
                "cues": cues,
                "words": words,
            }
        )

    parts = {}
    for scene in scenes:
        p = scene["part"]
        bucket = parts.setdefault(
            p, {"frames": 0, "spoken": 0.0, "silent": 0.0, "gaps": 0.0, "start": scene["start"], "end": scene["end"]}
        )
        bucket["frames"] += 1
        if scene["silent"]:
            bucket["silent"] += scene["duration"]
        else:
            bucket["spoken"] += scene["duration"]
        bucket["gaps"] += scene["gap_before"]
        bucket["start"] = min(bucket["start"], scene["start"])
        bucket["end"] = max(bucket["end"], scene["end"])

    for p in parts.values():
        p["total"] = round(p["end"] - p["start"], 3)
        for k in ("spoken", "silent", "gaps"):
            p[k] = round(p[k], 3)

    total = round(cursor, 3)
    timeline = {
        "pilot": "AIR = WALL",
        "source": "script_v2.md",
        "voice": manifest["voice"],
        "system_voice": manifest["system_voice"],
        "speed": manifest["speed"],
        "fps": manifest["fps"],
        "frame_count": len(scenes),
        "total_duration": total,
        "spoken_duration": round(spoken, 3),
        "silent_duration": round(sil, 3),
        "gap_duration": round(gaps, 3),
        "gap_policy": {
            "jab": "0.35-0.45",
            "hook_narration": "0.55-0.65",
            "haymaker": "0.90-1.10 + 3.0",
            "part_boundary": GAP_PART,
            "silent_gap": SILENT_GAP,
            "silent_durations": SILENT_DUR,
        },
        "parts": parts,
        "scenes": scenes,
    }

    (BASE / "timeline.json").write_text(
        json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    words_flat = [w for scene in scenes for w in scene["words"]]
    (ROOT / "public" / "subs" / "words_v2.json").write_text(
        json.dumps(words_flat, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    offsets = {str(scene["number"]): scene["start"] for scene in scenes}
    (BASE / "scene_offsets.json").write_text(
        json.dumps(offsets, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    print(f"timeline -> {BASE / 'timeline.json'}")
    print(f"total={total:.2f}s ({int(total//60)}:{total%60:05.2f}) spoken={spoken:.2f}s silent={sil:.2f}s gaps={gaps:.2f}s")
    for p in PART_ORDER:
        v = parts[p]
        print(f"  {p:6} {v['frames']:3} frames  total={v['total']:7.2f}s  spoken={v['spoken']:7.2f}s  silent={v['silent']:5.2f}s")
    print(f"alignment failures: {failures}")


if __name__ == "__main__":
    main()
