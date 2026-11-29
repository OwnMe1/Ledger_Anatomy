# Pre-push checklist — AGENTS.md §10 + legal gate

1. `npx tsc --noEmit` — **PASS** (clean).
2. `manifest.json` valid — **PASS** (`json.tool`, 8 documents).
3. `python -m py_compile scripts/legal_check.py scripts/build_episode_audio.py` — **PASS**.
4. `bash -n` on fetch scripts — **PASS**.
5. No committed file >95 MB; no secrets — **PASS**. `public/audio/episode_final.wav` is 154 MB and is **ignored**; it is generated in Actions. TTS voice WAVs total 10.4 MB.
6. `frame_delivery_status` — **PASS**: 65 frames, 63 exact, 2 substitute (3.08%), 0 missing (0%).
7. Legal gate — **PASS**: `legal_check.py` scanned 126 sentences, 0 flagged. All accusations attributed; Evolve defense position in all accusation frames.
8. Manifest documents — **PASS**: CFPB order Doc 4 added as proven; $85M and $219M documented but not voiced; $75M not used; ESTATE ASSETS unnumbered.
9. `audio_routing.json` valid — **PASS**; ledger branch extended to 840 s; metric/algorithm/interface/regulatory remain `needs_gemini_handoff` and are unused in this release.
10. `render.yml` exists — **PASS**; full render only in GitHub Actions with `--gl=swangle --concurrency=4 --codec=h264 --crf=18`.

Additional legal gate:
- CFPB $1 is proven by Stipulated Final Judgment and Order, Doc 4, `1:25-ap-01052-MB`, filed 09/12/25.
- `$265M` labelled `REMAINING` / `REMAINING TRIAL BALANCE`; no “frozen” in voice or labels.
- `Evolve denies theft` removed; real line `Yotta does not come close to alleging fraud.` + plaque `Evolve’s position: denies the allegations`.
- Recursion uses real Doc 485 clause and real Doc 77 sale-price line.


Full render status: **success** — Actions run 46306659182, `out/episode_synapse.mp4` 353.5 MB, 25,200 frames / 840 s. See `render_report.md`.
