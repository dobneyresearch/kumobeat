#!/usr/bin/env python3
"""Compare the guitar's plucked string with the real guitar it learned from (tools/learn-guitar.py): for a few pitches,
each harmonic's 60 dB decay and its level at 0.1 s, the real guitar's (the measurements' table), the plain string's
and the learned string's (rendered by tools/render-string.ts). Usage:
  python3 -I tools/bench-guitar.py <measurements.json> <scratch dir>
"""

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

spec = importlib.util.spec_from_file_location('learn', Path(__file__).with_name('learn-guitar.py'))
learn = importlib.util.module_from_spec(spec)
spec.loader.exec_module(learn)
FS = 48000


def render(way: str, pitch: int, pluck: float, ring: float, scratch: Path) -> np.ndarray:
    out = scratch / f'{way}-{pitch}.f32'
    subprocess.run(['npx', 'vite-node', 'tools/render-string.ts', way, str(pitch), str(pluck), str(ring), '6', str(out)], check=True)
    return np.fromfile(out, dtype=np.float32).astype(np.float64)


def measure(x: np.ndarray, pitch: int) -> tuple[list, list]:
    f0 = 440 * 2 ** ((pitch - 69) / 12)
    x = np.concatenate([np.zeros(FS // 10), x])
    x = x + np.random.default_rng(1).normal(0, 1e-5, len(x))
    levels, times, _ = learn.harmonic_track(x, f0, FS // 10, 5.8)
    t = [learn.t60(levels[:, k], times, -100) for k in range(8)]
    at = levels[(times >= 0.08) & (times < 0.14)].mean(axis=0)
    return t, [round(float(at[k] - at[0]), 1) for k in range(8)]


def main() -> None:
    table = {r['pitch']: r for r in json.loads(Path(sys.argv[1]).read_text())['pitches']}
    scratch = Path(sys.argv[2])
    fmt = lambda xs: ' '.join('  -  ' if v is None else f'{v:5.1f}' for v in xs)
    for pitch in [40, 46, 52, 58, 64, 70, 76]:
        real = table[pitch]
        print(f'pitch {pitch}')
        print(f'  t60   real    {fmt(real["t60"][:8])}')
        for way, pluck, ring in [('plain', 0.35, 0.75), ('learned', 0.35, 0.75)]:
            t, lv = measure(render(way, pitch, pluck, ring, scratch), pitch)
            print(f'  t60   {way:7} {fmt(t)}')
            if way == 'learned':
                learned_lv = lv
            else:
                plain_lv = lv
        print(f'  level real    {fmt(real["level"][:8])}')
        print(f'  level plain   {fmt(plain_lv)}')
        print(f'  level learned {fmt(learned_lv)}')


if __name__ == '__main__':
    main()
