# Visual QC — HSBC / Sinaloa pilot v3.0

Method: Remotion stills (`out/stills_v131/`) + focused crops, read back with the
vision model. Clock is the retimed one (am_fenrir 1.31); stills are placed by
composition frame (t × 30).

## Inspected

| Frame (t / composition frame) | State | Result |
|---|---|---|
| 0:00 / 15 | type `$881,000,000` | Legible amber figure, safe margins; micro push does not clip it. |
| 0:04 / 120 | DPA p.12 + PSI p.9 inset | `$881,000,000` and `illegal drug proceeds` both readable; `SOURCE NOTE` / case no. visible. |
| 0:10 / 300 | route graph | MEXICO / UNITED STATES, amber river, SINALOA CARTEL, source line. |
| 0:40 / 1200 | Senate PSI p.8 | `$60 trillion` highlighted and readable; `SOURCE U.S. Senate PSI – July 16, 2012`. |
| 1:25 / 2556 | number card | `$881,000,000 / AT LEAST`; `SOURCE SENATE PSI` HUD. |
| 6:00 / 10806 | status card | `DEFERRED PROSECUTION / FIVE YEARS`; `SOURCE DPA — Cr. No. 12-763`. |
| 8:26 / 15198 | verdict card (mid-type) | Typing animation advancing (expected at frame start). |
| 8:29 / 15270 | verdict card (full) | `A RECORD FINE. / TWO ENTITIES. / NO INDIVIDUALS.` lime, `SOURCE OCC NR 2012-173 / DPA`. |
| 4:45 / 8553 | graph `PLATE` | Puebla→Mexico City→New York in a 60% HUD window over a licensed HSBC-branch archive plate; license HUDs visible. |
| 9:36 / 17295 | final type | `LEDGER ANATOMY.`, amber rule, safe. |

## Fixes / changes in this build

- Host re-synthesized at 1.31; frame table retimed to the real audio, so every
  voice starts exactly on its cut.
- Verdict cards now sit on real 0.5 s pauses before/after the af_bella line.
- Added `MicroPush` (1.00→1.04 camera push) inside every frame ≥2.5 s to hold the
  24/min perceived-density floor without adding frames (density report: 34.84/min,
  0 windows below 12).
- Added a licensed archival background plate + 60% HUD window for the 3:18-brief
  map (`f084`, actual 4:45) as the concept §7 footage-accent slot; no news video
  is licensed, so an attributed still is used.
- Earlier fixes retained: live HUD/tag separation, OCC text body cleanup, FRB
  `Terminated August 26, 2022`, `SOURCE NOTE` plaque on the 0:02 pair.

## Motion / duration

- Documents run 4–9 s after retiming; they are not static (MicroPush + camera +
  OCR beam + marker pulse + highlight pulse).
- Verdict cards are typed/stamped; system line is 0.5 s inside the SILENT window.

## Known issues

- f013 (0:42) / f043 (2:43): the teller-window quote is not in the library. The
  still/panel is on screen, but the quote is marked `SOURCE PENDING` / `ESCALATION`.
- MicroPush at 1.04 slightly crops document edges on already-tight crops; the
  highlighted line stays fully readable (verified on 0:04 and 0:40).
- Local render is stills + 30 s smoke only; full render is CI (AGENTS §9).
