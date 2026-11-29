# Synapse / Ledger Collapse — delivery reports

- `frame_delivery_status.md` / `.json` — 65 frames; 63 exact, 2 substitute, 0 missing.
- `legal_check.txt` — lexical legal gate (0 flagged / 126 sentences).
- `audio_report.json` — episode master levels and voice timeline summary.
- `qc.md` — visual QC of key frames.
- `checklist.md` — AGENTS.md §10 pre-push checklist + legal gate.
- `manifest_corrections.md` — document/figure corrections applied.

Full render is produced by `.github/workflows/render.yml` (GitHub Actions).
Local smoke render: `out/episode_smoke_30s.mp4` (30 s, 960×540, AAC).

- `render_report.md` — successful GitHub Actions run, MP4/audio/legal status.
