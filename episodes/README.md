# Episodes

Одна папка на выпуск: `epNN-<slug>/`.

## Layout

- `brief/` — authoring `.lines`, synced `.lines`, JSONL
- `documents/` — manifest, raw PDFs, text, pages, artifacts
- `audio/` — voice WAVs, `words.json`, `music_level`, `sfx_level`, `audio_report`
- `visual/` — built JSON used by the Remotion composition
- `reports/` — validation, delivery, legal, word-sync, QC, smoke
- `delivery/` — YouTube chapters/sources/report
- `tools/` — episode-specific build/word-sync scripts

## Shared (not copied into episode folders)

- Music: `public/audio_bank/library/`
- Channel audio config: `public/audio_bank/catalog.json`, `audio_routing.json`
- Generic pipeline: `scripts/`

## Source of truth

Canonical paths (`briefs/`, `public/documents/`, `public/episode/`, `src/forensic/`,
`reports/`) remain the source of truth and are used by CI. The episode folder is a
single access point of symlinks to those paths.

## New episode

1. Create `episodes/epNN-<slug>/` (copy `_template/README.md`).
2. Create `brief/`, `documents/`, `audio/`, `visual/`, `reports/`, `delivery/`, `tools/`.
3. Symlink the canonical files for that episode.
4. Fill the episode README with source paths, commands, and delivery.
