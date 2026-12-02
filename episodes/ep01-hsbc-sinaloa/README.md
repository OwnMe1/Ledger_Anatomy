# ep01 — HSBC / Sinaloa Cartel

Pilot episode. Final render commit: `c7fa00c`.
CI full render: https://github.com/OwnMe1/Ledger_Anatomy/actions/runs/46783366688

This folder is an index of symlinks to the canonical sources. Canonical paths
remain the source of truth for CI.

## Sources

- `brief/` → `briefs/hsbc-sinaloa.v32.lines`, `.synced.lines`, `.jsonl`
- `documents/` → `public/documents/hsbc-sinaloa/` (manifest + raw/text/pages/artifacts)
- `audio/voice/` → `public/episode/voice/` (247 voiced scenes, f001–f247)
- `audio/words.json` → `public/audio_bank/hsbc-sinaloa.v32_words.json`
- `audio/music_level.json`, `audio/sfx_level.json`, `audio/audio_report.json` → `reports/hsbc-sinaloa/`
- `visual/hsbc_v32.json` → `src/forensic/episode/hsbc_v32.json`
- `reports/` → `reports/hsbc-sinaloa/`
- `delivery/` → chapters/sources + `reports/ep01_delivery.json`
- `tools/build_hsbc_v32.py` → `scripts/build_hsbc_v32.py`
- `tools/apply_word_sync.py` → `scripts/apply_word_sync.py`

## Shared (not in this folder)

- Music: `public/audio_bank/library/`
- Channel config: `public/audio_bank/catalog.json`, `audio_routing.json`
- Generic pipeline: `scripts/`

## Commands

```bash
# gates
~/kokoro/venv/bin/python scripts/validate_audio_routing.py
~/kokoro/venv/bin/python scripts/validate_brief.py \
  --episode episodes/ep01-hsbc-sinaloa/brief/hsbc-sinaloa.v32.synced.lines

# audio
~/kokoro/venv/bin/python scripts/build_episode_audio.py \
  --episode episodes/ep01-hsbc-sinaloa/brief/hsbc-sinaloa.v32.synced.lines \
  --output public/audio/hsbc_episode_final.wav

# render (CI: .github/workflows/render.yml)
npx remotion render EpisodeHSBC out/hsbc_sinaloa.mp4 \
  --gl=swangle --concurrency=4 --codec=h264 --crf=18
```

## Delivery

- `delivery/chapters_sources.txt` — YouTube CHAPTERS + SOURCES
- `delivery/ep01_delivery.json` — chapters/sources QC report
- `reports/smoke_v32.mp4` — approved 30 s smoke (entrance/SFX −28)
- `reports/smoke_tail_sfx.mp4` — 10 s tail (f249 check)

## Notes

- Final MP4 is the CI artifact, not stored locally.
- `f053` teller-window quote is a frame-level source gap from the manifest escalations; no document URL.
- Music is channel-shared; do not duplicate it per episode.
