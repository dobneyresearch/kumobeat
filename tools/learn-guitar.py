#!/usr/bin/env python3
"""The guitar plan, step 4: measure a real guitar so the plucked-string model (src/sound/instruments/guitar.ts) can
sound like one. From the University of Iowa's Musical Instrument Samples (a classical guitar, every string played up
chromatically, mf and ff; free for any project), each note:

  - its harmonics' decay: the time each of the first 16 harmonics takes to fall 60 dB (fitted to its level from 0.15 s
    to wherever it nears the noise), so the model's loop can lose its top as the real string does;
  - its pluck: the harmonics' levels in the first 40 ms against the harmonics a moment later (how much brighter the
    attack is than the ring);
  - the body: the level of every harmonic at 0.1 s against a flat-spectrum string (each harmonic's level, by its
    frequency, averaged over all notes in third-octave bands), the resonances of the wood.

Writes public/models/guitar-body.json: per pitch (every 3 semitones) the decay times of the harmonics, the pluck's
lift by harmonic; and the body's response by third-octave band. Usage:
  python3 -I tools/learn-guitar.py private/training/iowa/guitar <measurements.json> [src/sound/instruments/guitar-learned.ts]
"""

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

FS = 48000
NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
HARMONICS = 16
# Third-octave band centres for the body, 80 Hz to 10 kHz.
BANDS = [80 * 2 ** (k / 3) for k in range(22)]


def decode(path: Path) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(FS), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def midi(name: str) -> int:
    m = re.fullmatch(r'([A-G]b?)(\d)', name)
    assert m, name
    return 12 * (int(m.group(2)) + 1) + NAMES[m.group(1)]


def notes_of(path: Path) -> list[int]:
    """The pitches a run plays: from its name (E2B2: E2 up to B2; B3 alone)."""
    m = re.search(r'\.sul_?[A-G]\.([A-G]b?\d)([A-G]b?\d)?\.', path.name)
    assert m, path.name
    lo = midi(m.group(1))
    hi = midi(m.group(2)) if m.group(2) else lo
    return list(range(lo, hi + 1))


def onsets(x: np.ndarray, count: int) -> list[int]:
    """Where each of `count` plucks starts: the strongest jumps in level, at least 1.5 s apart, in time order."""
    blk = 240
    e = np.sqrt(np.add.reduceat(x ** 2, np.arange(0, len(x), blk)) / blk) + 1e-9
    db = 20 * np.log10(e)
    rise = np.zeros_like(db)
    rise[4:] = db[4:] - np.minimum.reduce([db[:-4], db[1:-3], db[2:-2]])
    order = np.argsort(-rise)
    chosen: list[int] = []
    gap = int(1.5 * FS / blk)
    for i in order:
        if db[i] < db.max() - 40:
            continue
        if all(abs(i - c) > gap for c in chosen):
            chosen.append(int(i))
        if len(chosen) == count:
            break
    out = []
    for c in sorted(chosen):
        # Back to where the level first rises from the floor before the jump.
        j = c
        while j > 0 and db[j - 1] < db[j] and db[c] - db[j - 1] < 30:
            j -= 1
        out.append(j * blk)
    return out


def harmonic_track(x: np.ndarray, f0: float, start: int, seconds: float) -> tuple[np.ndarray, np.ndarray, float]:
    """Each harmonic's level (dB) every 10 ms from `start`, by a window four periods long (at least 20 ms), refined to
    the real pitch (a guitar's string is a little sharp at the pluck and its harmonics a little stretched)."""
    win = max(int(0.02 * FS), int(4 * FS / f0))
    win += win % 2
    hop = int(0.01 * FS)
    w = np.hanning(win)
    frames = int((seconds * FS - win) // hop)
    # The real pitch from a long window 0.2-0.6 s in.
    seg = x[start + int(0.2 * FS):start + int(0.6 * FS)]
    n = 1 << 16
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    hz = np.fft.rfftfreq(n, 1 / FS)
    band = (hz > f0 * 0.94) & (hz < f0 * 1.06)
    f_real = float(hz[band][np.argmax(spec[band])]) if band.any() else f0
    levels = np.full((frames, HARMONICS), -200.0)
    t = np.arange(win) / FS
    for i in range(frames):
        a = start + i * hop
        s = x[a:a + win]
        if len(s) < win:
            break
        s = s * w
        for k in range(1, HARMONICS + 1):
            f = f_real * k
            if f > FS / 2 - 1000:
                break
            c = np.dot(s, np.exp(-2j * np.pi * f * t))
            levels[i, k - 1] = 20 * np.log10(2 * abs(c) / w.sum() + 1e-12)
    return levels, np.arange(frames) * hop / FS, f_real


def t60(level: np.ndarray, times: np.ndarray, floor: float) -> float | None:
    """The 60 dB decay time of one harmonic's level: a line fitted from 0.15 s until it comes within 10 dB of the
    floor (at least 0.2 s of it)."""
    ok = (times >= 0.15) & (level > floor + 10)
    idx = np.nonzero(ok)[0]
    if len(idx) < 20:
        return None
    # Only up to the first frame it drops into the floor (a later rise is the next note or noise).
    last = idx[0]
    for j in idx:
        if j - last > 3:
            break
        last = j
    use = (times >= 0.15) & (np.arange(len(times)) <= last) & (level > floor + 10)
    if use.sum() < 20:
        return None
    slope, _ = np.polyfit(times[use], level[use], 1)
    if slope >= -0.5:
        return 30.0
    return float(min(30.0, -60 / slope))


def main() -> None:
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    per_note: list[dict] = []
    body_sum = np.zeros(len(BANDS))
    body_n = np.zeros(len(BANDS))
    for path in sorted(src.glob('Guitar.mf.*.ogg')) + sorted(src.glob('Guitar.ff.*.ogg')):
        x = decode(path)
        pitches = notes_of(path)
        starts = onsets(x, len(pitches))
        if len(starts) != len(pitches):
            print(f'{path.name}: {len(starts)} onsets for {len(pitches)} notes, skipped', file=sys.stderr)
            continue
        ends = starts[1:] + [len(x)]
        for pitch, a, b in zip(pitches, starts, ends):
            f0 = 440 * 2 ** ((pitch - 69) / 12)
            seconds = min(6.0, (b - a) / FS - 0.05)
            if seconds < 1:
                continue
            levels, times, f_real = harmonic_track(x, f0, a, seconds)
            # Noise floor: the quietest 10 ms before this pluck (or a fixed -90 dB).
            pre = x[max(0, a - int(0.3 * FS)):a]
            floor = 20 * np.log10(np.sqrt(np.mean(pre ** 2)) + 1e-9) if len(pre) > 1000 else -90
            floor = max(floor, -95)
            decays = [t60(levels[:, k], times, floor) for k in range(HARMONICS)]
            # The pluck: the first 40 ms against 0.1-0.2 s, per harmonic (dB).
            early = levels[(times >= 0.0) & (times < 0.04)].max(axis=0)
            settled = levels[(times >= 0.1) & (times < 0.2)].mean(axis=0)
            lift = early - settled
            # The body: each harmonic's level at 0.1 s, relative to the fundamental, by its frequency. Every string's
            # pluck has its own comb (where it was plucked), averaged out over all the notes.
            at = levels[(times >= 0.08) & (times < 0.14)].mean(axis=0)
            for k in range(HARMONICS):
                f = f_real * (k + 1)
                if at[k] < floor + 15 or f > 10500:
                    continue
                band = int(np.argmin([abs(np.log2(f / c)) for c in BANDS]))
                body_sum[band] += at[k] - at[0]
                body_n[band] += 1
            per_note.append({
                'pitch': pitch, 'dyn': 'ff' if '.ff.' in path.name else 'mf', 'cents': round(1200 * np.log2(f_real / f0), 1),
                't60': [None if d is None else round(d, 3) for d in decays], 'lift': [round(float(v), 2) for v in lift],
                'level': [round(float(at[k] - at[0]), 2) if at[k] > floor + 15 else None for k in range(HARMONICS)],
            })
        print(f'{path.name}: {len(pitches)} notes', file=sys.stderr)
    # Per pitch, every 3 semitones: the median decay of each harmonic and the median lift, over notes within 2
    # semitones (mf and ff together).
    grid = list(range(40, 86, 3))
    table = []
    for g in grid:
        near = [n for n in per_note if abs(n['pitch'] - g) <= 2]
        if not near:
            continue
        row_t60 = []
        row_lift = []
        for k in range(HARMONICS):
            ds = [n['t60'][k] for n in near if n['t60'][k] is not None]
            row_t60.append(round(float(np.median(ds)), 3) if ds else None)
            ls = [n['lift'][k] for n in near if n['lift'][k] > -100]
            row_lift.append(round(float(np.median(ls)), 2) if ls else None)
        row_level = []
        for k in range(HARMONICS):
            vs = [n['level'][k] for n in near if n['level'][k] is not None]
            row_level.append(round(float(np.median(vs)), 2) if len(vs) >= 2 else None)
        table.append({'pitch': g, 'notes': len(near), 't60': row_t60, 'lift': row_lift, 'level': row_level})
    body = [round(float(body_sum[i] / body_n[i]), 2) if body_n[i] >= 3 else None for i in range(len(BANDS))]
    out.write_text(json.dumps({
        'source': 'University of Iowa Musical Instrument Samples (classical guitar, mf and ff, all strings)',
        'harmonics': HARMONICS, 'bands': [round(b, 1) for b in BANDS], 'body': body, 'pitches': table,
        'notes': len(per_note),
    }, indent=1))
    print(f'{len(per_note)} notes measured', file=sys.stderr)
    if len(sys.argv) > 3:
        write_ts(Path(sys.argv[3]), table, body)


def fill(row: list, freqs: list[float], kind: str, body: list, f0: float) -> list[float]:
    """A row of 16 with its gaps filled: a decay from the loss (dB/s) growing in a line with frequency through the last
    two measured; a level from the body curve."""
    out = list(row)
    if kind == 't60':
        known = [(f, 60 / v) for f, v in zip(freqs, out) if v is not None]
        for k, v in enumerate(out):
            if v is not None:
                continue
            if len(known) >= 2:
                (fa, la), (fb, lb) = known[-2], known[-1]
                slope = max(0.0, (lb - la) / (fb - fa)) if fb != fa else 0.0
                loss = lb + slope * (freqs[k] - fb)
            else:
                loss = 60.0
            out[k] = round(max(0.12, 60 / loss), 3)
        # A harmonic never outlasts the one below it by much (a measurement against noise).
        for k in range(1, len(out)):
            out[k] = round(min(out[k], out[k - 1] * 1.25), 3)
        return out
    for k, v in enumerate(out):
        if v is None:
            f = freqs[k]
            band = int(np.argmin([abs(np.log2(f / c)) for c in BANDS]))
            b = body[band] if body[band] is not None else -50.0
            b0 = body[int(np.argmin([abs(np.log2(f0 / c)) for c in BANDS]))] or 0.0
            out[k] = round(b - b0, 2)
    return out


def write_ts(path: Path, table: list, body: list) -> None:
    rows = []
    for r in table:
        f0 = 440 * 2 ** ((r['pitch'] - 69) / 12)
        freqs = [f0 * (k + 1) for k in range(HARMONICS)]
        rows.append({'pitch': r['pitch'], 't60': fill(r['t60'], freqs, 't60', body, f0), 'level': fill(r['level'], freqs, 'level', body, f0)})
    # Body: gaps at the ends held from the nearest measured band.
    b = list(body)
    for i in range(len(b)):
        if b[i] is None:
            near = min((j for j in range(len(b)) if body[j] is not None), key=lambda j: abs(j - i))
            b[i] = body[near]
    lines = [
        '// Generated by tools/learn-guitar.py from the University of Iowa Musical Instrument Samples (a classical guitar,',
        '// every string, mf and ff): do not edit. The guitar plan, step 4: a real guitar\'s string decays and pluck.',
        '',
        '/** Per pitch (every 3 semitones from the low E): each of the first 16 harmonics\' 60 dB decay time (s), and its',
        ' * level 0.1 s after the pluck (dB against the fundamental). */',
        'export const GUITAR_STRINGS: { pitch: number; t60: number[]; level: number[] }[] = [',
    ]
    for r in rows:
        lines.append(f"  {{ pitch: {r['pitch']}, t60: [{', '.join(str(v) for v in r['t60'])}], level: [{', '.join(str(v) for v in r['level'])}] }},")
    lines += [
        '];',
        '',
        '/** A harmonic\'s level at 0.1 s against the fundamental by its frequency, third-octave bands from 80 Hz (the body and',
        ' * the pluck together, averaged over every note): for the harmonics above the 16th. */',
        f"export const GUITAR_BODY_BANDS = [{', '.join(str(round(80 * 2 ** (k / 3), 1)) for k in range(len(BANDS)))}];",
        f"export const GUITAR_BODY = [{', '.join(str(v) for v in b)}];",
        '',
    ]
    path.write_text('\n'.join(lines))
    print(f'wrote {path}', file=sys.stderr)


if __name__ == '__main__':
    main()
