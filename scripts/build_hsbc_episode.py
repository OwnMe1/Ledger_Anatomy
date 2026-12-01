#!/usr/bin/env python3
"""Build the HSBC / Sinaloa pilot episode JSON and all page assets.

Input:  briefs/hsbc-sinaloa.timeline.json (parsed brief)
Source: public/documents/hsbc-sinaloa/raw/*.pdf, text/*.json, artifacts/*.jpg
Output: src/forensic/episode/hsbc.json
        public/documents/hsbc-sinaloa/pages/*.png
        public/documents/hsbc-sinaloa/manifest.json
        public/episode/hsbc_tts_manifest.json + hsbc_voice_txt/*.txt
"""
from __future__ import annotations

import json
import math
import re
from datetime import datetime, timezone
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "public" / "documents" / "hsbc-sinaloa" / "raw"
PAGES = ROOT / "public" / "documents" / "hsbc-sinaloa" / "pages"
TEXT = ROOT / "public" / "documents" / "hsbc-sinaloa" / "text"
ARTIFACTS = ROOT / "public" / "documents" / "hsbc-sinaloa" / "artifacts"
PAGES.mkdir(parents=True, exist_ok=True)
TEXT.mkdir(parents=True, exist_ok=True)

DPA_OCR = json.loads((RAW / "dpa_ocr" / "ocr.json").read_text())
TIMELINE = json.loads((ROOT / "briefs" / "hsbc-sinaloa.timeline.json").read_text())

# ---------------------------------------------------------------------------
# Source recipes
# ---------------------------------------------------------------------------

PDFS = {
    "dpa": RAW / "dpa.pdf",
    "psi": RAW / "psi_report.pdf",
    "occ12a": RAW / "occ2012_173a.pdf",
    "occ12b": RAW / "occ2012_173b.pdf",
    "occ10": RAW / "occ2010_121a.pdf",
    "frb12": RAW / "frb2012_a1.pdf",
}

# key: pdf, page, search phrases, tag, hud/case, hud label, colour, plaque
PAGE_RECIPES = {
    # ---- DPA (scanned, OCR rects) ----
    "dpa_title": dict(pdf="dpa", page=1, ocr=["DEFERRED PROSECUTION AGREEMENT", "Cr.No.12-763"],
                      tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_admission": dict(pdf="dpa", page=3, ocr=["admit, accept and acknowledge"],
                          tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_true": dict(pdf="dpa", page=3, ocr=["true and accurate"],
                     tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_term": dict(pdf="dpa", page=3, ocr=["five (5) years"],
                     tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="amber"),
    "dpa_extension": dict(pdf="dpa", page=4, ocr=["additional period of one year"],
                          tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="amber"),
    "dpa_information": dict(pdf="dpa", page=2, ocr=["four-count", "Information"],
                            tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_count_a": dict(pdf="dpa", page=2, ocr=["53i8(h)"],
                        tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_count_b": dict(pdf="dpa", page=2, ocr=["53i8(i)", "correspondent"],
                        tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_count_c": dict(pdf="dpa", page=2, ocr=["Trading with the", "Enemy Act"],
                        tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_correspondent": dict(pdf="dpa", page=2, ocr=["correspondent bank accounts", "53i8(i)"],
                              tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_881": dict(pdf="dpa", page=12, ocr=["88i,ooo"],
                    tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="red"),
    "dpa_375": dict(pdf="dpa", page=13, ocr=["375,000,000"],
                    tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="amber"),
    "dpa_forfeit": dict(pdf="dpa", page=17, ocr=["l,256,0oo"],
                        tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="red"),
    "dpa_dismissal": dict(pdf="dpa", page=18, ocr=["dismissal"],
                          tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_cooperation": dict(pdf="dpa", page=5, ocr=["cooperation with the Department"],
                            tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_occ_order": dict(pdf="dpa", page=10, ocr=["consent Cease and Desist"],
                          tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_defendants": dict(pdf="dpa", page=1, ocr=["HSBC BANK USA", "HSBC HOLDINGS PLC"],
                           tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_citation": dict(pdf="dpa", page=1, ocr=["Cr.No.12-763", "EASTERN DISTRICT"],
                         tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_signature": dict(pdf="dpa", page=25, ocr=["Stuart", "Date"],
                          tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),
    "dpa_statement": dict(pdf="dpa", page=3, ocr=["statement of Facts", "Attachment A"],
                          tag="DPA", case="Cr. No. 12-763 (E.D.N.Y.)", hud="CASE NO.", color="cyan"),

    # ---- Senate PSI report (text layer) ----
    "psi_cover": dict(pdf="psi", page=1, search=["HSBC Case History"],
                      tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="cyan"),
    "psi_drug_proceeds": dict(pdf="psi", page=9, search=["illegal drug proceeds", "drug proceeds"],
                              tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="red"),
    "psi_17000": dict(pdf="psi", page=8, search=["17,000 alerts"],
                      tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="red"),
    "psi_60t": dict(pdf="psi", page=8, search=["$60 trillion"],
                    tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="amber"),
    "psi_15b": dict(pdf="psi", page=8, search=["$15 billion in bulk cash"],
                    tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="amber"),
    "psi_puebla": dict(pdf="psi", page=85, search=["Casa de Cambio Puebla", "Puebla"],
                       tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="amber"),
    "psi_83": dict(pdf="psi", page=14, search=["83 Matters Requiring Attention"],
                   tag="SENATE PSI", case="S. Hrg. 112-597 / PSI Report", hud="SOURCE", color="cyan"),
    "psi_email": dict(pdf="psi", page=53, search=["no recognizable compliance", "compliance and money laundering function"],
                      tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="red"),
    "psi_under_siege": dict(pdf="psi", page=9, search=["under siege from drug crime"],
                            tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="red"),
    "psi_tolerated": dict(pdf="psi", page=14, search=["tolerated severe AML deficiencies for years"],
                          tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="red"),
    "psi_high_risk": dict(pdf="psi", page=40, search=["HIGH RISK AFFILIATE", "high risk affiliate"],
                          tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="amber"),
    "psi_no_due": dict(pdf="psi", page=40, search=["did not conduct any due diligence"],
                       tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="red"),
    "psi_policy": dict(pdf="psi", page=40, search=["required no due diligence prior to opening"],
                       tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="red"),
    "psi_wachovia": dict(pdf="psi", page=85, search=["Wachovia", "Casa de Cambio Puebla"],
                         tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="amber"),
    "psi_growth": dict(pdf="psi", page=89, search=["$18 million in February 2005", "to $113 million in March 2007"],
                       tag="SENATE PSI", case="U.S. Senate PSI — July 16, 2012", hud="SOURCE", color="amber"),

    # ---- OCC orders ----
    "occ12_500": dict(pdf="occ12b", page=6, search=["five hundred million dollars", "$500,000,000"],
                      tag="OCC", case="NR 2012-173 / AA-EC-12-112", hud="ORDER", color="amber"),
    "occ12_critical": dict(pdf="occ12b", page=3, search=["critical deficiencies"],
                           tag="OCC", case="NR 2012-173 / AA-EC-12-112", hud="ORDER", color="red"),
    "occ12_bulk": dict(pdf="occ12b", page=3, search=["bulk cash", "due diligence"],
                       tag="OCC", case="NR 2012-173 / AA-EC-12-112", hud="ORDER", color="amber"),
    "occ12_enterprise": dict(pdf="occ12a", page=3, search=["ENTERPRISE-WIDE COMPLIANCE PROGRAM", "enterprise-wide compliance program"],
                             tag="OCC", case="NR 2012-173 / AA-EC-2012-140", hud="ORDER", color="cyan"),
    "occ10_critical": dict(pdf="occ10", page=2, search=["critical deficiencies"],
                           tag="OCC", case="NR 2010-121", hud="ORDER", color="red"),
    "occ10_bulk": dict(pdf="occ10", page=3, search=["bulk cash", "due diligence"],
                       tag="OCC", case="NR 2010-121", hud="ORDER", color="amber"),
    "occ10_order": dict(pdf="occ10", page=1, search=["CONSENT ORDER", "Cease and Desist Order"],
                        tag="OCC", case="NR 2010-121", hud="ORDER", color="cyan"),
    "frb_165": dict(pdf="frb12", page=6, search=["$165,000,000"],
                    tag="FRB", case="FRB 20121211b", hud="ORDER", color="amber"),
}

TEXT_RECIPES = {
    "doj_1256": dict(src="doj_1256", color="red"),
    "doj_665": dict(src="doj_665", color="amber"),
    "doj_881": dict(src="doj_881", color="red"),
    "occ12_release_500": dict(src="occ12_500", color="amber"),
    "occ12_release_largest": dict(src="occ12_largest", color="amber"),
    "occ10_release": dict(src="occ10_release", color="cyan"),
    "frb12_19": dict(src="frb12_19", color="amber"),
    "frb12_largest": dict(src="frb12_largest", color="amber"),
    "frb2022": dict(src="frb2022", color="cyan"),
    "sec_219": dict(src="sec_219", color="amber"),
    "psi_polluted": dict(src="psi_polluted", color="red"),
}

# ---------------------------------------------------------------------------
# Page rendering + rect extraction
# ---------------------------------------------------------------------------

_doc_cache: dict[str, pymupdf.Document] = {}


def pdf_doc(key: str) -> pymupdf.Document:
    if key not in _doc_cache:
        _doc_cache[key] = pymupdf.open(PDFS[key])
    return _doc_cache[key]


def norm_rect(rect, pw, ph):
    sx, sy = 612.0 / pw, 792.0 / ph
    return [round(rect[0] * sx, 2), round(rect[1] * sy, 2), round(rect[2] * sx, 2), round(rect[3] * sy, 2)]


def render(key: str, page_no: int):
    doc = pdf_doc(key)
    page = doc[page_no - 1]
    pw, ph = page.rect.width, page.rect.height
    out = PAGES / f"{key}_p{page_no}.png"
    if not out.exists():
        pix = page.get_pixmap(matrix=pymupdf.Matrix(3, 3), alpha=False)
        pix.save(out)
    else:
        pix = page.get_pixmap(matrix=pymupdf.Matrix(3, 3), alpha=False)
    return out, pix.width, pix.height, pw, ph


def text_rects(key: str, page_no: int, phrases: list[str], pw, ph):
    page = pdf_doc(key)[page_no - 1]
    found = []
    for phrase in phrases:
        hits = page.search_for(phrase)
        if not hits:
            # try progressively shorter prefixes / tokens
            toks = phrase.split()
            for n in range(len(toks) - 1, 0, -1):
                hits = page.search_for(" ".join(toks[:n]))
                if hits:
                    break
        for h in hits[:2]:
            found.append(norm_rect([h.x0, h.y0, h.x1, h.y1], pw, ph))
    return found


def ocr_rects(page_no: int, phrases: list[str]):
    items = DPA_OCR[page_no - 1]["items"]
    found = []
    for phrase in phrases:
        p = phrase.lower().replace("$", "").strip()
        for it in items:
            t = it["text"].lower().replace("$", "")
            if p in t:
                found.append(it["pt"])
                break
        else:
            toks = p.split()
            for it in items:
                t = it["text"].lower().replace("$", "")
                if toks and toks[0] in t and toks[-1] in t:
                    found.append(it["pt"])
                    break
    return found


def focus_from_rects(rects):
    if not rects:
        return [60, 300, 552, 360]
    x0 = min(r[0] for r in rects); y0 = min(r[1] for r in rects)
    x1 = max(r[2] for r in rects); y1 = max(r[3] for r in rects)
    padx, pady = 34, 26
    x0 = max(0, x0 - padx); y0 = max(0, y0 - pady)
    x1 = min(612, x1 + padx); y1 = min(792, y1 + pady)
    if x1 - x0 < 180:
        cx = (x0 + x1) / 2; x0 = max(0, cx - 90); x1 = min(612, cx + 90)
    if y1 - y0 < 40:
        cy = (y0 + y1) / 2; y0 = max(0, cy - 20); y1 = min(792, cy + 20)
    return [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)]


def resolve_page(rc: dict):
    out, nw, nh, pw, ph = render(rc["pdf"], rc["page"])
    if "ocr" in rc:
        rects = ocr_rects(rc["page"], rc["ocr"])
    else:
        rects = text_rects(rc["pdf"], rc["page"], rc["search"], pw, ph)
    focus = focus_from_rects(rects)
    color = rc.get("color", "cyan")
    highlights = [{"rect": r, "color": color} for r in rects] or [{"rect": focus, "color": color}]
    return {
        "kind": "pdf",
        "image": f"documents/hsbc-sinaloa/pages/{out.name}",
        "nativeW": nw,
        "nativeH": nh,
        "focusFrom": focus,
        "focusTo": focus,
        "zoomFrom": 1.0,
        "zoomTo": 1.06,
        "highlights": highlights,
        "tag": rc["tag"],
        "caseNumber": rc["case"],
        "hudLabel": rc.get("hud", "CASE NO."),
        "ocr": True,
        "plaque": rc.get("plaque"),
        "callout": rc.get("callout"),
        "pageLabel": rc.get("pageLabel"),
    }


def resolve_psi_881():
    main = resolve_page(PAGE_RECIPES["dpa_881"])
    inset = resolve_page(PAGE_RECIPES["psi_drug_proceeds"])
    main["inset"] = {
        "image": inset["image"],
        "focusFrom": inset["focusFrom"],
        "focusTo": inset["focusTo"],
        "highlights": inset["highlights"],
        "tag": "SENATE PSI / P.9",
        "caseNumber": "U.S. Senate PSI — July 16, 2012",
        "plaque": "Senate PSI p.9: shipments could reach that volume only if they included illegal drug proceeds.",
    }
    main["tag"] = "DPA + SENATE PSI"
    main["caseNumber"] = "Cr. No. 12-763 / Senate PSI"
    main["plaque"] = "The report does not print the $881M figure; the DPA does. Paired here with the Senate drug-proceeds finding."
    main["plaqueColor"] = "red"
    main["plaqueLabel"] = "SOURCE NOTE"
    return main


def resolve_text(rc: dict):
    spec = json.loads((TEXT / f"{rc['src']}.json").read_text())
    return {
        "kind": "text",
        "tag": spec["tag"],
        "caseNumber": spec["case"],
        "hudLabel": "SOURCE",
        "title": spec["title"],
        "meta": spec["meta"],
        "body": spec["body"],
        "highlight": spec["highlight"],
        "highlightColor": rc.get("color", "amber"),
        "sourceUrl": spec.get("source_url", ""),
        "status": spec.get("status", "proven"),
        "plaque": rc.get("plaque"),
    }


# ---------------------------------------------------------------------------
# Graphs
# ---------------------------------------------------------------------------

GRAPH_RECIPES = {
    "map_mexico": dict(kind="route", caption="MEXICO → UNITED STATES", source="case map / schematic",
                       data={"points": [
                           {"label": "MEXICO", "sub": "CASH ORIGIN", "x": 32, "y": 66, "color": "amber"},
                           {"label": "UNITED STATES", "sub": "DOLLAR SYSTEM", "x": 72, "y": 30, "color": "cyan"},
                       ], "path": "amber", "tag": "SINALOA CARTEL"}),
    "flow_cash": dict(kind="flow", caption="CASH → EXCHANGE → HSBC MEXICO → NEW YORK", source="Senate PSI",
                      data={"nodes": [
                          {"id": "cash", "label": "CASH", "sub": "DRUG PROCEEDS", "x": 6, "y": 44},
                          {"id": "puebla", "label": "PUEBLA", "sub": "CASA DE CAMBIO", "x": 32, "y": 44},
                          {"id": "hbmx", "label": "HSBC MEXICO", "sub": "ACCOUNT", "x": 58, "y": 44},
                          {"id": "ny", "label": "NEW YORK", "sub": "CORRESPONDENT", "x": 84, "y": 44},
                      ], "links": [["cash", "puebla"], ["puebla", "hbmx"], ["hbmx", "ny"]], "color": "amber"}),
    "timeline_2006": dict(kind="timeline", caption="2006–2010 / AT LEAST $881M", source="Senate PSI",
                          data={"points": [
                              {"label": "2006", "x": 12}, {"label": "2007", "x": 34},
                              {"label": "2008", "x": 56}, {"label": "2009", "x": 78},
                              {"label": "2010", "x": 94},
                          ], "band": {"from": 12, "to": 94, "label": "AT LEAST $881M", "color": "red"}}),
    "bar_15b": dict(kind="bars", caption="BULK CASH / NOT MONITORED", source="Senate PSI",
                    data={"items": [{"label": "BULK CASH", "value": 15, "display": "$15B", "color": "amber"}],
                          "max": 15}),
    "growth_puebla": dict(kind="growth", caption="PUEBLA / U.S. DOLLAR SALES TO HBUS", source="Senate PSI",
                          data={"points": [
                              {"label": "FEB 2005", "value": 18, "display": "$18M"},
                              {"label": "MAR 2007", "value": 113, "display": "$113M"},
                          ], "max": 113}),
    "block_holding": dict(kind="blocks", caption="LONDON → HOLDING COMPANY → U.S. BANK", source="DPA",
                          data={"nodes": [
                              {"id": "hold", "label": "HSBC HOLDINGS", "sub": "UK", "x": 8, "y": 42},
                              {"id": "na", "label": "HSBC NORTH AMERICA", "sub": "HOLDING", "x": 38, "y": 42},
                              {"id": "usa", "label": "HSBC BANK USA", "sub": "FEDERALLY CHARTERED", "x": 70, "y": 42},
                          ], "links": [["hold", "na"], ["na", "usa"]]}),
    "flow_correspondent": dict(kind="flow", caption="HSBC MEXICO → DOLLAR ACCOUNT → U.S. SYSTEM", source="Senate PSI",
                               data={"nodes": [
                                   {"id": "hbmx", "label": "HSBC MEXICO", "sub": "AFFILIATE", "x": 6, "y": 44},
                                   {"id": "acct", "label": "DOLLAR ACCOUNT", "sub": "AT HSBC BANK USA", "x": 38, "y": 44},
                                   {"id": "us", "label": "U.S. SYSTEM", "sub": "WIRES", "x": 72, "y": 44},
                               ], "links": [["hbmx", "acct"], ["acct", "us"]], "color": "amber"}),
    "streams": dict(kind="bars", caption="TWO STREAMS / ONE CORRESPONDENT ACCOUNT", source="DPA",
                    data={"items": [
                        {"label": "MONEY LAUNDERING", "value": 881, "display": "$881M", "color": "red"},
                        {"label": "SANCTIONS", "value": 375, "display": "$375M", "color": "amber"},
                    ], "max": 881}),
    "route_puebla": dict(kind="route", caption="PUEBLA → MEXICO CITY → NEW YORK", source="Senate PSI / schematic",
                         data={"points": [
                             {"label": "PUEBLA", "sub": "CASA DE CAMBIO", "x": 18, "y": 70, "color": "amber"},
                             {"label": "MEXICO CITY", "sub": "HBMX", "x": 44, "y": 48, "color": "amber"},
                             {"label": "NEW YORK", "sub": "HBUS", "x": 82, "y": 24, "color": "cyan"},
                         ], "path": "amber"}),
    "timeline_gap": dict(kind="timeline", caption="ACQUISITION → ENFORCEMENT / EIGHT YEARS", source="Senate PSI",
                         data={"points": [
                             {"label": "2002", "x": 10, "sub": "ACQUISITION"},
                             {"label": "2010", "x": 90, "sub": "OCC ORDER"},
                         ], "band": {"from": 10, "to": 90, "label": "EIGHT YEARS", "color": "red"}}),
    "counter_83": dict(kind="counter", caption="MATTERS REQUIRING ATTENTION", source="Senate PSI",
                       data={"from": 0, "to": 83, "label": "MRAs", "display": "83"}),
    "scale_60t": dict(kind="scale", caption="THE OCEAN / THE SLICE", source="Senate PSI",
                      data={"big": {"display": "$60 TRILLION", "label": "ANNUAL WIRE ACTIVITY"},
                            "small": {"display": "$881 MILLION", "label": "DRUG PROCEEDS PROVEN"}}),
    "stacked_total": dict(kind="stacked", caption="$1.256B + $500M + $165M", source="DOJ / OCC / FRB",
                          data={"segments": [
                              {"label": "FORFEITURE", "value": 1256, "display": "$1.256B", "color": "red"},
                              {"label": "OCC", "value": 500, "display": "$500M", "color": "amber"},
                              {"label": "FED", "value": 165, "display": "$165M", "color": "cyan"},
                          ], "total": "$1.921B"}),
    "timeline_dpa": dict(kind="timeline", caption="2012 DPA TERM → 2017", source="DPA",
                         data={"points": [
                             {"label": "2012", "x": 12, "sub": "SIGNED"},
                             {"label": "2017", "x": 78, "sub": "TERM ENDS"},
                             {"label": "DISMISS", "x": 94, "sub": "NO PROSECUTION", "red": True},
                         ], "band": {"from": 12, "to": 78, "label": "FIVE YEARS", "color": "cyan"}}),
    "compare_profit": dict(kind="compare", caption="2011 PRE-TAX PROFIT vs. TOTAL PENALTY", source="SEC 6-K / DOJ",
                           data={"left": {"display": "$21.9B", "label": "2011 PRE-TAX PROFIT"},
                                 "right": {"display": "$1.921B", "label": "TOTAL PENALTY"}}),
    "percent": dict(kind="percent", caption="PENALTY AS A SHARE OF 2011 PROFIT", source="derived",
                    data={"value": 8.78, "label": "LESS THAN NINE PERCENT"}),
    "context_settlements": dict(kind="context", caption="2012 / A YEAR OF BANK SETTLEMENTS", source="public record",
                                data={"items": [
                                    {"label": "HSBC", "value": 100, "display": "$1.9B", "highlight": True},
                                    {"label": "OTHER 2012", "value": 55, "display": "AML / BSA", "highlight": False},
                                    {"label": "OTHER 2012", "value": 42, "display": "SANCTIONS", "highlight": False},
                                ]}),
    "flow_pesos": dict(kind="flow", caption="PESOS → DOLLARS → WIRES → U.S.", source="Senate PSI",
                       data={"nodes": [
                           {"id": "pesos", "label": "PESOS", "sub": "MEXICO", "x": 6, "y": 44},
                           {"id": "dollars", "label": "DOLLARS", "sub": "EXCHANGE", "x": 34, "y": 44},
                           {"id": "acct", "label": "CORRESPONDENT", "sub": "HSBC BANK USA", "x": 60, "y": 44},
                           {"id": "us", "label": "U.S.", "sub": "WIRE TRANSFERS", "x": 84, "y": 44},
                       ], "links": [["pesos", "dollars"], ["dollars", "acct"], ["acct", "us"]], "color": "amber"}),
    "checklist": dict(kind="checklist", caption="FOUR REQUIREMENTS / FOUR FAILURES", source="DPA / OCC",
                      data={"items": [
                          {"label": "AML PROGRAM", "ok": False},
                          {"label": "DUE DILIGENCE", "ok": False},
                          {"label": "SANCTIONS", "ok": False},
                          {"label": "MONITORING", "ok": False},
                      ]}),
    "counter_17000": dict(kind="counter", caption="83 → 17,000", source="Senate PSI",
                          data={"from": 83, "to": 17000, "label": "ALERTS", "display": "17,000"}),
    "funnel": dict(kind="funnel", caption="$60T ACTIVITY → $881M PROVEN → $1.9B PAID", source="Senate PSI / DOJ",
                   data={"levels": [
                       {"label": "ACTIVITY", "display": "$60T", "value": 100},
                       {"label": "PROVEN", "display": "$881M", "value": 46},
                       {"label": "PAID", "display": "$1.9B", "value": 62},
                   ]}),
    "sum_1921": dict(kind="sum", caption="TOTAL", source="DOJ / OCC / FRB",
                     data={"equation": "$1.256B + $500M + $165M", "total": "$1.921B"}),
    "clocks": dict(kind="clocks", caption="TWO CLOCKS", source="DPA / OCC",
                   data={"rows": [
                       {"label": "DPA TERM", "start": 12, "end": 78, "color": "cyan"},
                       {"label": "OCC ORDER", "start": 42, "end": 94, "color": "amber"},
                   ]}),
    "tiles_docs": dict(kind="tiles", caption="THREE DOCUMENTS / ONE BANK", source="DPA / OCC",
                       data={"tiles": [
                           {"value": "DPA", "label": "FIVE YEARS"},
                           {"value": "OCC", "label": "CEASE & DESIST"},
                           {"value": "GLBA", "label": "AGREEMENT"},
                       ]}),
    "sum_19": dict(kind="sum", caption="FINAL AMOUNT", source="FRB",
                   data={"equation": "FORFEITURE + CIVIL PENALTIES", "total": "$1.9B"}),
    "tiles_four": dict(kind="tiles", caption="FOUR FACTS / ONE SYSTEM", source="DPA / OCC / Senate PSI",
                       data={"tiles": [
                           {"value": "$1.9B", "label": "TOTAL"},
                           {"value": "2", "label": "ENTITIES"},
                           {"value": "ADMITTED", "label": "RESPONSIBILITY"},
                           {"value": "DISMISSED", "label": "CRIMINAL CASE"},
                       ]}),
}

ARTIFACT_RECIPES = {
    "0:17": dict(image="documents/hsbc-sinaloa/artifacts/hsbc_branch.jpg",
                 label="HSBC BRANCH / MEXICO", source="Wikimedia Commons — CC BY 2.0",
                 overlay=None),
    "0:30": dict(image="documents/hsbc-sinaloa/artifacts/teller_window.jpg",
                 label="BULK CASH / TELLER WINDOW", source="Wikimedia Commons — CC0",
                 overlay="CASH IN BOXES BUILT TO FIT THE TELLER WINDOW.",
                 overlaySource="DPA STATEMENT OF FACTS — SOURCE PENDING"),
    "1:42": dict(image="documents/hsbc-sinaloa/artifacts/cash_truck.jpg",
                 label="PHYSICAL DOLLARS / CASH IN TRANSIT", source="Wikimedia Commons — CC BY-SA 4.0",
                 overlay="THE CASH ENTERED THROUGH BULK DEPOSITS.",
                 overlaySource="SENATE PSI"),
    "2:17": dict(image="documents/hsbc-sinaloa/artifacts/occ_building.jpg",
                 label="OFFICE OF THE COMPTROLLER OF THE CURRENCY", source="Wikimedia Commons — CC BY-SA 3.0",
                 overlay="THE REGULATOR SAW THE BACKLOG.",
                 overlaySource="SENATE PSI"),
    "2:53": dict(image="documents/hsbc-sinaloa/artifacts/courtroom.jpg",
                 label="COURTROOM / SIGNING", source="Wikimedia Commons — CC0",
                 overlay="THE SIGNATURE WAS THE END OF THE CRIMINAL CASE.",
                 overlaySource="DPA — Cr. No. 12-763"),
    "3:49": dict(image="documents/hsbc-sinaloa/artifacts/server_room.jpg",
                 label="MONITORING / SERVER ROOM", source="Wikimedia Commons — CC BY-SA 2.0",
                 overlay="MONITORING EXISTED. MONITORING DID NOT.",
                 overlaySource="SENATE PSI"),
}

CARDS = {
    "0:53": dict(kind="number", value="$881,000,000", sub="AT LEAST", source="SENATE PSI",
                 text="At least eight hundred eighty one million dollars.", verdict=True),
    "4:26": dict(kind="status", lines=["DEFERRED", "PROSECUTION"], sub="FIVE YEARS", source="DPA — Cr. No. 12-763",
                 text="Deferred prosecution. Five years.", verdict=True),
    "5:21": dict(kind="number", value="$881,000,000", sub="AT LEAST", source="SENATE PSI",
                 text="At least eight hundred eighty one million dollars.", verdict=True),
    "5:48": dict(kind="docline", text="NO RECOGNIZABLE COMPLIANCE FUNCTION", source="SENATE PSI — INTERNAL EMAIL",
                 value="NO RECOGNIZABLE COMPLIANCE FUNCTION", verdict=True),
    "7:20": dict(kind="verdict", lines=["A RECORD FINE.", "TWO ENTITIES.", "NO INDIVIDUALS."],
                 source="OCC NR 2012-173 / DPA", text="A record fine. Two entities. No individuals.", verdict=True),
    "8:30": dict(kind="status", lines=["DISMISSED."], sub="DPA §3", source="DPA — Cr. No. 12-763",
                 text="Dismissed.", verdict=True),
}

# ---------------------------------------------------------------------------
# Frame routing
# ---------------------------------------------------------------------------


def doc_key(ev: str, t: str):
    e = ev.lower()
    if "стр. 1 senate psi" in e:
        return "psi_881_pair"
    if "deferred prosecution agreement" in e:
        return "dpa_title"
    if "admit, accept" in e:
        return "dpa_admission"
    if "casa de cambio puebla" in e:
        return "psi_puebla"
    if "puebla" in e and "hub" in e:
        return "psi_puebla"
    if "17,000" in e:
        return "psi_17000"
    if "$60 trillion" in e or "60t/year" in e:
        return "psi_60t"
    if "doj press release" in e or "doj crm-1478" in e:
        if "665" in e:
            return "doj_665"
        if "881" in e:
            return "doj_881"
        return "doj_1256"
    if "frb press release (sept 1 2022)" in e:
        return "frb2022"
    if "federal reserve" in e or "frb 20121211b" in e:
        if "165" in e:
            return "frb_165"
        if "largest" in e:
            return "frb12_largest"
        return "frb12_19"
    if "occ nr 2012-173" in e:
        if "largest" in e:
            return "occ12_release_largest"
        return "occ12_release_500"
    if "occ nr 2010-121" in e:
        if "does not preclude" in e:
            return "occ10_release"
        if "critical deficiencies" in e:
            return "occ10_critical"
        if "specific fixes" in e or "bulk cash" in e:
            return "occ10_bulk"
        if "separate order" in e or "still in force" in e:
            return "occ10_order"
        return "occ10_critical"
    if "occ" in e:
        if "largest" in e:
            return "occ12_release_largest"
        if "gramm" in e:
            return "occ12_release_largest"
        if "enterprise-wide" in e or "separate cease" in e:
            return "occ12_enterprise"
        if "critical deficiencies" in e:
            return "occ12_critical"
        if "bulk cash" in e or "due diligence" in e:
            return "occ12_bulk"
        if "does not preclude" in e:
            return "occ10_release"
        if "500" in e:
            return "occ12_500"
        return "occ12_500"
    if "sec form 6-k" in e or "form 6-k" in e:
        return "sec_219"
    if "pervasively polluted" in e:
        return "psi_polluted"
    if "under siege" in e:
        return "psi_under_siege"
    if "83 mras" in e or "83 matter" in e or "s.hrg" in e:
        return "psi_83"
    if "occ tolerated" in e:
        return "psi_tolerated"
    if "no recognizable" in e or "internal email" in e:
        return "psi_email"
    if "bulk cash purchases" in e:
        return "occ10_bulk"
    if "boxes designed" in e or "teller window" in e:
        return "MISSING_TELLER"
    if "no due diligence" in e or "policy not to conduct" in e:
        return "psi_policy"
    if "wachovia" in e:
        return "psi_wachovia"
    if "high-risk" in e or "high risk" in e or "hsbc mexico" in e:
        return "psi_high_risk"
    if "failure to conduct due diligence" in e:
        return "dpa_correspondent"
    if "admission of responsibility" in e:
        return "dpa_admission"
    if "four-count" in e or "count (a)" in e or "count (b)" in e or "count (c)" in e:
        return "dpa_information"
    if "5318(i)" in e or "correspondent account due diligence" in e:
        return "dpa_correspondent"
    if "five-year" in e or "five (5) years" in e or "five years" in e:
        return "dpa_term"
    if "breach" in e or "extension" in e:
        return "dpa_extension"
    if "dismissal" in e or "dismiss" in e:
        return "dpa_dismissal"
    if "forfeiture" in e and "1.256" in e:
        return "dpa_forfeit"
    if "375" in e:
        return "dpa_375"
    if "statement of facts" in e:
        return "dpa_statement"
    if "true and accurate" in e:
        return "dpa_true"
    if "cooperation" in e:
        return "dpa_cooperation"
    if "cease and desist order (oct" in e or "abiding by" in e or "occ order" in e:
        return "dpa_occ_order"
    if "signature page" in e:
        return "dpa_signature"
    if "full case citation" in e or "case number one two" in e:
        return "dpa_citation"
    if "federally chartered" in e or "england and wales" in e:
        return "dpa_defendants"
    if "two entities" in e or "defendants" in e:
        return "dpa_defendants"
    if "senate psi report cover" in e:
        return "psi_cover"
    if "occ 2010 order" in e:
        return "occ10_critical"
    return None


def graph_key(ev: str):
    e = ev.lower()
    if "карта мексика" in e:
        return "map_mexico"
    if "sankey: наличные" in e:
        return "flow_cash"
    if "таймлайн 2006–2010" in e or "таймлайн: 2006–2010" in e:
        return "timeline_2006"
    if "$15b bulk cash" in e:
        return "bar_15b"
    if "рост puebla" in e or "puebla growth" in e:
        return "growth_puebla"
    if "block diagram" in e:
        return "block_holding"
    if "correspondent banking" in e:
        return "flow_correspondent"
    if "две полосы" in e:
        return "streams"
    if "карта: puebla" in e or "карта puebla" in e:
        return "route_puebla"
    if "таймлайн: 2002" in e:
        return "timeline_gap"
    if "83 mras" in e:
        return "counter_83"
    if "$60t как стена" in e:
        return "scale_60t"
    if "stacked bar" in e:
        return "stacked_total"
    if "двойной таймлайн" in e:
        return "timeline_dpa"
    if "сравнение: profit" in e:
        return "compare_profit"
    if "проценты" in e or "8.78" in e:
        return "percent"
    if "другие урегулирования" in e:
        return "context_settlements"
    if "sankey: песо" in e:
        return "flow_pesos"
    if "чек-лист" in e:
        return "checklist"
    if "счётчик 83" in e:
        return "counter_17000"
    if "воронка" in e:
        return "funnel"
    if "сумма: $1.921" in e:
        return "sum_1921"
    if "двойная линия" in e:
        return "clocks"
    if "три документа" in e:
        return "tiles_docs"
    if "финальная сумма" in e:
        return "sum_19"
    if "четыре плитки" in e or "four tiles" in e:
        return "tiles_four"
    return None


def extract_type_text(ev: str):
    m = re.search(r"`([^`]+)`", ev)
    if m:
        return m.group(1).strip()
    return None


def extract_hud(ev: str):
    m = re.search(r"HUD:\s*`?([^`;]+)`?", ev)
    if m:
        return m.group(1).strip()
    return None


def main():
    frames = TIMELINE["frames"]
    out_frames = []
    mapping = []
    tts_scenes = []
    unmapped = []

    for fr in frames:
        f = dict(fr)
        ev = fr["event"]
        typ = fr["type"].split()[0]
        t = fr["time"]
        f_type = None
        status = "exact"
        note = ""

        if typ.startswith("вердикт"):
            card = CARDS.get(t)
            if not card:
                raise SystemExit(f"no card recipe for {t}")
            f_type = "card"
            f["card"] = {
                "kind": card["kind"],
                "value": card.get("value"),
                "sub": card.get("sub"),
                "lines": card.get("lines"),
                "text": card.get("text"),
                "source": card["source"],
                "verdict": True,
            }
            f["voice"] = dict(f["voice"] or {})
            f["voice"]["speaker"] = "system"
            f["voice"]["silence_before"] = 0.5
            f["voice"]["silence_after"] = 0.5
            delivered = "card"
        elif typ == "type":
            txt = extract_type_text(ev) or ""
            hud = extract_hud(ev)
            big = txt.startswith("$") or txt.replace(".", "").replace(" ", "").isupper() and len(txt) <= 14
            f_type = "type"
            f["typeSpec"] = {
                "lines": [txt] if txt else [""],
                "invert": "инверсия" in ev,
                "hud": hud,
                "big": txt.startswith("$"),
                "final": "LEDGER ANATOMY" in txt.upper(),
                "accent": "amber" if txt.startswith("$") else ("cyan" if "?" in txt else "paper"),
            }
            delivered = "type"
        elif typ == "live":
            f_type = "live"
            if t == "0:33":
                key = "psi_email"
            elif t == "1:53":
                key = "psi_no_due"
            else:
                key = "psi_email"
            f["doc"] = resolve_page(PAGE_RECIPES[key])
            f["doc"]["live"] = True
            f["doc"]["tag"] = "SENATE PSI / INTERNAL EMAIL"
            delivered = "live"
        elif typ == "артефакт":
            art = ARTIFACT_RECIPES.get(t)
            if not art:
                raise SystemExit(f"no artifact for {t}")
            f_type = "artifact"
            f["artifact"] = {
                "image": art["image"], "label": art["label"], "source": art["source"],
                "overlay": art.get("overlay"), "overlaySource": art.get("overlaySource"),
                "zoomFrom": 1.0, "zoomTo": 1.06,
            }
            delivered = "artifact"
            if t == "0:30":
                status = "missing"
                note = "DPA Statement of Facts teller-window quote not in library; escalation to writer."
        elif typ == "график":
            key = graph_key(ev)
            if not key:
                raise SystemExit(f"no graph recipe for {t}: {ev}")
            f_type = "graph"
            f["graph"] = dict(GRAPH_RECIPES[key])
            delivered = "graph"
        else:  # документ
            key = doc_key(ev, t)
            if key == "MISSING_TELLER":
                # Keep the factual bulk-cash document but flag the exact quote as missing.
                f["doc"] = resolve_page(PAGE_RECIPES["psi_15b"])
                f["doc"]["tag"] = "SENATE PSI / BULK CASH"
                f["doc"]["plaque"] = "SOURCE PENDING: DPA Statement of Facts (teller-window line not in library)"
                f["doc"]["plaqueColor"] = "red"
                f["doc"]["plaqueLabel"] = "ESCALATION"
                f_type = "doc"
                status = "missing"
                note = "DPA Statement of Facts teller-window quote not in library; escalation to writer."
            elif key == "psi_881_pair":
                f["doc"] = resolve_psi_881()
                f_type = "doc"
            elif key:
                if key in TEXT_RECIPES:
                    f["doc"] = resolve_text(TEXT_RECIPES[key])
                else:
                    f["doc"] = resolve_page(PAGE_RECIPES[key])
                f_type = "doc"
            else:
                f["doc"] = resolve_page(PAGE_RECIPES["psi_cover"])
                f["doc"]["plaque"] = "UNMAPPED SOURCE — ESCALATION"
                f["doc"]["plaqueColor"] = "red"
                f["doc"]["plaqueLabel"] = "ESCALATION"
                f_type = "doc"
                status = "substitute"
                note = f"unmapped document frame: {ev}"
                unmapped.append((t, ev))
            delivered = "doc"

        f["type"] = f_type
        f["deliveredType"] = delivered
        f["deliveryStatus"] = status
        f["deliveryNote"] = note
        out_frames.append(f)

        mapping.append({
            "id": fr["id"], "time": t, "requested": fr["type"], "delivered": delivered,
            "status": status, "note": note, "event": ev,
            "source": (f.get("doc") or {}).get("tag") or (f.get("graph") or {}).get("source") or
                      (f.get("artifact") or {}).get("source") or (f.get("typeSpec") or {}).get("hud") or
                      (f.get("card") or {}).get("source") or "",
        })

        v = fr.get("voice")
        if v and v.get("text"):
            tts_scenes.append({
                "id": fr["id"],
                "voice_file": f"hsbc_voice_txt/{fr['id']}.txt",
                "file": f"voice/{fr['id']}.wav",
                "voice": v.get("voice", "am_fenrir"),
                "speed": v.get("speed", 1.07),
                "silence_before": v.get("silence_before", 0),
                "silence_after": v.get("silence_after", 0),
            })

    duration = 520
    out = {
        "title": TIMELINE["title"],
        "fps": 30,
        "width": 1920,
        "height": 1080,
        "duration": duration,
        "frames": out_frames,
    }
    (ROOT / "src" / "forensic" / "episode" / "hsbc.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False) + "\n"
    )

    # TTS manifest + text files
    tts_dir = ROOT / "public" / "episode" / "hsbc_voice_txt"
    tts_dir.mkdir(parents=True, exist_ok=True)
    (ROOT / "public" / "episode" / "voice").mkdir(parents=True, exist_ok=True)
    for fr in out_frames:
        v = fr.get("voice") or {}
        if v.get("text"):
            (tts_dir / f"{fr['id']}.txt").write_text(v["text"].strip() + "\n")
    (ROOT / "public" / "episode" / "hsbc_tts_manifest.json").write_text(
        json.dumps({"voice": "am_fenrir", "speed": 1.07, "scenes": tts_scenes}, indent=2, ensure_ascii=False) + "\n"
    )

    # Frame delivery report data
    report_dir = ROOT / "reports" / "hsbc-sinaloa"
    report_dir.mkdir(parents=True, exist_ok=True)
    (report_dir / "frame_map.json").write_text(json.dumps(mapping, indent=2, ensure_ascii=False) + "\n")

    # Document manifest
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    manifest = {
        "case_slug": "hsbc-sinaloa",
        "episode": TIMELINE["title"],
        "generated_at": now,
        "documents": [
            {"id": "dpa", "title": "Deferred Prosecution Agreement, United States v. HSBC Bank USA, N.A. and HSBC Holdings plc",
             "source_url": "https://www.justice.gov/sites/default/files/opa/legacy/2012/12/11/dpa-executed.pdf",
             "source_type": "PACER / DOJ", "case_number": "Cr. No. 12-763 (E.D.N.Y.)", "filed_date": "2012-12-11",
             "downloaded_at": now, "pages": 34, "document_status": "proven",
             "notes": "Scanned RECAP copy; OCR used for highlight boxes."},
            {"id": "psi_report", "title": "U.S. Vulnerabilities to Money Laundering, Drugs, and Terrorist Financing: HSBC Case History",
             "source_url": "https://www.hsgac.senate.gov/imo/media/doc/PSI%20REPORT-HSBC%20CASE%20HISTORY%20(9.6)2.pdf",
             "archive_url": "https://web.archive.org/web/20221126134915/https://www.hsgac.senate.gov/imo/media/doc/PSI%20REPORT-HSBC%20CASE%20HISTORY%20(9.6)2.pdf",
             "source_type": "U.S. Senate PSI", "case_number": "PSI Report — July 16, 2012", "filed_date": "2012-07-16",
             "downloaded_at": now, "pages": 339, "document_status": "proven"},
            {"id": "psi_exhibits", "title": "Exhibits 1-99, July 17 2012 HSBC Hearing",
             "source_url": "https://www.hsgac.senate.gov/imo/media/doc/EXHIBITS%201-99%20for%20July%2017%202012%20HSBC%20HearingUR7.pdf",
             "archive_url": "https://web.archive.org/web/20180923230657/https://www.hsgac.senate.gov/imo/media/doc/EXHIBITS%201-99%20for%20July%2017%202012%20HSBC%20HearingUR7.pdf",
             "source_type": "U.S. Senate PSI", "case_number": "S. Hrg. 112-597", "filed_date": "2012-07-17",
             "downloaded_at": now, "pages": 530, "document_status": "proven"},
            {"id": "psi_press", "title": "HSBC Exposed U.S. Financial System to Money Laundering, Drug, Terrorist Financing Risks",
             "source_url": "https://www.hsgac.senate.gov/subcommittees/investigations/rep/hsbc-exposed-u-s-financial-system-to-money-laundering-drug-terrorist-financing-risks/",
             "source_type": "U.S. Senate PSI press release", "case_number": "PSI — July 16, 2012", "filed_date": "2012-07-16",
             "downloaded_at": now, "pages": 1, "document_status": "official_statement",
             "notes": "Contains Senator Levin quote: 'pervasively polluted'."},
            {"id": "doj_crm1478", "title": "HSBC Holdings plc and HSBC Bank USA N.A. Admit to AML and Sanctions Violations",
             "source_url": "https://www.justice.gov/opa/pr/hsbc-holdings-plc-and-hsbc-bank-usa-na-admit-anti-money-laundering-and-sanctions-violations",
             "archive_url": "https://web.archive.org/web/20141023045427/http://www.justice.gov/opa/pr/hsbc-holdings-plc-and-hsbc-bank-usa-na-admit-anti-money-laundering-and-sanctions-violations",
             "source_type": "DOJ press release", "case_number": "CRM-1478", "filed_date": "2012-12-11",
             "downloaded_at": now, "pages": 1, "document_status": "official_statement"},
            {"id": "occ_2012_173a", "title": "OCC Consent Order — HSBC Bank USA, N.A. (AA-EC-2012-140)",
             "source_url": "https://www.occ.treas.gov/news-issuances/news-releases/2012/nr-occ-2012-173a.pdf",
             "source_type": "OCC order", "case_number": "NR 2012-173 / AA-EC-2012-140", "filed_date": "2012-12-11",
             "downloaded_at": now, "pages": 16, "document_status": "proven"},
            {"id": "occ_2012_173b", "title": "OCC Consent Order for Assessment of Civil Money Penalty — HSBC Bank USA, N.A. (AA-EC-12-112)",
             "source_url": "https://www.occ.treas.gov/news-issuances/news-releases/2012/nr-occ-2012-173b.pdf",
             "source_type": "OCC order", "case_number": "NR 2012-173 / AA-EC-12-112", "filed_date": "2012-12-11",
             "downloaded_at": now, "pages": 13, "document_status": "proven"},
            {"id": "occ_2012_173c", "title": "OCC related order (NR 2012-173c)",
             "source_url": "https://www.occ.treas.gov/news-issuances/news-releases/2012/nr-occ-2012-173c.pdf",
             "source_type": "OCC order", "case_number": "NR 2012-173", "filed_date": "2012-12-11",
             "downloaded_at": now, "pages": 7, "document_status": "proven"},
            {"id": "occ_2010_121a", "title": "OCC Cease and Desist Order — HSBC Bank USA, N.A. (October 6, 2010)",
             "source_url": "https://www.occ.treas.gov/news-issuances/news-releases/2010/nr-occ-2010-121a.pdf",
             "source_type": "OCC order", "case_number": "NR 2010-121", "filed_date": "2010-10-06",
             "downloaded_at": now, "pages": 29, "document_status": "proven"},
            {"id": "frb_2012", "title": "Federal Reserve Consent Cease and Desist Order and Civil Money Penalty",
             "source_url": "https://www.federalreserve.gov/newsevents/pressreleases/files/enf20121211a1.pdf",
             "source_type": "FRB order", "case_number": "FRB 20121211b", "filed_date": "2012-12-11",
             "downloaded_at": now, "pages": 8, "document_status": "proven"},
            {"id": "frb_2022", "title": "Federal Reserve Board announces termination of enforcement action with HSBC Holdings plc",
             "source_url": "https://www.federalreserve.gov/newsevents/pressreleases/enforcement20220901a.htm",
             "source_type": "FRB press release", "case_number": "FRB 2022-09-01", "filed_date": "2022-09-01",
             "downloaded_at": now, "pages": 1, "document_status": "official_statement"},
            {"id": "sec_6k_2011_results", "title": "HSBC Holdings plc — Form 6-K — 2011 Results",
             "source_url": "https://www.sec.gov/Archives/edgar/data/1089113/000119163812000216/hsba201202276k7.htm",
             "source_type": "SEC EDGAR", "case_number": "Form 6-K (CIK 0001089113)", "filed_date": "2012-02-27",
             "downloaded_at": now, "pages": 1, "document_status": "proven"},
        ],
        "artifacts": json.loads((ARTIFACTS / "metadata.json").read_text()),
        "escalations": [
            {"frame": "0:30", "issue": "DPA Statement of Facts teller-window quote not in library",
             "requested": "archival photo + DPA Statement of Facts quote", "delivered": "artifact + landmark quote pending",
             "status": "missing"},
            {"frame": "1:46", "issue": "DPA Statement of Facts teller-window quote not in library",
             "requested": "DPA / Senate PSI document line", "delivered": "Senate PSI bulk-cash page, exact teller line missing",
             "status": "missing"},
        ],
    }
    (ROOT / "public" / "documents" / "hsbc-sinaloa" / "manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"
    )

    counts = {}
    for m in mapping:
        counts[m["status"]] = counts.get(m["status"], 0) + 1
    print(json.dumps({"frames": len(out_frames), "status": counts, "tts": len(tts_scenes)}, indent=2))
    if unmapped:
        print("UNMAPPED:")
        for t, ev in unmapped:
            print(" ", t, ev)


if __name__ == "__main__":
    main()
