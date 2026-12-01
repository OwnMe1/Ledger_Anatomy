#!/usr/bin/env python3
"""Build v3.2 HSBC episode data (hsbc_v32.json) from the retimed BRIEF_LINES.

Reuses page/graph/artifact recipes from build_hsbc_episode.py. New event
phrasings are mapped by keyword; anything without a source is marked substitute
and listed in reports/hsbc-sinaloa/frame_delivery_status_v32.json.
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_hsbc_episode as B  # noqa: E402

BRIEF = ROOT / "briefs" / "hsbc-sinaloa.v32.synced.lines"
OUT = ROOT / "src" / "forensic" / "episode" / "hsbc_v32.json"
REPORT = ROOT / "reports" / "hsbc-sinaloa" / "frame_delivery_status_v32.json"


def strip_time(s: str) -> str:
    return re.sub(r"^\s*\d+:\d+(?:\.\d+)?\s*", "", s).strip()


def clean_effect(s: str) -> str:
    s = re.sub(r"\s*инверсия[^;]*$", "", s, flags=re.I)
    s = re.sub(r"\s*fx:\s*[^;]*$", "", s, flags=re.I)
    s = re.sub(r"\s*рассыпается[^;]*$", "", s, flags=re.I)
    s = re.sub(r"\s*на чёрном[^;]*$", "", s, flags=re.I)
    return s.strip(" .")


def type_text(ev: str) -> str:
    cands = []
    for part in ev.split(";"):
        s = clean_effect(strip_time(part))
        if not s:
            continue
        score = len(re.findall(r"[A-Z]", s)) + (6 if "$" in s else 0)
        if "LEDGER ANATOMY" in s.upper():
            score += 20
        cands.append((score, s))
    if not cands:
        return ""
    s = max(cands, key=lambda x: x[0])[1].strip(" «»\"")
    if re.search(r"[\u0400-\u04FF]", s):
        return ""
    return s


def card_spec(fr: dict) -> dict:
    ev = fr.get("event", "")
    m = re.search(r"карточка\s+(.*?)(?:;|$)", ev, re.I)
    raw = (m.group(1) if m else ev).strip()
    parts = [p.strip(" «»\"") for p in raw.split("/") if p.strip()]
    kind = str((fr.get("card") or {}).get("kind") or "verdict").lower()
    if kind == "document_line":
        kind = "docline"
    claim = fr.get("claim") or {}
    hud = claim.get("hud") or {}
    source = " — ".join(x for x in (hud.get("agency"), hud.get("case_number")) if x) or None
    spec = {"kind": kind, "source": source, "verdict": True}
    if kind == "number":
        spec["value"] = parts[0] if parts else ""
        spec["sub"] = (parts[1] if len(parts) > 1 else "").upper()
    elif kind == "docline":
        spec["text"] = parts[0] if parts else ""
    elif kind == "status":
        head = (parts[0] if parts else "").upper()
        spec["lines"] = [w for w in head.split() if w] if len(head) > 14 else [head]
        spec["sub"] = parts[1].upper() if len(parts) > 1 else None
        spec["lines"] = [x for x in spec["lines"] if x]
    else:
        spec["lines"] = [p.upper() for p in parts] or ["VERDICT"]
    return spec


ART_BY_KEYWORD = [
    (("коробк", "teller window"), "0:30"),
    (("грузовик", "cash in transit"), "1:42"),
    (("occ", "зала сената"), "2:17"),
    (("подписан", "зала суда"), "2:53"),
    (("монитор", "серверн"), "3:49"),
    (("отделени", "лондон", "улиц", "банковского"), "0:17"),
]


def artifact_spec(ev: str) -> dict:
    e = ev.lower()
    for keys, t in ART_BY_KEYWORD:
        if any(k in e for k in keys):
            art = B.ARTIFACT_RECIPES[t]
            out = {
                "image": art["image"], "label": art["label"], "source": art["source"],
                "overlay": art.get("overlay"), "overlaySource": art.get("overlaySource"),
                "zoomFrom": 1.0, "zoomTo": 1.06,
            }
            if "signature" in e or "подписан" in e:
                out["overlay"] = "THE SIGNATURE WAS THE END OF THE CASE."
                out["overlaySource"] = "DPA — Cr. No. 12-763"
            return out
    art = B.ARTIFACT_RECIPES["0:17"]
    return {"image": art["image"], "label": art["label"], "source": art["source"],
            "overlay": None, "overlaySource": None, "zoomFrom": 1.0, "zoomTo": 1.06}


def parse_stages(ev: str):
    """Parse v3.2 evidence-ladder stages from an event string."""
    out = []
    for part in ev.split(";"):
        m = re.match(r"^\s*(\d+):(\d+(?:\.\d+)?)\s*", part)
        at = int(m.group(1)) * 60 + float(m.group(2)) if m else None
        low = part.lower()
        if "широк" in low:
            mode = "wide"
        elif "кроп" in low:
            mode = "crop"
        elif "извлеч" in low:
            mode = "type"
        elif "возврат" in low:
            mode = "return"
        else:
            continue
        if at is None:
            at = float(len(out))
        q = re.search(r"[«\"`]([^»\"`]+)[»\"`]", part)
        out.append({"at": round(at, 3), "mode": mode, "text": q.group(1).strip() if q else None})
    if out and out[0]["at"] > 1e-6 and out[0]["mode"] != "wide":
        out.insert(0, {"at": 0.0, "mode": "wide", "text": None})
    last = None
    for s in out:
        if s["text"]:
            last = s["text"]
        if s["mode"] == "type" and not s["text"]:
            s["text"] = last
    out = [s for s in out if s["mode"] != "type" or s.get("text")]
    return out


def ext_doc_key(ev: str):
    e = ev.lower()
    # FRB 2022 press release / termination order
    if ("frb 2022" in e or ("federal reserve" in e and "2022" in e)
            or "order terminated" in e or "termination text" in e
            or "full text" in e or "order term decade" in e
            or "remediation requirement" in e):
        return "frb2022", "exact"
    # false-positive guards: these are not the monitor provision
    if "failure to monitor" in e:
        return "occ10_bulk", "exact"
    if "not monitored" in e or "monitoring system" in e:
        return "psi_60t" if "60" in e else "occ10_bulk", "exact"
    if "at least $881,000,000" in e or ("senate psi" in e and "881" in e):
        return "psi_881_pair", "exact"
    if "senate psi" in e and "$60t" in e:
        return "psi_60t", "exact"
    if "not a final adjudication" in e:
        return "dpa_admission", "exact"
    if "no individuals" in e or "two entities" in e or "defendants" in e:
        return "dpa_defendants", "exact"
    if "all three" in e:
        return "dpa_cooperation", "substitute"
    if "5-year" in e or "five-year" in e or "five years" in e:
        return "dpa_term", "exact"
    if "dpa §2" in e or "dpa: admission" in e or "admission of responsibility" in e:
        return "dpa_admission", "exact"
    if "clawback" in e or "deferred compensation" in e:
        return "dpa_cooperation", "substitute"
    if any(x in e for x in ("monitor provision", "independent monitor", "monitor term",
                            "monitor reports", "monitor scope", "the monitor", "monitor:")):
        return "dpa_extension", "substitute"
    if "compliance program" in e:
        return "dpa_information", "substitute"
    if "puebla low-risk" in e or "rated puebla low" in e:
        return "psi_policy", "exact"
    key = B.doc_key(ev, 0)
    if key == "MISSING_TELLER":
        return "psi_15b", "missing"
    if key:
        return key, "exact"
    return None, "substitute"


def ext_graph_key(ev: str):
    k = B.graph_key(ev)
    if k:
        return k, "exact"
    e = ev.lower()
    rules = [
        ("60t/year", "scale_60t"), ("$60t vs $881m", "scale_60t"),
        ("puebla: $18m", "growth_puebla"),
        ("profit 2011", "compare_profit"), ("$1.9b vs $21.9b", "compare_profit"),
        ("сумма $1.921", "sum_1921"), ("сумма: $1.921", "sum_1921"),
        ("контраст: admission", "tiles_four"),
        ("две плитки", "tiles_docs"),
        ("timeline: 2012", "timeline_dpa"), ("таймлайн: 2012", "timeline_dpa"),
        ("10 years: 2012", "timeline_dpa"), ("frb order span", "timeline_dpa"),
        ("case closed", "timeline_dpa"), ("банк продолжает", "timeline_dpa"),
        ("clawback", "tiles_docs"), ("two flows", "tiles_docs"),
        ("three things", "tiles_docs"), ("two parts", "tiles_four"),
        ("monitor", "clocks"), ("structure: monitor", "block_holding"),
        ("pattern:", "route_puebla"), ("структура держится", "block_holding"),
        ("фейд", "tiles_four"),
    ]
    for needle, key in rules:
        if needle in e:
            status = "exact" if key in ("scale_60t", "growth_puebla", "compare_profit",
                                        "sum_1921", "timeline_dpa") else "substitute"
            return key, status
    return None, "substitute"


DOC_CACHE: dict[str, dict] = {}


def resolve_doc(key: str) -> dict:
    if key in DOC_CACHE:
        return DOC_CACHE[key]
    if key == "psi_881_pair":
        spec = B.resolve_psi_881()
    elif key in B.TEXT_RECIPES:
        spec = B.resolve_text(B.TEXT_RECIPES[key])
    elif key in B.PAGE_RECIPES:
        spec = B.resolve_page(B.PAGE_RECIPES[key])
    else:
        spec = B.resolve_page(B.PAGE_RECIPES["psi_cover"])
    DOC_CACHE[key] = spec
    return spec


def main() -> int:
    from brief_jsonl import load_brief
    ep = load_brief(ROOT / BRIEF.name if False else BRIEF)
    frames = ep["frames"]
    out_frames = []
    report = []
    for i, fr in enumerate(frames, 1):
        typ = str(fr.get("type", ""))
        ev = fr.get("event", "")
        claim = fr.get("claim") or {}
        hud = claim.get("hud") or {}
        voice = fr.get("voice")
        v = None
        if voice and (voice.get("text") or "").strip() not in ("", "-", "None.", "None"):
            is_card = "card" in fr or typ in ("вердикт-карточка", "card")
            sb = float(voice.get("silence_before") or 0.0)
            sa = float(voice.get("silence_after") or 0.0)
            v = {
                "speaker": "system" if is_card else "insider",
                "text": voice["text"].strip(),
                "voice": voice.get("voice", "am_fenrir"),
                "speed": float(voice.get("speed", 1.31)),
            }
            if sb:
                v["silence_before"] = sb
            if sa:
                v["silence_after"] = sa
        f = {
            "id": fr["id"], "from": fr["from"], "to": fr["to"],
            "music": fr.get("music", "BED"), "voice": v,
            "role": fr.get("role"), "event": ev, "index": i,
        }
        delivered = "type"; status = "exact"; note = ""
        if "card" in fr or typ in ("вердикт-карточка", "card"):
            f["card"] = card_spec(fr)
            f["type"] = "card"; delivered = "card"
        elif typ == "type":
            txt = type_text(ev)
            hudlabel = " — ".join(x for x in (hud.get("agency"), hud.get("case_number")) if x) or None
            f["type"] = "type"; delivered = "type"
            f["typeSpec"] = {
                "lines": [txt] if txt else [""],
                "invert": "инверсия" in ev.lower(),
                "hud": hudlabel,
                "big": txt.startswith("$") or (txt.isupper() and len(txt) <= 22),
                "final": "LEDGER ANATOMY" in txt.upper(),
                "accent": "amber" if txt.startswith("$") else ("cyan" if "?" in txt else "paper"),
            }
        elif typ == "live":
            key = "psi_no_due" if "due diligence" in ev.lower() else "psi_email"
            f["type"] = "live"; delivered = "live"
            f["doc"] = dict(resolve_doc(key)); f["doc"]["live"] = True
            f["doc"]["tag"] = "SENATE PSI / INTERNAL EMAIL"
        elif typ == "артефакт":
            f["type"] = "artifact"; delivered = "artifact"
            f["artifact"] = artifact_spec(ev)
        elif typ == "график":
            key, status = ext_graph_key(ev)
            f["type"] = "graph"; delivered = "graph"
            if key and key in B.GRAPH_RECIPES:
                g = dict(B.GRAPH_RECIPES[key])
            else:
                g = dict(B.GRAPH_RECIPES["tiles_four"]); status = "substitute"
            f["graph"] = g
            note = f"graph mapped to {key or 'tiles_four'} ({status})"
        else:
            key, status = ext_doc_key(ev)
            f["type"] = "doc"; delivered = "doc"
            if not key:
                key, status = "psi_cover", "substitute"
            try:
                f["doc"] = dict(resolve_doc(key))
            except Exception as exc:  # noqa: BLE001
                key, status = "psi_cover", "substitute"
                f["doc"] = dict(resolve_doc(key))
                note = f"resolve failed: {exc}"
            st = parse_stages(ev)
            tsec = fr.get("transition_event_sec")
            if st and tsec is not None:
                dur = float(fr["to"]) - float(fr["from"])
                if 0.0 <= float(tsec) <= dur:
                    cand = [x for x in st if x["mode"] in ("crop", "type", "return")]
                    if cand:
                        nearest = min(cand, key=lambda x: abs(x["at"] - float(tsec)))
                        nearest["at"] = round(float(tsec), 3)
                        st.sort(key=lambda x: x["at"])
            if len(st) >= 3:
                f["doc"]["stages"] = st
            if status != "exact":
                f["doc"]["plaque"] = f"SOURCE SUBSTITUTE — {key}"
                f["doc"]["plaqueColor"] = "red" if status == "missing" else "amber"
                f["doc"]["plaqueLabel"] = "ESCALATION" if status == "missing" else "SUBSTITUTE"
            note = note or f"doc mapped to {key} ({status})"
        f["deliveredType"] = delivered
        f["deliveryStatus"] = status
        f["deliveryNote"] = note
        out_frames.append(f)
        report.append({
            "id": fr["id"], "time": round(fr["from"], 3), "requested": typ,
            "delivered": delivered, "status": status, "note": note,
            "source": (f.get("doc") or {}).get("tag") or (f.get("graph") or {}).get("source")
            or (f.get("artifact") or {}).get("source") or (f.get("card") or {}).get("source")
            or (f.get("typeSpec") or {}).get("hud") or "",
        })
    cyr = re.compile(r"[\u0400-\u04FF]")
    def scan(obj, path=""):
        hits = []
        if isinstance(obj, str):
            if cyr.search(obj):
                hits.append((path, obj[:90]))
        elif isinstance(obj, dict):
            for k, v in obj.items():
                if k in ("event", "deliveryNote"):
                    continue
                hits += scan(v, f"{path}.{k}")
        elif isinstance(obj, list):
            for i, v in enumerate(obj):
                hits += scan(v, f"{path}[{i}]")
        return hits
    cyr_hits = []
    for f in out_frames:
        for k, v in f.items():
            if k in ("event", "deliveryNote", "id"):
                continue
            cyr_hits += scan(v, f"{f['id']}.{k}")
    if cyr_hits:
        print("CYRILLIC IN RENDERED SPECS:", len(cyr_hits))
        for h in cyr_hits[:20]:
            print(" ", h)
        return 2
    data = {
        "title": ep.get("title") or ep.get("theme"),
        "fps": int(ep.get("fps") or 30),
        "width": 1920, "height": 1080,
        "duration": float(ep["duration"]),
        "frames": out_frames,
    }
    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    counts = Counter(r["status"] for r in report)
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({
        "episode": str(BRIEF), "total_s": data["duration"], "frames": len(report),
        "status_counts": dict(counts),
        "substitute_ratio": round((counts.get("substitute", 0) + counts.get("missing", 0)) / len(report), 3),
        "frames": report,
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"out": str(OUT), "frames": len(out_frames),
                      "duration": data["duration"], "status": dict(counts),
                      "substitute_ratio": round((counts.get("substitute", 0) + counts.get("missing", 0)) / len(report), 3)},
                     ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
