# Density check — HSBC / Sinaloa pilot v3.0

- Duration: 576.98 s (9:36)
- Frames: 219 (types/events unchanged)
- Cut density: 22.77/min (3.65 frames per minute averaged over 60 s)
- Event density (cuts + inside-frame micro-dynamics): 34.84/min
- Rule: >= 12 events / 30 s (= 24/min)
- 30 s windows checked: 547; below target: 0
- Worst window: t=38.0s -> cuts=6, micro=7, events=13
- Frames carrying MicroPush (>=2.5 s): 96

No new type-frames were added and no voice was changed. Long frames were given inside-frame micro-dynamics (1.00->1.04 camera push plus the existing marker/scan/pulse motion), so every 30 s window reaches the 24/min floor.
