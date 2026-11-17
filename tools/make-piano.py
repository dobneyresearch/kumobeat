#!/usr/bin/env python3
"""Prepare the Salamander Grand Piano subset for the browser.

Reads FLACs from .cache/downloads/salamander (downloaded separately; see docs/feasibility/sound.md), finds each
note's attack, trims to at most 8 s with a fade, and encodes Opus (stereo, 48 kHz) into public/sounds/piano/.
Writes public/sounds/piano/manifest.json. Relative loudness between velocity layers is kept, never normalised.
"""
import json, os, re, shutil, subprocess, sys
import numpy as np

SRC = '.cache/downloads/salamander'
OUT = 'public/sounds/piano'
RATE = 48000
MAX_SECONDS = 8.0
FADE = 0.6
NOTE_INDEX = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
VELOCITY_LAYER = {4: 0.25, 8: 0.5, 12: 0.75, 16: 1.0}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2).copy()


def encode(data, path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-',
                    '-c:a', 'libopus', '-b:a', '160k', '-vbr', 'on', path],
                   input=data.astype('<f4').tobytes(), check=True)


def main():
    if not os.path.isdir(SRC):
        sys.exit(f'{SRC} not found')
    os.makedirs(OUT, exist_ok=True)
    samples = []
    for name in sorted(os.listdir(SRC)):
        m = re.fullmatch(r'([A-G]#?)(\d)v(\d+)\.flac', name)
        if not m:
            continue
        note, octave, layer = m.group(1), int(m.group(2)), int(m.group(3))
        midi = 12 * (octave + 1) + NOTE_INDEX[note]
        data = decode(os.path.join(SRC, name))
        peak = np.abs(data).max()
        # The audible attack: first sample above 10% of the peak, keeping 3 ms before it. (Low notes build up over
        # about 10 ms above a faint noise floor, so a lower threshold would start them late.)
        onset = int(np.argmax(np.abs(data).max(axis=1) > peak * 0.1))
        start = max(0, onset - int(0.003 * RATE))
        data = data[start:start + int(MAX_SECONDS * RATE)]
        fade = min(len(data), int(FADE * RATE))
        data[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
        file = f'{midi}-v{layer}.ogg'
        encode(data, os.path.join(OUT, file))
        samples.append({'file': file, 'pitch': midi, 'velocity': VELOCITY_LAYER[layer],
                        'peakDb': round(20 * np.log10(peak), 2), 'trimmedMs': round(start / RATE * 1000, 1)})
        print(f'{name:12} → {file:12} midi {midi:3} onset trimmed {start / RATE * 1000:6.1f} ms, peak {20 * np.log10(peak):6.1f} dB')
    manifest = {
        'name': 'Salamander Grand Piano V3 (subset)',
        'author': 'Alexander Holm',
        'license': 'CC-BY-3.0',
        'licenseUrl': 'https://creativecommons.org/licenses/by/3.0/',
        'source': 'https://github.com/sfzinstruments/SalamanderGrandPiano (from https://archive.org/details/SalamanderGrandPianoV3)',
        'changes': 'Subset (C1–C7, minor thirds, velocity layers 4, 8, 12, 16 of 16); trimmed to the attack, cut to 8 s with a fade, encoded as Opus 160 kbps.',
        'samples': samples,
    }
    with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
        json.dump(manifest, f, indent=1)
    shutil.copy(os.path.join(SRC, 'LICENSE'), os.path.join(OUT, 'LICENSE-CC-BY-3.0.txt'))
    print(len(samples), 'samples')


if __name__ == '__main__':
    main()
