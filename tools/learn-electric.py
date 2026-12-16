#!/usr/bin/env python3
"""
The electric guitar's strings learned (the guitar plan, step 4 again; 16 Dec, the author: "I think we will do the guitars too"). The
plucked-string model (src/sound/instruments/guitar.ts) plays an electric without the wooden body, but took the classical guitar's decays
(tools/learn-guitar.py, Iowa). Here, from NSynth's electric guitars (Google Inc., CC BY 4.0; magenta.tensorflow.org/datasets/nsynth),
each note's harmonics measured as learn-guitar.py measures them: how long each of the first 16 rings (its 60 dB decay) and how loud it
is 0.1 s after the pick, against the fundamental. NSynth is recorded at 16 kHz: nothing above 7.6 kHz is measured, and the model fills
those as the classical guitar's are filled (the loss growing with frequency; the level from the pick's comb). Medians across all its
electric guitars and loudnesses, every 3 semitones over a guitar's range.

Recordings stay in private/training/nsynth/ (git-ignored); only the table is written.

  python3 -I tools/learn-electric.py private/training/nsynth/guitar docs/feasibility/guitar/electric.json src/sound/instruments/guitar-electric.ts
"""

import importlib.util
import json
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('learnguitar', ROOT / 'tools' / 'learn-guitar.py')
G = importlib.util.module_from_spec(spec)
spec.loader.exec_module(G)

TOP = 7600


def measure(item):
    path, pitch, velocity, instrument = item
    try:
        x = G.decode(Path(path))
    except Exception as e:  # noqa: BLE001 (a file that won't decode)
        print(f'skip {path}: {e}', file=sys.stderr)
        return None
    peak = np.abs(x).max()
    if peak < 1e-3:
        return None
    start = int(np.argmax(np.abs(x) > peak * 0.05))
    f0 = 440 * 2 ** ((pitch - 69) / 12)
    seconds = min(2.9, (len(x) - start) / G.FS - 0.05)
    if seconds < 1:
        return None
    levels, times, f_real = G.harmonic_track(x, f0, start, seconds)
    if abs(1200 * np.log2(f_real / f0)) > 60:
        return None
    # The floor: the quietest stretch of the note's own tail (NSynth's notes have no silence before them).
    tail = x[-int(0.4 * G.FS):]
    floor = max(-95.0, 20 * np.log10(np.sqrt(np.mean(tail ** 2)) + 1e-9))
    floor = max(floor, 20 * np.log10(peak) - 70)
    decays = []
    level = []
    lifts = []
    at = levels[(times >= 0.08) & (times < 0.14)].mean(axis=0)
    # The pick: each harmonic's level over the first 40 ms against 0.1-0.2 s (dB), as learn-guitar.py has it.
    lift = levels[(times >= 0.0) & (times < 0.04)].max(axis=0) - levels[(times >= 0.1) & (times < 0.2)].mean(axis=0)
    for k in range(G.HARMONICS):
        if f_real * (k + 1) > TOP:
            decays.append(None)
            level.append(None)
            lifts.append(None)
            continue
        lifts.append(round(float(lift[k]), 2) if at[k] > floor + 15 else None)
        decays.append(G.t60(levels[:, k], times, floor))
        level.append(round(float(at[k] - at[0]), 2) if at[k] > floor + 15 else None)
    return {'pitch': pitch, 'velocity': velocity, 'instrument': instrument, 't60': decays, 'level': level, 'lift': lifts}


def main():
    src, out_json = Path(sys.argv[1]), Path(sys.argv[2])
    out_ts = Path(sys.argv[3]) if len(sys.argv) > 3 else None
    items = []
    for meta in sorted(src.glob('*/examples.json')):
        d = json.loads(meta.read_text())
        for name, v in d.items():
            if not name.startswith('guitar_electronic') or not 40 <= v['pitch'] <= 88 or v['velocity'] < 50:
                continue
            wav = meta.parent / 'audio' / f'{name}.wav'
            if wav.exists():
                items.append((str(wav), v['pitch'], v['velocity'], v['instrument_str']))
    with Pool(16) as pool:
        notes = [n for n in pool.map(measure, items, chunksize=8) if n]
    instruments = sorted({n['instrument'] for n in notes})
    print(f'{len(notes)} notes from {len(instruments)} electric guitars', file=sys.stderr)
    grid = list(range(40, 86, 3))
    table = []
    for g in grid:
        near = [n for n in notes if abs(n['pitch'] - g) <= 2]
        if not near:
            continue
        row_t60, row_level, row_lift = [], [], []
        for k in range(G.HARMONICS):
            ds = [n['t60'][k] for n in near if n['t60'][k] is not None]
            row_t60.append(round(float(np.median(ds)), 3) if len(ds) >= 3 else None)
            vs = [n['level'][k] for n in near if n['level'][k] is not None]
            row_level.append(round(float(np.median(vs)), 2) if len(vs) >= 3 else None)
            ls = [n['lift'][k] for n in near if n['lift'][k] is not None]
            row_lift.append(round(float(np.median(ls)), 2) if len(ls) >= 3 else None)
        table.append({'pitch': g, 'notes': len(near), 'guitars': len({n['instrument'] for n in near}), 't60': row_t60, 'level': row_level, 'lift': row_lift})
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps({'source': 'NSynth (Google Inc., CC BY 4.0): its electric guitars, velocity 50-127', 'notes': len(notes),
                                    'guitars': len(instruments), 'harmonics': G.HARMONICS, 'pitches': table}, indent=1))
    for r in table:
        print(f"  {r['pitch']}: {r['notes']} notes, {r['guitars']} guitars; t60 h1-4 {r['t60'][:4]}; level h2-6 {r['level'][1:6]}; lift h1,4,8,12,16 {[r['lift'][k] for k in (0, 3, 7, 11, 15)]}", file=sys.stderr)
    if out_ts:
        rows = []
        for r in table:
            f0 = 440 * 2 ** ((r['pitch'] - 69) / 12)
            freqs = [f0 * (k + 1) for k in range(G.HARMONICS)]
            t = G.fill(r['t60'], freqs, 't60', [None] * len(G.BANDS), f0)
            # Levels not measured (above 7.6 kHz, or under the floor): the pick's own fall, 6 dB an octave from the last measured.
            lv = list(r['level'])
            last = max((k for k, v in enumerate(lv) if v is not None), default=0)
            for k in range(len(lv)):
                if lv[k] is None:
                    lv[k] = round((lv[last] if lv[last] is not None else 0) - 20 * np.log10((k + 1) / (last + 1)), 2) if k > last else -40.0
            # The pick's lift where not measured: the last measured harmonic's held.
            lf = list(r['lift'])
            lastl = max((k for k, v in enumerate(lf) if v is not None), default=-1)
            for k in range(len(lf)):
                if lf[k] is None:
                    lf[k] = lf[lastl] if lastl >= 0 and k > lastl else 0.0
            rows.append(f"  {{ pitch: {r['pitch']}, t60: [{', '.join(str(v) for v in t)}], level: [{', '.join(str(v) for v in lv)}], lift: [{', '.join(str(v) for v in lf)}] }},")
        out_ts.write_text('\n'.join([
            '// Generated by tools/learn-electric.py from NSynth (Google Inc., CC BY 4.0; magenta.tensorflow.org/datasets/nsynth): its',
            f'// electric guitars ({len(instruments)}, {len(notes)} notes). Do not edit. Each of the first 16 harmonics\' 60 dB decay time (s) and its',
            '// level 0.1 s after the pick (dB against the fundamental), and the pick\'s lift (its first 40 ms against 0.1-0.2 s, dB), every 3',
            '// semitones; above 7.6 kHz (NSynth is 16 kHz) filled.',
            '',
            'export const ELECTRIC_STRINGS: { pitch: number; t60: number[]; level: number[]; lift: number[] }[] = [',
            *rows,
            '];',
            '',
        ]))


if __name__ == '__main__':
    main()
