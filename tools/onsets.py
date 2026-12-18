"""
How a sung phrase begins (18 Dec, the author on round eight: "a big 'boop' sound right at the start of the phrase and that immediately hears
as trumpet or trombone… the first hit is like a trumpet burp"). For each phrase start (voiced after at least 0.3 s unvoiced, held at least
0.4 s), frame by frame (32 kHz, 20 ms frames every 10 ms) over its first 300 ms, against the phrase's body (200-400 ms in):
  - level, dB
  - brightness: the spectral centroid, Hz, below 8 kHz
  - low: the share under 400 Hz, dB (a "boop" is low and round)
  - pitch: cents against the body's median (Vocadito's annotation; ours by learn-voice.py's YIN, 32 ms frames): a lip-like bend up into
    the note is a brass player's
Medians over the phrase starts of each group, printed as a contour: 0-20 ms, 20-40, ... to 300.

Voicing: Vocadito's own pitch annotations (its F0 csv); otherwise (our dry exports, silent between phrases) the level within 35 dB.
Usage: python3 -I tools/onsets.py name=glob [name=glob ...]
"""
import glob
import importlib.util
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly


ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('lv', ROOT / 'tools' / 'learn-voice.py')
lv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lv)

FS = 32000
HOP = 320
WIN = 640
POINTS = list(range(0, 30, 2))  # frames (10 ms) after the start: 0, 20 ms, ... 280


def load(path):
    x, fs = sf.read(path, always_2d=True)
    x = x.mean(axis=1)
    g = np.gcd(int(fs), FS)
    return resample_poly(x, FS // g, int(fs) // g)


def voicing(path, x):
    """Voiced or not, and the pitch (Hz, NaN where none), a frame every 10 ms."""
    n = len(x) // HOP
    t = np.arange(n) * HOP / FS
    p = Path(path)
    f0 = p.parent.parent / 'Annotations' / 'F0' / (p.stem + '_f0.csv')
    if f0.exists():
        d = np.loadtxt(f0, delimiter=',')
        hz = np.interp(t, d[:, 0], d[:, 1])
        hz[hz <= 0] = np.nan
        return np.interp(t, d[:, 0], (d[:, 1] > 0).astype(float)) > 0.5, hz
    y = resample_poly(x, lv.FS, FS) if lv.FS != FS else x
    f, _ = lv.yin(y, frame=1024)
    ft = (np.arange(len(f)) * lv.HOP + 512) / lv.FS
    hz = np.interp(t, ft, np.nan_to_num(f, nan=0.0)) if len(f) else np.zeros(n)
    hz[hz <= 0] = np.nan
    # (Ours: voiced where the level is within 35 dB of the loud frames; our exports are dry, with silence between phrases.)
    e = np.array([np.sqrt(np.mean(x[i * HOP:i * HOP + WIN] ** 2)) for i in range(n)])
    ref = np.percentile(e[e > 0], 90)
    return e > ref * 10 ** (-35 / 20), hz


def frames(x, i):
    seg = x[i * HOP:i * HOP + WIN]
    if len(seg) < WIN:
        return None
    sp = np.abs(np.fft.rfft(seg * np.hanning(WIN))) ** 2
    f = np.fft.rfftfreq(WIN, 1 / FS)
    tot = sp[f < 8000].sum() + 1e-20
    return 10 * np.log10(np.mean(seg ** 2) + 1e-20), (sp[f < 8000] * f[f < 8000]).sum() / tot, 10 * np.log10(sp[f < 400].sum() / tot + 1e-12)


def starts(path):
    x = load(path)
    v, hz = voicing(path, x)
    out = []
    for i in range(30, len(v) - 45):
        if v[i] and not v[i - 30:i].any() and v[i:i + 40].mean() > 0.9:
            body = [frames(x, k) for k in range(i + 20, i + 40)]
            body = np.median(np.array([b for b in body if b]), axis=0)
            pb = np.nanmedian(hz[i + 20:i + 40]) if np.isfinite(hz[i + 20:i + 40]).any() else np.nan
            row = []
            for k in POINTS:
                fr = frames(x, i + k)
                # (Cents from the frame's centre, 10 ms in: a 20 ms frame.)
                c = 1200 * np.log2(hz[i + k + 1] / pb) if np.isfinite(hz[i + k + 1]) and np.isfinite(pb) else np.nan
                row.append([fr[0] - body[0], fr[1] - body[1], fr[2] - body[2], c])
            out.append(row)
    return out


def main():
    for arg in sys.argv[1:]:
        name, pattern = arg.split('=', 1)
        rows = []
        for path in sorted(glob.glob(pattern)):
            rows += starts(path)
        if not rows:
            print(f'{name}: no phrase starts')
            continue
        r = np.nanmedian(np.array(rows), axis=0)
        print(f'{name} ({len(rows)} phrase starts), against the body (200-400 ms), at ' + ' '.join(f'{10 * k:>4}' for k in POINTS) + ' ms')
        print('  level dB    ' + ' '.join(f'{v:+4.0f}' for v in r[:, 0]))
        print('  centroid Hz ' + ' '.join(f'{v:+4.0f}' for v in r[:, 1]))
        print('  under 400 dB' + ' '.join(f'{v:+4.0f}' for v in r[:, 2]))
        print('  pitch cents ' + ' '.join(f'{v:+4.0f}' for v in r[:, 3]))


if __name__ == '__main__':
    main()
