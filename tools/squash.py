#!/usr/bin/env python3
"""How squashed or distorted is the low end? For each file: the crest factor (peak over RMS) of the band below
150 Hz, where kick and bass live, and the share of time the full mix spends within 1 dB of its peak (flattened
tops). A healthy kick has a low-band crest of 10 dB or more; heavy saturation pulls it down towards 6.

Usage: tools/squash.py file.wav [...]
"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy import signal

for path in sys.argv[1:]:
    rate, data = wavfile.read(path)
    x = data.astype(np.float64) / (2**31 if data.dtype == np.int32 else 2**15)
    mono = x.mean(axis=1)
    sos = signal.butter(4, 150, 'low', fs=rate, output='sos')
    low = signal.sosfilt(sos, mono)
    crest = 20 * np.log10(np.abs(low).max() / np.sqrt((low**2).mean()))
    peak = np.abs(mono).max()
    near = (np.abs(mono) > peak * 10 ** (-1 / 20)).mean() * 100
    print(f'{path.split("/")[-1]:28} low-band crest {crest:5.1f} dB   time within 1 dB of peak {near:.3f}%')
