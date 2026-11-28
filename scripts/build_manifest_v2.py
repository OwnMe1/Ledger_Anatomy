#!/usr/bin/env python3
"""Build public/scenes_v2/manifest.json from script_v2.md (pilot AIR = WALL)."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "script_v2.md"
OUT = ROOT / "public" / "scenes_v2"

DEFAULT_VOICE = "am_adam"
SYSTEM_VOICE = "af_bella"
BASE_SPEED = 1.06
HAYMAKER_SPEED = 0.98

AF_BELLA_FRAMES = {32, 72, 87}
HAYMAKER_FRAME = 102
SILENT_FRAMES = {15, 16, 17, 75, 83}

TTS_OVERRIDES = {
    63: "Eiji Nakatsu. He was an engineer. He also watched birds.",
}

PARTS = [
    (1, 14, "ХУК", "HOOK"),
    (15, 17, "ВДОХ", "INHALE"),
    (18, 38, "ЭСК.1", "ESCALATION_1"),
    (39, 59, "ЭСК.2", "ESCALATION_2"),
    (60, 83, "ЭСК.3", "ESCALATION_3"),
    (84, 98, "ЭСК.4", "ESCALATION_4"),
    (99, 113, "ФИНАЛ", "FINAL"),
]

FRAME_RE = re.compile(r"^КАДР (\d+)\.\s*(.*?)(?=^КАДР \d+\.|\Z)", re.M | re.S)
VOICE_RE = re.compile(r"^Голос(?: \[B\] af_bella)?:\s*(.*)$", re.M)
CUE_RE = re.compile(r"(?:На\s+(?:слово\s+)?|на\s+слово\s+)")
CYR_RE = re.compile(r"[А-Яа-яЁё]")

SECONDARY_CUES = {
    27: ["Compresses", "Heats", "Waits"],
    31: ["not a linear bill... a bill that compounds"],
    50: ["those tunnels were cut when two hundred twenty was fast"],
    80: [
        "three hundred, and the law was satisfied",
        "the end of the story",
        "the mountain was quiet",
    ],
    97: ["the next fifty will cost more", "then more than the train has"],
}


def normalize_cue(text):
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def build_cues(description, number):
    cues = [{"text": cue, "kind": "primary"} for cue in extract_cues(description)]
    for secondary in SECONDARY_CUES.get(number, []):
        target = normalize_cue(secondary)
        matched = None
        for cue in cues:
            value = normalize_cue(cue["text"])
            if value and (value == target or target.startswith(value) or value.startswith(target)):
                matched = cue
                break
        if matched is not None:
            matched["kind"] = "secondary"
        else:
            cues.append({"text": secondary, "kind": "secondary"})
    return cues


def part_for(number):
    for lo, hi, part, phase in PARTS:
        if lo <= number <= hi:
            return part, phase
    raise ValueError(f"frame out of range: {number}")


def extract_cues(description):
    cues = []
    for match in CUE_RE.finditer(description):
        tail = description[match.end():]
        cut = len(tail)
        for marker in ("—", "."):
            idx = tail.find(marker)
            if idx != -1:
                cut = min(cut, idx)
        cyr = CYR_RE.search(tail)
        if cyr:
            cut = min(cut, cyr.start())
        cue = tail[:cut].strip().strip(",").strip()
        cue = re.sub(r"\s+", " ", cue)
        if cue and re.search(r"[A-Za-z]", cue) and not CYR_RE.search(cue):
            cues.append(cue)
    return cues


def clean_voice(raw):
    text = raw.strip()
    if text.startswith("—"):
        note = text[1:].strip()
        return "", note
    return re.sub(r"\s+", " ", text).strip(), None


def pronunciation_note(text):
    notes = []
    if "Shinkansen" in text:
        notes.append("Shinkansen")
    if "Nakatsu" in text:
        notes.append("Eiji Nakatsu")
    if "Alfa Ex" in text:
        notes.append("Alfa Ex")
    if re.search(r"twenty-two", text, re.I):
        notes.append("twenty two (no hyphen)")
    return notes


def main():
    text = SRC.read_text(encoding="utf-8")
    scenes = []
    for match in FRAME_RE.finditer(text):
        number = int(match.group(1))
        block = match.group(0)
        body_start = block.find(".", block.find("КАДР")) + 1
        description = block[body_start:]
        voice_match = VOICE_RE.search(description)
        if not voice_match:
            raise RuntimeError(f"frame {number}: no voice line")
        desc = description[: voice_match.start()]
        raw_voice = voice_match.group(1)
        voice_text, note = clean_voice(raw_voice)
        if number in TTS_OVERRIDES:
            note = "tts_text override (manifest only); script text unchanged"
        part, phase = part_for(number)
        voice = SYSTEM_VOICE if "[B] af_bella" in block else DEFAULT_VOICE
        silent = (not voice_text) or number in SILENT_FRAMES
        if not silent and number in SILENT_FRAMES:
            raise RuntimeError(f"frame {number}: expected silent")
        speed = HAYMAKER_SPEED if number == HAYMAKER_FRAME else BASE_SPEED
        tts_text = TTS_OVERRIDES.get(number)
        if tts_text is None:
            tts_text = re.sub(r"twenty-two", "twenty two", voice_text, flags=re.I)
        token_count = len(re.findall(r"[A-Za-z0-9']+", tts_text))
        if number == HAYMAKER_FRAME:
            line_type = "HAYMAKER"
        elif token_count <= 3:
            line_type = "JAB"
        elif token_count <= 6:
            line_type = "HOOK"
        else:
            line_type = "NARRATION"
        pron = pronunciation_note(tts_text)
        scenes.append(
            {
                "id": f"frame_{number:03d}",
                "number": number,
                "part": part,
                "phase": phase,
                "voice": voice,
                "line_type": line_type,
                "speed": speed,
                "silent": silent,
                "text": voice_text,
                "tts_text": tts_text,
                "cues": build_cues(desc, number),
                "pronunciation": pron,
                "note": note,
                "voice_file": f"voice/frame_{number:03d}.txt",
                "file": f"frame_{number:03d}.wav",
                "duration": None,
            }
        )
    if len(scenes) != 113:
        raise RuntimeError(f"expected 113 frames, got {len(scenes)}")
    numbers = [s["number"] for s in scenes]
    if numbers != list(range(1, 114)):
        raise RuntimeError("frame numbers are not contiguous 1..113")

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "voice").mkdir(parents=True, exist_ok=True)
    for scene in scenes:
        (OUT / scene["voice_file"]).write_text(
            (scene["tts_text"] + "\n") if scene["tts_text"] else "",
            encoding="utf-8",
        )

    af = [s["number"] for s in scenes if s["voice"] == SYSTEM_VOICE]
    silent = [s["number"] for s in scenes if s["silent"]]
    word_count = sum(len(re.findall(r"[A-Za-z0-9']+", s["tts_text"])) for s in scenes)
    script_word_count = 1176
    extra_words = sum(
        len(re.findall(r"[A-Za-z0-9']+", s["tts_text"]))
        - len(re.findall(r"[A-Za-z0-9']+", s["text"]))
        for s in scenes
    )
    manifest = {
        "kind": "long",
        "pilot": "AIR = WALL",
        "source": "script_v2.md",
        "voice": DEFAULT_VOICE,
        "system_voice": SYSTEM_VOICE,
        "speed": BASE_SPEED,
        "fps": 60,
        "frame_count": len(scenes),
        "word_count": script_word_count + extra_words,
        "script_word_count": script_word_count,
        "word_count_tokenized": word_count,
        "af_bella_frames": af,
        "silent_frames": silent,
        "haymaker_frame": HAYMAKER_FRAME,
        "scenes": scenes,
    }
    (OUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"wrote {OUT / 'manifest.json'}")
    print(f"frames={len(scenes)} af_bella={af} silent={silent} words={word_count}")


if __name__ == "__main__":
    main()
