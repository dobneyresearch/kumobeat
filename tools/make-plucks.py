#!/usr/bin/env python3
"""The guitar plan, step 4 (the pluck): the noise of a real finger or nail leaving the string, which the learned string
(its harmonics) leaves out. From Iowa's classical guitar notes (tools/learn-guitar.py splits the runs), the first
80 ms of each pluck with its harmonics taken out (every bin within 2.5 bins of a harmonic zeroed, short overlapping
windows), so what is left is the click and the scrape; a clip every few semitones, averaged in level over the notes
near it. Written to public/models/plucks/ (opus) with a manifest: pitch, file, gain (the clip's level against the
note's first quarter second, so the guitar can play it at the real proportion).

Usage: python3 -I tools/make-plucks.py private/training/iowa/guitar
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
LENGTH = 0.08
PRE = 0.004


OPEN = [82.41, 110.0, 146.83, 196.0, 246.94, 329.63]


def residual(x: np.ndarray, f0: float) -> np.ndarray:
    """x with its harmonics removed: STFT (1024, hop 256), bins near k·f0 zeroed, and near the open strings' harmonics
    (they ring in sympathy), and below 120 Hz (the thump of the hand and the room's rumble)."""
    n, hop = 1024, 256
    w = np.hanning(n)
    out = np.zeros(len(x) + n)
    norm = np.zeros(len(x) + n)
    hz = np.fft.rfftfreq(n, 1 / FS)
    width = 2.5 * FS / n
    pad = np.concatenate([x, np.zeros(n)])
    for a in range(0, len(x), hop):
        s = pad[a:a + n] * w
        spec = np.fft.rfft(s)
        near = np.zeros(len(hz), dtype=bool)
        for f in [f0, *OPEN]:
            for k in range(1, int(6000 / f) + 1):
                near |= np.abs(hz - k * f) < max(width, 0.03 * k * f)
        near |= hz < 120
        spec[near] = 0
        out[a:a + n] += np.fft.irfft(spec, n) * w
        norm[a:a + n] += w * w
    return out[:len(x)] / np.maximum(norm[:len(x)], 1e-3)


def main() -> None:
    src = Path(sys.argv[1])
    out = Path('public/models/plucks')
    out.mkdir(parents=True, exist_ok=True)
    clips: dict[int, list[tuple[np.ndarray, float]]] = {}
    for path in sorted(src.glob('Guitar.mf.*.ogg')) + sorted(src.glob('Guitar.ff.*.ogg')):
        x = learn.decode(path)
        pitches = learn.notes_of(path)
        starts = learn.onsets(x, len(pitches))
        if len(starts) != len(pitches):
            continue
        for pitch, a in zip(pitches, starts):
            f0 = 440 * 2 ** ((pitch - 69) / 12)
            # Where the pluck really starts: the first sample past 5% of the onset's peak.
            seg = x[a:a + int(0.3 * FS)]
            peak = np.abs(seg).max()
            on = a + int(np.argmax(np.abs(seg) > 0.05 * peak))
            b = max(0, on - int(PRE * FS))
            note = x[b:b + int(0.4 * FS)]
            r = residual(note, f0)[:int(LENGTH * FS)]
            fade = int(0.03 * FS)
            r[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
            r[:int(0.001 * FS)] *= np.linspace(0, 1, int(0.001 * FS))
            body = np.sqrt(np.mean(x[on:on + int(0.25 * FS)] ** 2))
            if body < 1e-5:
                continue
            g = 3 * round((pitch - 40) / 3) + 40
            clips.setdefault(g, []).append((r, float(np.sqrt(np.mean(r ** 2)) / body)))
    manifest = []
    for g in sorted(clips):
        group = clips[g]
        # The most click-like clip stands for its pitch (its first 15 ms the strongest against its last 35: leakage and
        # sympathetic ringing last, a click doesn't); its level the median over the notes.
        ratios = np.array([q for _, q in group])
        click = [10 * np.log10((np.mean(c[:720] ** 2) + 1e-12) / (np.mean(c[2160:3600] ** 2) + 1e-12)) for c, _ in group]
        best = int(np.argmax(click))
        clip, ratio = group[best]
        top = np.abs(clip).max()
        if top <= 0:
            continue
        clip = clip / top * 0.9
        rms = float(np.sqrt(np.mean(clip ** 2)))
        file = f'{g}.ogg'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f64le', '-ar', str(FS), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '64k', str(out / file)], input=clip.tobytes(), check=True)
        # gain: multiply the clip by this to stand against a note whose first quarter second has an RMS of 1.
        manifest.append({'pitch': g, 'file': file, 'gain': round(float(np.median(ratios)) / rms, 4), 'ratio_db': round(float(20 * np.log10(np.median(ratios))), 1), 'notes': len(group)})
    (out / 'manifest.json').write_text(json.dumps({'source': 'University of Iowa Musical Instrument Samples (classical guitar)', 'length': LENGTH, 'pre': PRE, 'plucks': manifest}, indent=1))
    for m in manifest:
        print(m, file=sys.stderr)


if __name__ == '__main__':
    main()
