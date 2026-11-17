#!/usr/bin/env python3
"""Analyse WAV files: loudness (via ffmpeg), peak-to-loudness ratio, octave-band spectrum and a spectrogram PNG.

Usage: tools/analyse-audio.py file.wav [more.wav ...] [--png out.png]
The spectrum is the long-term average, in dB relative to the 1 kHz band, so mixes can be compared by shape.
"""
import json, re, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy import signal

BANDS = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]


def ffmpeg_loudness(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summary = out[out.rfind('Summary:'):]
    grab = lambda key: float(re.search(key + r':\s+(-?[\d.]+|-inf)', summary).group(1))
    return {'I': grab('I'), 'LRA': grab('LRA'), 'TP': grab('Peak')}


def load(path):
    rate, data = wavfile.read(path)
    if data.dtype == np.int32:
        data = data / 2**31
    elif data.dtype == np.int16:
        data = data / 2**15
    if data.ndim == 1:
        data = data[:, None]
    return rate, data.astype(np.float64)


def octave_levels(rate, mono):
    f, p = signal.welch(mono, rate, nperseg=16384)
    levels = []
    for c in BANDS:
        lo, hi = c / 2**0.5, c * 2**0.5
        sel = (f >= lo) & (f < hi)
        levels.append(10 * np.log10(p[sel].sum() + 1e-20))
    return levels


def octave_bands(rate, mono):
    levels = octave_levels(rate, mono)
    ref = levels[BANDS.index(1000)]
    return [round(l - ref, 1) for l in levels]


def spectral_slope(rate, mono):
    """dB per octave from 63 Hz to 8 kHz, by least squares: robust to a single bump or dip, unlike levels re 1 kHz.
    Commercial dance and pop masters fall at roughly 3–5 dB per octave."""
    levels = octave_levels(rate, mono)
    idx = [BANDS.index(b) for b in (63, 125, 250, 500, 1000, 2000, 4000, 8000)]
    x = np.arange(len(idx))
    y = np.array([levels[i] for i in idx])
    return round(float(np.polyfit(x, y, 1)[0]), 2)


def stereo(data):
    if data.shape[1] < 2:
        return None
    l, r = data[:, 0], data[:, 1]
    corr = float(np.corrcoef(l, r)[0, 1])
    side = (l - r) / 2
    mid = (l + r) / 2
    width_db = 10 * np.log10((side**2).mean() / ((mid**2).mean() + 1e-20) + 1e-20)
    # Low end should be mono: side energy below 120 Hz.
    b, a = signal.butter(4, 120, 'low', fs=48000)
    low_side = signal.lfilter(b, a, side)
    low_mid = signal.lfilter(b, a, mid)
    low_width = 10 * np.log10((low_side**2).mean() / ((low_mid**2).mean() + 1e-20) + 1e-20)
    return {'correlation': round(corr, 2), 'side_vs_mid_db': round(width_db, 1), 'low_side_vs_mid_db': round(low_width, 1)}


def main():
    args = sys.argv[1:]
    png = None
    if '--png' in args:
        i = args.index('--png')
        png = args[i + 1]
        args = args[:i] + args[i + 2:]
    report = {}
    for path in args:
        rate, data = load(path)
        mono = data.mean(axis=1)
        loud = ffmpeg_loudness(path)
        report[path] = {
            **loud,
            'PLR': round(loud['TP'] - loud['I'], 1),
            'octaves_rel_1k': dict(zip([str(b) for b in BANDS], octave_bands(rate, mono))),
            'slope_db_per_octave': spectral_slope(rate, mono),
            'stereo': stereo(data),
        }
    print(json.dumps(report, indent=1))
    if png and args:
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
        rate, data = load(args[0])
        mono = data.mean(axis=1)
        fig, axes = plt.subplots(2, 1, figsize=(12, 8))
        f, t, s = signal.spectrogram(mono, rate, nperseg=2048, noverlap=1536)
        axes[0].pcolormesh(t, f, 10 * np.log10(s + 1e-12), shading='auto', vmin=-120, vmax=-30, cmap='magma')
        axes[0].set_yscale('symlog', linthresh=200)
        axes[0].set_ylim(20, 20000)
        axes[0].set_ylabel('Hz')
        axes[0].set_title(args[0])
        n = min(len(mono), rate * 4)
        axes[1].plot(np.arange(n) / rate, data[:n, 0], linewidth=0.4)
        axes[1].set_xlabel('seconds (first 4 s)')
        axes[1].set_ylim(-1, 1)
        fig.tight_layout()
        fig.savefig(png, dpi=80)


if __name__ == '__main__':
    main()
