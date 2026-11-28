# The Forensic Ledger

Новый YouTube-канал. Remotion-проект, скопирован с Kinetic Overdrive baseline
и очищен под новый канал. Концепция пока не зафиксирована.

## Что уже готово

- `node_modules` на месте (копия baseline, без повторной установки).
- Отдельный entry: `src/index.ts` → `src/forensic/Root.tsx`.
- Стартовая композиция: `ForensicLedgerPlaceholder`
  (1920×1080, 60 fps, 2 секунды).
- Шрифты: `public/fonts/` (Space Grotesk, Inter, JetBrains Mono).
- Generic SFX: `public/sfx/`, `public/audio/sfx/`.
- Seed 2D-движка: `src/trailer/kit2d.tsx`,
  `src/trailer/PressureHud.tsx`, `src/trailer/Pressure2DFrame.tsx`.
- Правила канала и общие инструменты: `AGENTS.md`.

## Команды

```bash
npx remotion studio
npx tsc --noEmit

npx remotion still ForensicLedgerPlaceholder out/forensic/placeholder.png --frame=0 --scale=0.5
npx remotion render ForensicLedgerPlaceholder out/forensic/placeholder.mp4 --scale=0.5
```

## Общие инструменты (вне репозитория)

`~/kokoro`, `~/kokoro-tts`, `~/.cache/huggingface`, системные
`node`/`npm`/`ffmpeg`/`git`/`espeak`. Не копируются и не редактируются
под этот канал.

## Git

Репозиторий инициализирован локально. Origin нового канала пока не задан.
Крупные медиа не коммитить без LFS/внешнего хостинга.
