# Visual QC — Synapse / Ledger Collapse

Method: Remotion stills at key frames, then ffmpeg crops + visual read.
Full local render was not run. A 30 s local smoke render was run:
`out/episode_smoke_30s.mp4` — 960×540, h264 + AAC 48 kHz stereo, 30.016 s, audio present.

## Key frames checked

| Time | Frame | Check | Result |
|---|---|---|---|
| 0:01 | hook Doc 77 | Case No. `1:24-bk-10646-MB`, debtor, title, sale date readable; no forced crop | PASS |
| 0:32 | Doc 268 + Doc 27 inset | Reconciliation line readable; inset real line `Yotta does not come close to alleging fraud.` readable; right-edge fade marks excerpt | PASS |
| 0:14 / 0:38 / 2:16 / 6:56 | verdict cards | Mechanical appearance, readable, 0.5 s pause respected | PASS |
| 5:12 | Sankey | `$265,000,000 REMAINING` / `$60–90M MISSING` labels readable; flow/break visible | PASS |
| 7:30 / 9:30 / 13:12 | WHO PAYS | Three candidate lines break before empty node; `UNPAID` readable | PASS |
| 8:00 | estate gap | Left `ESTATE ASSETS` has no number; right `$265,000,000 REMAINING`; gap pulse | PASS |
| 9:20 | CFPB order Doc 4 p.7 | `$1.00 (One U.S. Dollar)` and Civil Penalty Fund highlighted; full text column visible; callout ¶18/¶19/¶17 | PASS |
| 12:43 | Doc 485 p.5 | Marker on the three key clause rects, not the previous line; clause readable | PASS |
| 12:30 | verdict card | Lime `VERDICT: THE LEDGER WAS THE CRIME.` typed; readable | PASS |
| 13:01 / 13:05 | Doc 77 recursion | Camera moves from case number to real `Proposed sale price: $9,700,000.00 plus additional consideration.`; no fake “shortfall persists” line on Doc 77 | PASS |
| 13:52 | final number card | `$60,000,000–$90,000,000 MISSING` on one line; readable | PASS |

## Known issue

- **7:10 / 4:12** — the requested “ledger couldn’t be read without expertise” line is not verbatim in Doc 254/268. Delivered Doc 268 p.7 verified line: *“Whatever shortfall the Partner Banks are unable to reconcile … is most likely unreconcilable without far more extensive efforts, expense and technical expertise…”*. Voice paraphrases the verified line. Marked `substitute` in the frame report.

## Notes

- No framer-motion; all animation via `useCurrentFrame()` / `interpolate()`.
- No AI-generated people.
- All displayed PDFs carry their document case number.
- The inset right edge is intentionally faded to indicate an excerpt; the key defense line remains fully visible.
