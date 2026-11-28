#!/usr/bin/env python3
"""Build src/data/pilot_data.json for the AIR = WALL composition."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TIMELINE = ROOT / "public" / "scenes_v2" / "timeline.json"
OUT = ROOT / "src" / "data" / "pilot_data.json"

A = "assets/images/"
WINDOW = A + "window_curtain.jpg"
PORTAL = A + "tunnel_portal_village.jpg"
TUNNEL = A + "tunnel_interior.jpg"
ZERO = A + "zero_series.jpg"
ZERO_ST = A + "zero_series_station.jpg"
S500 = A + "series_500.jpg"
ALFA = A + "alfa_x.jpg"
BIRD = A + "kingfisher_enters.jpg"
RIVER = A + "river_surface.jpg"
MAP = A + "japan_relief.jpg"
MOUNT = A + "mountains_japan.jpg"
ENG_ROOM = A + "engineer_room.jpg"
ENG_DESK = A + "engineer_desk.jpg"


def v(t, asset=None, text=None, sub=None, accent="blue", **kw):
    return {"type": t, "asset": asset, "text": text, "sub": sub, "accent": accent, **kw}


VIS = {
    1: v("live", WINDOW, "400 M", "FROM THE TUNNEL MOUTH", lut="window"),
    2: v("live", PORTAL, "NOBODY TOUCHED IT", "A TRAIN DID"),
    3: v("live", TUNNEL, "INSIDE", "THE MOUNTAIN"),
    4: v("cad", None, "PISTON", "AIR IS DOING THE PUSHING", "coral"),
    5: v("gauge", None, "SOUND PRESSURE", "DECIBELS", "blue", value=34, unit="dB", dangerAt=70),
    6: v("gauge", None, "LEGAL CEILING", "SEVENTY DECIBELS", "coral", value=70, unit="dB", dangerAt=70),
    7: v("live", WINDOW, "THE TEST", "A HOUSE IS THE INSTRUMENT", lut="window"),
    8: v("gauge", None, "CROSS THE LINE", "THE LINE DOES NOT RUN", "coral", value=94, unit="dB", dangerAt=70),
    9: v("type", None, "AIR", "NOT STEEL. NOT CONCRETE.", "coral"),
    10: v("live", S500, "IRON", "DOES NOT CARE"),
    11: v("type", None, "270", "KILOMETERS PER HOUR", "coral"),
    12: v("live", S500, "MORE POWER", "SAME ZERO"),
    13: v("type", None, "A SHAPE", "THE FIX WAS A SHAPE", "blue"),
    14: v("live", BIRD, "WITHOUT A SPLASH", "ONE ENGINEER LOOKED AT A BIRD", "lime"),
    15: v("live", PORTAL, "INHALE", "THE TUNNEL BREATHES"),
    16: v("live", TUNNEL, "EMPTY RAILS", "INTO THE DARK"),
    17: v("live", WINDOW, "STILL", "THE GLASS DOES NOT MOVE", lut="window"),
    18: v("live", ZERO_ST, "TOKYO", "THE FIRST SHINKANSEN"),
    19: v("live", ZERO, "BULLET NOSE", "ROUND. SMOOTH."),
    20: v("live", S500, "220 KM/H", "ON OPEN TRACK"),
    21: v("map", MAP, "MOSTLY MOUNTAINS", "JAPAN IS A WALL"),
    22: v("live", PORTAL, "MOSTLY TUNNELS", "NOT ONE OBSTACLE. A MEDIUM."),
    23: v("live", PORTAL, "A PISTON", "THE NOSE STOPS BEING A NOSE"),
    24: v("live", S500, "PISTON", "ONE OBJECT. TWO MEANINGS."),
    25: v("cad", None, "COLUMN OF AIR", "AHEAD OF THE TRAIN", "blue"),
    26: v("cad", None, "NOWHERE TO GO", "THE AIR PILES UP", "coral"),
    27: v("event", None, None, None, "blue", event="tunnel27"),
    28: v("event", None, None, None, "coral", event="portal28"),
    29: v("cad", None, "PRESSURE FRONT", "NOT A LEAK. A PLANE.", "coral"),
    30: v("type", None, "CUBE", "NOT LINEAR. THE CUBE OF SPEED.", "coral"),
    31: v("event", None, "EIGHT TIMES", None, "coral", event="wall31"),
    32: v("event", None, "EIGHT TIMES STRONGER", None, "white", event="wall32"),
    33: v("event", None, "TWO HUNDRED SEVENTY KILOMETERS PER HOUR", None, "coral", event="ceiling33"),
    34: v("live", PORTAL, "THE ROAR", "THE VILLAGE", "coral"),
    35: v("panel", None, "CABIN // SILENT", "PASSENGERS HEAR NOTHING", "blue"),
    36: v("live", PORTAL, "OUTSIDE", "IN THE VILLAGE", "coral"),
    37: v("live", PORTAL, "WHERE AIR ESCAPES", "NOT THE RAILS", "blue"),
    38: v("live", TUNNEL, "NOT THE RAILS", "THE EXIT", "blue"),
    39: v("gauge", None, "SPEED", "DROPPING IS EASY", "blue", value=60, unit="KM/H", dangerAt=250),
    40: v("cad", None, "TOUCH THE HOLE", "NOT THE TRAIN", "blue"),
    41: v("live", PORTAL, "BUILD A HOOD", "OVER THE PORTAL", "blue"),
    42: v("cad", None, "SLOTS", "BLEED OUT EARLY", "blue"),
    43: v("cad", None, "NOT THROUGH THE VILLAGE", "PRESSURE LEAVES THROUGH CONCRETE", "blue"),
    44: v("type", None, "SLOPE", "THE SPIKE BECOMES A SLOPE", "blue"),
    45: v("live", PORTAL, "SOFTER", "IT WORKED", "blue"),
    46: v("live", PORTAL, "IT WORKED", "A REAL SUCCESS. FOR NOW.", "blue"),
    47: v("type", None, "THE BILL", "ARRIVED", "coral"),
    48: v("map", MAP, "HUNDREDS OF TUNNELS", "HUNDREDS OF PORTALS", "blue", dots=True),
    49: v("live", PORTAL, "CONCRETE, LAND, YEARS", "EVERY HOOD"),
    50: v("live", MOUNT, "CANNOT REBUILD", "THE MOUNTAIN YOU DRILLED"),
    51: v("cad", None, "A CEILING", "THE HOOD HAS ITS OWN LIMIT", "coral"),
    52: v("type", None, "TIME ≠ SILENCE", "IT BUYS TIME. NOT SILENCE.", "blue"),
    53: v("type", None, "300", "A HOOD IS NOT ENOUGH", "coral"),
    54: v("live", PORTAL, "THE SPIKE RETURNS", "SHORTER. MEANER.", "coral"),
    55: v("cad", None, "SPEED OF SOUND", "340 M/S AHEAD OF THE TRAIN", "coral"),
    56: v("live", S500, "THE SHAPE", "THE ONLY THING LEFT", "blue"),
    57: v("type", None, "NOT THE TUNNEL", "THE SHAPE OF THE NOSE", "blue"),
    58: v("live", ENG_ROOM, "STOP ACTING LIKE ENGINEERS", "THE METHOD CHANGES", "blue"),
    59: v("live", RIVER, "A RIVER", "THE NEXT ANSWER IS ALIVE", "blue"),
    60: v("live", RIVER, "KINGFISHER", "A BIRD DIVES INTO WATER", "lime"),
    61: v("live", BIRD, "NO SPLASH", "THE SURFACE DOES NOT BREAK", "lime"),
    62: v("live", BIRD, "NO SPRAY", "ALMOST NO SOUND", "lime"),
    63: v("live", ENG_DESK, "EIJI NAKATSU", "HE ALSO WATCHED BIRDS", "lime", crop="hands"),
    64: v("type", None, "A TUNNEL AND A BIRD", "ONE ROARED. ONE DID NOT.", "lime"),
    65: v("live", BIRD, "COPIED THE BEAK", "GEOMETRY, NOT MAGIC", "lime"),
    66: v("noseair", None, "A LONG WEDGE", "A SLOW WIDENING", "lime"),
    67: v("noseair", None, "SMALL STEPS", "NOT ONE WALL", "lime"),
    68: v("noseair", None, "GIVEN TIME", "THE AIR IS NOT STOPPED", "lime"),
    69: v("noseair", None, "LONG SOFT PUSH", "ONE HARD HIT BECOMES A LONG SOFT PUSH", "lime"),
    70: v("cad", None, "THE WIND TUNNEL AGREED", "WITH THE RIVER", "lime"),
    71: v("type", None, "30 / 15 / 10", "LESS DRAG. LESS ENERGY. MORE SPEED.", "lime"),
    72: v("type", None, "15 M", "SYSTEM", "white", system=True),
    73: v("live", S500, "SERIES 500", "FIFTEEN METERS OF NOSE", "lime"),
    74: v("live", S500, "300 KM/H", "LEGAL. QUIET. CHEAPER.", "lime"),
    75: v("live", PORTAL, "QUIET", "THE VILLAGE DOES NOT SHAKE", "lime"),
    76: v("panel", None, "FRONT CAR // CORRIDOR", "THE NOSE IS NOT FREE", "coral"),
    77: v("live", ENG_ROOM, "ACCEPTED", "NOBODY WAS FOOLED", "blue"),
    78: v("live", PORTAL, "SOFT BOOM", "INSTEAD OF A CRACK", "blue"),
    79: v("panel", None, "CABIN // NOBODY LOOKS UP", "FELT NOTHING AT ALL", "blue"),
    80: v("live", PORTAL, "THE END OF THE STORY", "THE MOUNTAIN WAS QUIET", "blue"),
    81: v("live", BIRD, "PATIENT", "THE BEAK IS NOT SHARP", "blue"),
    82: v("cad", None, "PATIENCE IN GEOMETRY", "PRESSURE CLIMBS. IT DOES NOT JUMP.", "blue"),
    83: v("silence", TUNNEL, "SILENCE", "THE FALSE BOTTOM", "blue"),
    84: v("type", None, "360", "THE NEXT NUMBER ARRIVED", "coral"),
    85: v("type", None, "60", "ONLY SIXTY", "coral"),
    86: v("live", ALFA, "THE BEAK GROWS", "AGAIN", "coral"),
    87: v("type", None, "22 M", "SYSTEM", "white", system=True),
    88: v("live", ALFA, "ALFA-X", "ALMOST AN ENTIRE CAR", "coral"),
    89: v("live", ALFA, "ALL NOSE. NO SEATS.", "THE TEST TRAIN IS CALLED ALFA-X", "coral"),
    90: v("type", None, "3 ROWS", "THE WHOLE CABIN", "coral"),
    91: v("type", None, "3 ROWS", "THE TRAIN GAVE UP ITS BODY", "coral"),
    92: v("live", TUNNEL, "THE LIMIT IS THE TUBE", "NOT THE NOSE", "coral"),
    93: v("cad", None, "YOU CAN'T DELETE IT", "YOU CAN STRETCH THE PUSH", "coral"),
    94: v("event", None, None, None, "coral", event="nose94"),
    95: v("event", None, None, None, "coral", event="timetable95"),
    96: v("live", ALFA, "A TESTBED", "NOT A TRAIN", "coral"),
    97: v("type", None, "7 M → 60 KM/H", "THEN LESS. THEN NOTHING.", "coral"),
    98: v("live", PORTAL, "THE RATE GETS WORSE", "THE EXCHANGE RATE", "coral"),
    99: v("silence", TUNNEL, "EMPTY", "NOTHING MOVES INSIDE IT", "blue"),
    100: v("type", None, "", "THEN THE SOUND ARRIVES", "blue"),
    101: v("type", None, "2× / 8×", "TWICE THE SPEED. EIGHT TIMES THE PUNCH.", "coral"),
    102: v("haymaker", S500, "YOU DON'T BEAT AIR. YOU RESHAPE IT.", "HAYMAKER", "white"),
    103: v("live", WINDOW, "BUT IT SHAKES LESS", "FOUR HUNDRED METERS OUT", lut="window"),
    104: v("live", PORTAL, "SAME PORTAL", "DIFFERENT SHAPE", "blue"),
    105: v("recursion", PORTAL, "SERIES ZERO", "A FLAT NOSE AGAINST A MOUNTAIN", "blue", inset=ZERO, inset_label="SERIES ZERO"),
    106: v("recursion", PORTAL, "22 METERS", "IN THE SAME PLACE", "coral", inset=ALFA, inset_label="ALFA-X // 22 M"),
    107: v("live", MOUNT, "THE MOUNTAIN DID NOT MOVE", "THE TRAIN CHANGED SHAPE", "blue"),
    108: v("live", TUNNEL, "THE NEXT WALL IS THE TUNNEL", "NOT A SHAPE", "blue"),
    109: v("cad", None, "TAKE THE AIR OUT", "OF THE PIPE", "lime"),
    110: v("cad", None, "REMOVED", "THE AIR WILL NOT BE RESHAPED AGAIN", "lime"),
    111: v("live", BIRD, "NO BEAK FOR THAT", "NATURE WILL NOT HELP AGAIN", "blue"),
    112: v("cad", None, "A TUBE IS ALREADY EMPTY", "SOMEWHERE IN A LAB", "blue"),
    113: v("cad", None, "THE NEXT FILM", "WHAT A TRAIN LOOKS LIKE WITH NOTHING TO PUSH", "blue", tube=True),
}

MUSIC = [
    ("A", "audio_bank/slot_a_sub.wav", 1, 14, 0.20, True),
    ("A", "audio_bank/slot_a_sub.wav", 100, 100, 0.16, False),
    ("B", "audio_bank/slot_b_warm_chords.mp3", 18, 27, 0.20, True),
    ("C", "audio_bank/slot_c_techno120.mp3", 30, 30, 0.22, False),
    ("D", "audio_bank/slot_d_techloop4.mp3", 39, 59, 0.16, True),
    ("E", "audio_bank/slot_e_memories.mp3", 63, 69, 0.22, True),
    ("F", "audio_bank/slot_f_flight110.mp3", 74, 76, 0.22, False),
    ("G", "audio_bank/slot_g_ambient_pad.mp3", 46, 46, 0.20, False),
    ("G", "audio_bank/slot_g_ambient_pad.mp3", 80, 82, 0.18, False),
    ("G", "audio_bank/slot_g_ambient_pad.mp3", 103, 106, 0.16, False),
    ("H", "audio_bank/slot_h_industrial137.mp3", 86, 86, 0.24, False),
    ("I", "audio_bank/slot_i_machine_drone.mp3", 92, 97, 0.18, False),
    ("J", "audio_bank/slot_j_tone.wav", 109, 113, 0.16, False),
    ("K", "audio_bank/slot_k_tick.wav", 48, 48, 0.20, False),
    ("A-2", "audio_bank/slot_a2_dry_kick.wav", 11, 11, 0.24, False),
]

SFX = [
    ("audio_bank/sfx_impact_metal.mp3", 47, 300, 0.55),
    ("audio_bank/sfx_impact_metal.mp3", 54, 300, 0.55),
    ("audio_bank/sfx_impact_metal.mp3", 84, 300, 0.55),
    ("audio_bank/sfx_impact_metal.mp3", 98, 300, 0.55),
    ("audio_bank/sfx_riser.mp3", 55, 540, 0.40),
    ("audio_bank/sfx_riser.mp3", 94, 540, 0.40),
    ("audio_bank/sfx_riser.mp3", 109, 540, 0.35),
]


def main():
    timeline = json.loads(TIMELINE.read_text(encoding="utf-8"))
    scenes = timeline["scenes"]
    by_number = {s["number"]: s for s in scenes}

    out_scenes = []
    for scene in scenes:
        number = scene["number"]
        visual = VIS.get(number)
        if visual is None:
            visual = v("panel", None, scene["narration"][:48], "FRAME %03d" % number, "blue")
        out_scenes.append(
            {
                "id": scene["id"],
                "number": number,
                "part": scene["part"],
                "start": scene["start"],
                "duration": scene["duration"],
                "narration": scene["narration"],
                "words": scene["words"],
                "visual": visual,
                "silent": scene["silent"],
            }
        )

    music = []
    for slot, file, a, b, volume, loop in MUSIC:
        start = by_number[a]["start"]
        end = by_number[b]["end"]
        music.append(
            {
                "slot": slot,
                "file": file,
                "start": round(start, 3),
                "duration": round(end - start, 3),
                "volume": volume,
                "loop": loop,
            }
        )

    def word_time(number, text):
        scene = by_number[number]
        target = re.sub(r"[^a-z0-9]", "", text.lower())
        for word in scene["words"]:
            if re.sub(r"[^a-z0-9]", "", word["word"].lower()) == target:
                return word["start"]
        return scene["start"]

    sfx = []
    for file, frame, length_frames, volume in SFX:
        start = by_number[frame]["start"]
        sfx.append(
            {
                "file": file,
                "start": round(start, 3),
                "frames": length_frames,
                "volume": volume,
            }
        )

    out = word_time(28, "out")
    sfx.append({"file": "audio_bank/sfx_riser.mp3", "start": round(out - 1.2, 3), "frames": 540, "volume": 0.4})
    sfx.append({"file": "audio_bank/sfx_impact_metal.mp3", "start": round(out, 3), "frames": 300, "volume": 0.65})

    double = word_time(31, "Double")
    heavier = word_time(31, "heavier")
    for i in range(8):
        at = double + (heavier - double) * i / 7
        sfx.append({"file": "audio_bank/sfx_impact_metal.mp3", "start": round(at, 3), "frames": 120, "volume": round(0.28 + i * 0.04, 3)})

    sfx.append({"file": "sfx/click.mp3", "start": round(by_number[32]["start"], 3), "frames": 30, "volume": 0.5})
    ceiling = word_time(33, "ceiling")
    sfx.append({"file": "audio_bank/sfx_impact_metal.mp3", "start": round(ceiling, 3), "frames": 240, "volume": 0.55})
    ram = word_time(94, "ram")
    sfx.append({"file": "audio_bank/sfx_impact_metal.mp3", "start": round(ram, 3), "frames": 240, "volume": 0.6})
    sfx.append({"file": "audio_bank/sfx_impact_metal.mp3", "start": round(by_number[95]["start"], 3), "frames": 240, "volume": 0.6})
    timetable = word_time(95, "timetable")
    sfx.append({"file": "sfx/impact.mp3", "start": round(timetable, 3), "frames": 120, "volume": 0.45})

    data = {
        "title": "AIR = WALL",
        "subtitle": "THE TUNNEL BOOM",
        "channel": "KINETIC OVERDRIVE",
        "episode": "PILOT",
        "fps": timeline["fps"],
        "total_duration": timeline["total_duration"],
        "music": music,
        "sfx": sfx,
        "scenes": out_scenes,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    from collections import Counter
    print("wrote", OUT)
    print("scenes", len(out_scenes), "music", len(music), "sfx", len(sfx))
    print("visual types", Counter(s["visual"]["type"] for s in out_scenes))


if __name__ == "__main__":
    main()
