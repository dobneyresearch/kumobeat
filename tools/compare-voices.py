"""
Singing voices compared (17 Dec, the author: "look at non-classical singing voices. Classical tends to want to sound like an instrument.
Non-classical holds more of a natural voice… compare them to the VocalSet classical voices to understand the gap"; the voice heard as
"horn/trumpet and 'in a pipe'").

Groups of recordings, each measured the same way, frame by frame (32 kHz, 64 ms frames every 10 ms, voiced frames only, pitch by
learn-voice.py's YIN), a median over each recording, then over the group:
  - tilt: the harmonics' fall, dB an octave, 300 Hz to 4 kHz (a line through them)
  - fundamental: the first harmonic's share of the whole, dB
  - presence: the share of 2-4 kHz, dB
  - ripple: how far the harmonics stand above and below a smooth (one-octave) line through them, 300 Hz to 3.5 kHz, dB rms: sharp,
    narrow resonances (a horn, a pipe) make it large; a broad, even envelope small
  - widths: the first three resonances' bandwidths (Hz), from a 12-pole LPC at 11.025 kHz on steady frames (medians; F1 F2 F3)
  - hnr: harmonics over the noise between them, 1-5 kHz (as learn-voice.py)
  - movement: how fast the second resonance moves, Hz a second (median over neighbouring frames, both voiced): stillness is a pipe's
  - bloom: how much brighter the voice gets as it gets louder within a recording (Hz of spectral centroid a dB of level, a line)
  - steadiness: the level's wobble at 3.5-8 Hz (dB rms, as in the lab)

Usage: python3 -I tools/compare-voices.py out.json name=glob [name=glob ...]   (globs relative to the working directory)
Optional per group, after a colon: the pitch range to keep, Hz (name=glob:80-330).
"""
import glob
import importlib.util
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('lv', ROOT / 'tools' / 'learn-voice.py')
lv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lv)

FS = 32000
NFFT = 2048
HOP = 320


def load(path):
    x, fs = sf.read(path, always_2d=True)
    x = x.mean(axis=1)
    g = np.gcd(int(fs), FS)
    return resample_poly(x, FS // g, int(fs) // g)


def lpc_widths(frame):
    """Bandwidths of the first three resonances (12-pole LPC, autocorrelation, at 11.025 kHz)."""
    y = resample_poly(frame, 441, 1280)
    y = np.append(y[0], y[1:] - 0.97 * y[:-1]) * np.hamming(len(y))
    p = 12
    r = np.correlate(y, y, 'full')[len(y) - 1:len(y) + p]
    if r[0] <= 0:
        return None
    a = np.zeros(p + 1)
    a[0] = 1
    e = r[0]
    for i in range(1, p + 1):
        k = -(r[i] + a[1:i] @ r[i - 1:0:-1]) / e
        a[1:i + 1] = a[1:i + 1] + k * np.append(a[i - 1:0:-1], 1)
        e *= 1 - k * k
        if e <= 0:
            return None
    roots = [z for z in np.roots(a) if z.imag > 0]
    out = []
    for z in roots:
        f = np.angle(z) * 11025 / (2 * np.pi)
        bw = -np.log(abs(z)) * 11025 / np.pi
        if 200 < f < 3800 and bw < 700:
            out.append((f, bw))
    out.sort()
    return out[:3] if len(out) >= 3 else None


def analyse(args):
    path, lo, hi = args
    try:
        x = load(path)
    except Exception as e:  # noqa: BLE001
        return {'path': path, 'error': str(e)}
    if len(x) < FS:
        return {'path': path, 'error': 'short'}
    x = x / (np.max(np.abs(x)) + 1e-12)
    f0, voiced = lv.yin(resample_poly(x, 441, 320), fmin=70, fmax=1100)[:2]
    # learn-voice's YIN runs at 44.1 kHz with a 10 ms hop: the same frame times here.
    win = np.hanning(NFFT)
    freqs = np.fft.rfftfreq(NFFT, 1 / FS)
    rows = []
    levels = []
    for i in range(len(f0)):
        f = f0[i]
        c = i * HOP + 743  # (the middle of YIN's 2048-sample frame at 44.1 kHz)
        a = c - NFFT // 2
        if a < 0 or a + NFFT > len(x):
            levels.append(np.nan)
            continue
        seg = x[a:a + NFFT]
        level = 10 * np.log10(np.mean(seg ** 2) + 1e-20)
        levels.append(level)
        if not voiced[i] or not np.isfinite(f) or not (lo <= f <= hi):
            rows.append(None)
            continue
        p = np.abs(np.fft.rfft(seg * win)) ** 2
        total = p.sum()
        if total <= 0:
            rows.append(None)
            continue
        bin_hz = FS / NFFT
        hs = []
        k = 1
        while k * f <= 5000:
            centre = k * f / bin_hz
            lo_b, hi_b = int(max(1, np.floor(centre - 0.03 * centre - 2))), int(np.ceil(centre + 0.03 * centre + 2))
            band = p[lo_b:hi_b + 1]
            q = int(lo_b + np.argmax(band))
            hs.append((k * f, 10 * np.log10(p[max(0, q - 1):q + 2].sum() / total + 1e-20)))
            k += 1
        hz = np.array([h[0] for h in hs])
        db = np.array([h[1] for h in hs])
        row = {'f0': float(f), 'level': level, 'fundamental': float(db[0])}
        m = (hz >= 300) & (hz <= 4000)
        if m.sum() >= 4:
            row['tilt'] = float(np.polyfit(np.log2(hz[m]), db[m], 1)[0])
        row['presence'] = float(10 * np.log10(sum(10 ** (d / 10) for h, d in hs if 2000 <= h <= 4000) + 1e-20))
        m = (hz >= 300) & (hz <= 3500)
        if m.sum() >= 6:
            lh = np.log2(hz[m])
            smooth = np.array([np.mean(db[m][np.abs(lh - v) <= 0.5]) for v in lh])
            row['ripple'] = float(np.sqrt(np.mean((db[m] - smooth) ** 2)))
        row['centroid'] = float(np.sum(freqs * p) / total)
        sel = (freqs > 1000) & (freqs < 5000)
        idx = np.where(sel)[0]
        ph = (freqs[idx] / f) % 1
        between = idx[(ph > 0.35) & (ph < 0.65)]
        near = idx[(ph < 0.08) | (ph > 0.92)]
        if len(between) and len(near):
            row['hnr'] = float(10 * np.log10(np.mean(p[near]) / (np.median(p[between]) + 1e-20) + 1e-20))
        w = lpc_widths(seg)
        if w:
            row['F'] = [w[0][0], w[1][0], w[2][0]]
            row['widths'] = [w[0][1], w[1][1], w[2][1]]
        rows.append(row)
    frames = [r for r in rows if r]
    top = np.nanpercentile([r['level'] for r in frames], 90) if frames else 0
    # The singing, not the quiet ends: voiced frames within 20 dB of the recording's loud.
    frames = [r for r in frames if r['level'] > top - 20]
    if len(frames) < 30:
        return {'path': path, 'error': f'{len(frames)} frames'}
    out = {'path': path, 'frames': len(frames), 'f0': float(np.median([r['f0'] for r in frames]))}
    for key in ('tilt', 'fundamental', 'presence', 'ripple', 'hnr'):
        v = [r[key] for r in frames if key in r]
        out[key] = float(np.median(v)) if v else None
    ws = [r['widths'] for r in frames if 'widths' in r]
    out['widths'] = [float(np.median([w[j] for w in ws])) for j in range(3)] if ws else None
    # Movement: the second resonance between neighbouring frames (10 ms apart), both voiced and loud.
    moves = []
    for a, b in zip(rows, rows[1:]):
        if a and b and 'F' in a and 'F' in b and a['level'] > top - 20 and b['level'] > top - 20:
            moves.append(abs(b['F'][1] - a['F'][1]) / 0.01)
    out['movement'] = float(np.median(moves)) if moves else None
    lv_ = np.array([r['level'] for r in frames])
    ce = np.array([r['centroid'] for r in frames])
    out['bloom'] = float(np.polyfit(lv_, ce, 1)[0]) if np.ptp(lv_) > 3 else None
    # Steadiness: the level's wobble at 3.5-8 Hz over 1.28 s windows where the voice is loud throughout.
    L = np.array(levels)
    wob = []
    for s in range(0, len(L) - 128, 64):
        seg = L[s:s + 128]
        if np.any(~np.isfinite(seg)) or seg.min() < top - 12:
            continue
        X = np.fft.rfft(seg - seg.mean())
        fq = np.fft.rfftfreq(128, 0.01)
        band = (fq >= 3.5) & (fq <= 8)
        wob.append(np.sqrt(2 * np.sum(np.abs(X[band]) ** 2)) / 128)
    out['steadiness'] = float(np.median(wob)) if wob else None
    return out


def main():
    out_path = sys.argv[1]
    groups = {}
    for arg in sys.argv[2:]:
        name, rest = arg.split('=', 1)
        pattern, _, rng = rest.partition(':')
        lo, hi = (float(v) for v in rng.split('-')) if rng else (70.0, 1100.0)
        groups[name] = (sorted(glob.glob(pattern, recursive=True)), lo, hi)
    jobs = [(p, lo, hi) for files, lo, hi in groups.values() for p in files]
    with ProcessPoolExecutor() as pool:
        results = dict(zip([j[0] for j in jobs], pool.map(analyse, jobs)))
    report = {}
    keys = ('f0', 'tilt', 'fundamental', 'presence', 'ripple', 'hnr', 'movement', 'bloom', 'steadiness')
    print(f"{'group':22} {'n':>3} " + ' '.join(f'{k:>11}' for k in keys) + '   widths F1/F2/F3')
    for name, (files, _, _) in groups.items():
        rs = [results[p] for p in files if 'error' not in results[p]]
        bad = [results[p] for p in files if 'error' in results[p]]
        med = {k: (float(np.median([r[k] for r in rs if r.get(k) is not None])) if any(r.get(k) is not None for r in rs) else None) for k in keys}
        ws = [r['widths'] for r in rs if r.get('widths')]
        med['widths'] = [float(np.median([w[j] for w in ws])) for j in range(3)] if ws else None
        report[name] = {'recordings': len(rs), 'skipped': len(bad), 'median': med, 'each': rs}
        cell = lambda v: f'{v:11.1f}' if v is not None else f"{'-':>11}"
        print(f'{name:22} {len(rs):3d} ' + ' '.join(cell(med[k]) for k in keys) + '   ' + ('/'.join(f'{w:.0f}' for w in med['widths']) if med['widths'] else '-'))
    Path(out_path).write_text(json.dumps(report, indent=1))


if __name__ == '__main__':
    main()
