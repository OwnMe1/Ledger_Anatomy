# Full render report — Synapse / Ledger Collapse

- Workflow: `.github/workflows/render.yml`
- Run: https://github.com/OwnMe1/Ledger_Anatomy/actions/runs/46306659182
- Status: **success**
- Artifact: `synapse-ledger-collapse` (13 files, **488,686,047 bytes**)
- Rendered file: `out/episode_synapse.mp4` — **353.5 MB**, 25,200 frames @ 30 fps = **840 s (14:00)**
- Audio master: `public/audio/episode_final.wav` — 840.000 s, 48 kHz stereo, **−15.534 LUFS**, peak **−1.41 dBFS**
- Legal gate: **126 sentences scanned, 0 flagged**
- Resource errors during final render: **0** (no 404s, no missing images)
- Local smoke: `out/episode_smoke_30s.mp4` — 30.016 s, 960×540, h264 + AAC

## Notes

The first Actions attempt failed because the runner had no `ffmpeg`; the workflow now installs it.
The second attempt failed on a missing `doc268_p7.png`; the page was rendered and committed, and the final run completed.
