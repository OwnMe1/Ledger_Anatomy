from __future__ import annotations

from pathlib import Path

import numpy as np
import soundfile as sf


def trim_to_file(src: Path, dst: Path, pre: float = 0.05, post: float = 0.08) -> float:
    """Trim leading/trailing silence and write a 48 kHz mono float wav.

    Returns the exact written duration in seconds. The pre/post pads are part
    of the duration, so retime and mix use identical clip lengths.
    """
    x, sr = sf.read(str(src), always_2d=True, dtype="float32")
    mono = x.mean(axis=1)
    a = np.abs(mono)
    if a.size == 0:
        return 0.0
    thr = max(0.003, float(a.max()) * 0.02)
    idx = np.where(a > thr)[0]
    if len(idx) == 0:
        return 0.0
    start = max(0.0, idx[0] / sr - pre)
    end = min(len(x) / sr, idx[-1] / sr + post)
    seg = x[int(round(start * sr)):int(round(end * sr))]
    dst.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(dst), seg, sr, subtype="FLOAT")
    return len(seg) / sr
