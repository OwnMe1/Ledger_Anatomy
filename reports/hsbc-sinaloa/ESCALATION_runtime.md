# RESOLVED — HSBC / Sinaloa pilot runtime (pilot v3.0)

**Status: RESOLVED. Host re-synthesized at am_fenrir 1.31; total 576.98 s (9:37); no post-Kokoro atempo.**

The earlier escalation (brief 518 s table vs 561 s trimmed narration at 1.07) is
closed by the writer's decision to keep the full script, raise the host voice to
1.31 and accept a ~9:25 runtime. This file records the measurements and the
final decision; it supersedes the 8:40 / atempo 1.0802 delivery.

## Measured facts (pilot v3.0)

Source: `src/forensic/episode/hsbc.json` (219 frames, text/types/events unchanged)
+ `public/episode/voice/f*.wav` (Kokoro: `am_fenrir` 1.31, `af_bella` 1.00 for the
6 verdict cards).

| Metric | Value |
|---|---|
| Voiced lines | 218 |
| Raw TTS at host 1.31 / system 1.00 | 569.28 s (`out/hsbc/durations_131.json`) |
| Verdict-card silence (0.5 s × 2 × 6 cards) | +6.00 s |
| Final logo tail | +1.70 s |
| **Episode total** | **576.98 s (9:37)** |
| Target / floor | ~565 s (9:25) expected; floor 8:20 — **met** |
| Post-Kokoro tempo | none (`atempo = 1.0`) |

Act boundaries after retiming: Act 2 **108.75 s (1:49)**, Act 3 **380.08 s (6:20)**,
Act 3–4 **512.33 s (8:32)**.

## Decision taken

Keep **every frame, every type, every event and every voice line**. Synthesize
the host at 1.31, retime each frame to its own clip, and let the verdict cards
carry a real 0.5 s pause before and after the system line. The picture cut grid
now equals the audio (each voice starts exactly on its frame). No text was
edited.

### Consequences

- Total runtime 9:37, inside the concept's 12-minute ceiling and above 8:20.
- Long document frames run 4–9 s. They are not static: every frame ≥2.5 s gets
  an inside-frame push (1.00→1.04) plus the existing camera / OCR beam / marker /
  pulse motion. Density check: 34.84 events/min, **0** 30 s windows below 12.
- Audio master: **−15.6 LUFS**, true peak **−1.4 dBFS**, 576.98 s.

## Verification

- `scripts/synth_hsbc_131.py` — 218 clips at 1.31 / 1.00.
- `scripts/retime_hsbc_131.py` — frame `from/to/dur/time` rewritten; `atempo=1.0`.
- `scripts/check_density_hsbc.py` — 0 windows below target.
- `scripts/build_hsbc_audio.py` — picture cuts == audio, master −15.6 LUFS / −1.4 dBTP.
- `npx tsc --noEmit` PASS; `EpisodeHSBC` duration 17,310 frames = 577.0 s.
- Local smoke render 30 s OK; full render stays CI-only (AGENTS §9).

## Still open (unchanged from the earlier delivery)

- f013 (0:42) / f043 (2:43) — the DPA Statement of Facts teller-window quote is
  not in the library; marked `missing`, writer must supply it.
