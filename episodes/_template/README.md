# epNN — <slug> (template)

Copy this folder to `episodes/epNN-<slug>/` and create:

- `brief/` — authoring `.lines`, `.synced.lines`, `.jsonl`
- `documents/` — manifest + raw/text/pages/artifacts
- `audio/` — voice WAVs, `words.json`, `music_level`, `sfx_level`, `audio_report`
- `visual/` — built JSON for the composition
- `reports/` — validation, delivery, legal, word-sync, QC, smoke
- `delivery/` — chapters/sources + delivery report
- `tools/` — episode-specific scripts

Symlink the canonical files for the episode. Do not copy shared music
(`public/audio_bank/library/`) or channel config (`catalog.json`,
`audio_routing.json`); they are shared.

Fill the README with: canonical paths, voice/audio settings, commands,
delivery files, known source gaps.
