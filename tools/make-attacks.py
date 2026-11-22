#!/usr/bin/env python3
"""The real attacks for the learned network (LEADS.md, section 9): the first 90 ms of real players' notes, which the
learned voice plays at a note's start and crossfades into its own sound. The author, 22 Nov: the violin "on a run
still lacks a little of the sound of the contact with the string"; a network learns an average attack, and the catch
of a bow, the split of a tongue, are what averaging smooths away.

From the University of Iowa's Musical Instrument Samples (free for any project): a note every two or three semitones
(without vibrato where there is a choice; the violin bowed), from 5 ms before its start, scaled so that its settled
level (150-300 ms in) would be 1, faded out over its last 30 ms. Written to public/models/attacks/<name>/ with a
manifest of pitch, file and gain.

Usage: python3 -I tools/make-attacks.py <iowa dir of one instrument> <name>
"""

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

FS = 48000
NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
LENGTH = 0.09
FADE = 0.03


def decode(path: Path) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(FS), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def main() -> None:
    src, name = Path(sys.argv[1]), sys.argv[2]
    out = Path('public/models/attacks') / name
    out.mkdir(parents=True, exist_ok=True)
    notes: dict[int, Path] = {}
    for p in sorted(src.glob('*.ogg')):
        if 'pizz' in p.name:
            continue
        m = re.search(r'\.([A-G]b?)(\d)\.', p.name)
        if not m:
            continue
        pitch = 12 * (int(m.group(2)) + 1) + NAMES[m.group(1)]
        # Without vibrato where there is a choice (the attack, not the vibrato, is wanted).
        if pitch not in notes or 'novib' in p.name.lower() or 'nonvib' in p.name.lower():
            notes[pitch] = p
    pitches = sorted(notes)
    keep = [p for i, p in enumerate(pitches) if i % 2 == 0 or p == pitches[-1]]
    manifest = []
    for pitch in keep:
        x = decode(notes[pitch])
        peak = np.abs(x).max()
        on = int(np.argmax(np.abs(x) > peak * 0.02))
        settle = np.sqrt(np.mean(x[on + int(0.15 * FS):on + int(0.3 * FS)] ** 2))
        if settle < 1e-5:
            continue
        a = max(0, on - int(0.005 * FS))
        clip = x[a:a + int(LENGTH * FS)].copy()
        fade = int(FADE * FS)
        clip[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
        # Stored at a safe level; `gain` brings its settled level to 1.
        top = np.abs(clip).max()
        clip = clip / top * 0.9
        gain = top / 0.9 / settle
        file = f'{pitch}.ogg'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f64le', '-ar', str(FS), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '96k', str(out / file)], input=clip.tobytes(), check=True)
        manifest.append({'pitch': pitch, 'file': file, 'gain': round(float(gain), 4), 'lead': 0.005})
    (out / 'manifest.json').write_text(json.dumps({'name': name, 'source': 'University of Iowa Musical Instrument Samples', 'length': LENGTH, 'fade': FADE, 'attacks': manifest}, indent=1))
    size = sum(f.stat().st_size for f in out.iterdir())
    print(f'{name}: {len(manifest)} attacks, {size // 1024} KB', file=sys.stderr)


if __name__ == '__main__':
    main()
