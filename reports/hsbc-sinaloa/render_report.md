# HSBC and the Sinaloa Cartel — pilot v3.0 build report

## Composition

| Field | Value |
|---|---|
| Composition | `EpisodeHSBC` |
| Resolution / fps | 1920×1080 / 30 |
| Duration | **576.98 s (9:37)** — 17,310 frames = 577.0 s |
| Frames | 219 (all brief frames kept, none added/removed) |
| Picture | 114 document, 57 type, 33 graph, 6 artifact, 6 verdict card, 3 live |
| Host voice | `am_fenrir` @ 1.31 |
| System voice | `af_bella` @ 1.00 (6 verdict cards) |
| Audio master | `public/audio/hsbc_episode_final.wav` |

## Deliverables

- `src/forensic/episode/hsbc.json` — retimed frame table (`from/to/dur/time`).
- `src/forensic/episode/HsbcEpisode.tsx` + `TypeFrame`, `ArtifactFrame`, `TextDocFrame`, `HsbcGraph`, `MicroPush`.
- `public/documents/hsbc-sinaloa/manifest.json` — sources, archive URLs, statuses, licenses.
- `public/documents/hsbc-sinaloa/pages/*.png` — 21 rendered PDF pages used in frames.
- `public/documents/hsbc-sinaloa/artifacts/*.jpg` — 6 licensed Wikimedia stills.
- `public/documents/hsbc-sinaloa/text/*.json` — exact-text official statements (DOJ, OCC, FRB, SEC, PSI press).
- `public/episode/voice/*.wav` — 218 Kokoro clips (`am_fenrir` 1.31 / `af_bella` 1.00).
- `reports/hsbc-sinaloa/frame_delivery_status.md|json`, `legal_check.txt`, `audio_report.json`, `retime_report_v131.json`, `density_report.md|json`, `qc.md`, `checklist.md`.

## Frame delivery

- exact: **217 / 219 (99.09%)**
- substitute: **0**
- missing: **2 / 219 (0.91%)** — f013 (0:42) and f043 (2:43), teller-window quote
- Thresholds: >20% substitute block, >5% missing block. **PASS.**

The two missing frames are the only place the primary line is absent from the library. Both are escalated rather than guessed.

## Duration / retiming

The full script is kept. The host was synthesized with Kokoro at **am_fenrir 1.31**;
the six verdict lines stay at **af_bella 1.00**. Raw narration is **569.28 s**;
verdict-card pauses add **6.00 s** and the logo tail **1.70 s**, for **576.98 s
(9:37)**. That is inside the ~9:25 expectation (within 2%) and above the 8:20
floor.

Every frame was retimed to its own clip (`atempo = 1.0`, no post-tempo), so each
line starts exactly on its frame and the picture cut grid equals the audio.

- Act boundaries: Act 2 **108.75 s (1:49)**, Act 3 **380.08 s (6:20)**, Act 3–4 **512.33 s (8:32)**.
- Verdict cards: `SILENT`, 0.5 s of real pause before and after the af_bella line.
- Long document frames run 4–9 s and carry inside-frame micro-dynamics.

## Density (pilot v3.0 §5)

No frames were added. Cut density alone is **22.77/min** (below the 24/min
target after retiming), so every frame ≥2.5 s carries inside-frame
micro-dynamics: `MicroPush` 1.00→1.04 camera push plus the existing camera /
OCR beam / marker / pulse / typed-reveal motion, counted at a conservative
2.5 s cadence.

- Event density: **34.84 / min**
- 30 s windows below 12 events: **0**
- Worst window: t=38 s → 13 events (6 cuts + 7 micro)
- Frames with MicroPush: **96**

Report: `reports/hsbc-sinaloa/density_report.md|json`.

## Audio

- Voice: frame-by-frame placement (`build_episode_audio.py`); each clip fills its own frame. `atempo=1.0`.
- Verdict cards: `SILENT` marker; voice at `from+0.5`, ends at `to−0.5`.
- Music: 7 approved tracks via role routing; BED/DUCK/SILENT per the brief; SILENT only on the 6 verdict cards.
- SFX: only `sub_thud, hdd_click, relay_click, electrical_hum, marker_noise, paper_noise, pressure_rise`; synthesized by `synth_bed.py`.
- Master: **−15.6 LUFS**, true peak **−1.4 dBFS** (target −15.5 / −1.4).
- Report: `reports/hsbc-sinaloa/audio_report.json`.

## Legal gate

`scripts/legal_check.py` scanned 305 sentences and flagged 4. All four are false positives:
1. “The signature was the end of the criminal case.” — descriptor of the case, not an accusation.
2. “The charge was not theft.” — negation.
3. “Not theft.” — negation.
4. “Not theft.” — negation.

Every sharp claim is attributed (according to / the report / the OCC / the Federal Reserve / the Justice Department). HUD source + case number is on every document frame; the verdict cards carry a source HUD.

## Escalations

1. **f013 (0:42) / f043 (2:43) teller-window line** — DPA Statement of Facts not in the library; marked missing, writer must supply it.
2. **Runtime** — resolved: 1.31 host, 576.98 s, no atempo. See `ESCALATION_runtime.md`.
3. **pervasively polluted (1:28, 4:37, 7:25)** — official Senate PSI press release, not the report body; delivered as `official_statement` document panels.
4. **$881M (0:02)** — the Senate report does not print the figure; pairing DPA p.12 with PSI p.9.
5. **Defense position** — the brief replaces it with the OCC 2010 order. The OCC order is on screen; no unsourced defense quote is invented.

## Render

Local full render is intentionally not run (AGENTS §9). Local validation: 8 stills
(`out/stills_v131/`) + a 30 s smoke render (`out/hsbc_smoke_v131.mp4`, 1920×1080,
30 fps, h264+aac, −1.4 dBTP). The CI workflow `.github/workflows/render.yml` renders:

```
npx remotion render EpisodeHSBC out/hsbc_sinaloa.mp4 --gl=swangle --concurrency=4 --codec=h264 --crf=18
```

It rebuilds the master with `python scripts/build_hsbc_audio.py` (1.31 clips,
`atempo=1.0`, 0.5 s verdict pauses).
