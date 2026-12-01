# Pre-push checklist — AGENTS §10 (pilot v3.0)

| # | Check | Result |
|---|---|---|
| 1 | `npx tsc --noEmit` | PASS |
| 2 | `manifest.json` valid JSON | PASS |
| 3 | `py_compile scripts/legal_check.py` (+ new scripts) | PASS |
| 4 | `bash -n` on shell scripts | PASS |
| 5 | No tracked file >95 MB | PASS — 110 MB master is gitignored; voice set is 38 MB total |
| 6 | `frame_delivery_status` assembled, thresholds | PASS — 217 exact, 2 missing (0.91%), 0 substitute |
| 7 | §7 audit | PASS WITH MANUAL REVIEW — f013/f043 source-pending; all other claims attributed + HUD |
| 8 | `validate_audio_routing.py` | PASS |
| 9 | `py_compile` audio scripts | PASS |
| 10 | Audio master | PASS — 576.98 s, −15.6 LUFS, −1.4 dBTP |
| 11 | Density (v3.0 §5) | PASS — 34.84 events/min, 0 windows < 12 |
| 12 | Video duration == audio | PASS — audio 576.98 s; composition 17,310 frames = 577.0 s |

## Commands run

```
npx tsc --noEmit
~/kokoro/venv/bin/python scripts/synth_hsbc_131.py
~/kokoro/venv/bin/python scripts/retime_hsbc_131.py
~/kokoro/venv/bin/python scripts/check_density_hsbc.py
~/kokoro/venv/bin/python scripts/build_hsbc_audio.py
~/kokoro/venv/bin/python scripts/report_hsbc_delivery.py
~/kokoro/venv/bin/python scripts/legal_check.py public/episode/hsbc_voice_txt/*.txt --out reports/hsbc-sinaloa/legal_check.txt
~/kokoro/venv/bin/python scripts/validate_audio_routing.py
~/kokoro/venv/bin/python -m py_compile scripts/build_episode_audio.py scripts/build_hsbc_audio.py scripts/retime_hsbc_131.py scripts/synth_hsbc_131.py scripts/check_density_hsbc.py scripts/report_hsbc_delivery.py scripts/legal_check.py scripts/validate_audio_routing.py
npx remotion still EpisodeHSBC out/stills_v131/*.png --frame=N --gl=swangle
npx remotion render EpisodeHSBC out/hsbc_smoke_v131.mp4 --frames=0-899 --gl=swangle --concurrency=4 --codec=h264 --crf=18
```

## Not done locally

- Full video render (CI only, per AGENTS §9). Local validation is 8 stills + a 30 s smoke render.
- TTS is pre-generated; CI consumes `public/episode/voice/*.wav`.
