#!/usr/bin/env python3
"""
The singing voice measured from VocalSet (16 Dec; LEADS 18). VocalSet: Julia Wilkins, Prem Seetharaman, Alison Wahl, Bryan Pardo,
Northwestern University, 2018, CC BY 4.0 (zenodo.org/records/1442513). Twenty professional singers (eleven women, nine men) on the five
vowels. The recordings stay in private/training/vocalset/ (git-ignored); only what is learned from them is kept.

Stage one, the measurement: from the steady sung recordings (long tones straight, forte, pianissimo, messa di voce; slow scales and
arpeggios, loud and soft; and the vibrato long tones for vibrato), frame by frame:
  - the pitch (pYIN), kept where voiced and steady;
  - each harmonic's level up to 8 kHz (the peak of a 4096-point Hann spectrum near k * f0), in dB against the frame's whole;
  - the frame's level, and the noise between the harmonics (1-5 kHz, the median bin) against the harmonics there;
  - in the vibrato tones, the pitch's swing: rate and extent.
Summarised by singer (female, male), vowel, pitch and loudness into docs/feasibility/voice/vocalset.json: the spectral envelope of each
vowel (the harmonics' levels by frequency, in 1/6-octave bands, the median over singers and frames), its slope with loudness, the breath,
and the vibrato. Every singer counts once (their own median first), so no one voice is learned; the envelope is the singers' middle.

  python3 tools/learn-voice.py [--jobs 20]
"""

import argparse
import json
import re
import sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'private' / 'training' / 'vocalset' / 'FULL'
OUT = ROOT / 'docs' / 'feasibility' / 'voice' / 'vocalset.json'
FS = 44100
HOP = 441  # 10 ms
NFFT = 4096
VOWELS = {'a': 'ah', 'e': 'eh', 'i': 'ee', 'o': 'oh', 'u': 'oo'}
# What each recording is: the steady singing to learn the vowels from, and the vibrato tones.
TAKE = [
    ('long_tones', 'straight', 'mf'), ('long_tones', 'forte', 'f'), ('long_tones', 'pp', 'p'), ('long_tones', 'messa', 'messa'),
    ('arpeggios', 'slow_forte', 'f'), ('arpeggios', 'slow_piano', 'p'), ('arpeggios', 'straight', 'mf'),
    ('scales', 'slow_forte', 'f'), ('scales', 'slow_piano', 'p'), ('scales', 'straight', 'mf'),
    ('arpeggios', 'vibrato', 'vib'), ('scales', 'vibrato', 'vib'), ('excerpts', 'vibrato', 'vib'),
]
# Bands for the envelope: 1/6 octave from 100 Hz to 8 kHz.
EDGES = 100 * 2 ** (np.arange(0, 6 * np.log2(8000 / 100) + 1) / 6)
CENTRES = np.sqrt(EDGES[:-1] * EDGES[1:])


def files():
    out = []
    for singer in sorted(DATA.iterdir()):
        if not singer.is_dir():
            continue
        sex = 'f' if singer.name.startswith('female') else 'm'
        for kind, tech, dyn in TAKE:
            d = singer / kind / tech
            if not d.is_dir():
                continue
            for w in sorted(d.glob('*.wav')):
                m = re.search(r'_([aeiou])\.wav$', w.name)
                # (The sung excerpts have no vowel: they are for the vibrato only.)
                if m or dyn == 'vib':
                    out.append((str(w), singer.name, sex, VOWELS[m.group(1)] if m else 'words', kind, dyn))
    return out


def yin(x, fmin=70, fmax=1100, frame=2048, threshold=0.15):
    """Pitch every HOP samples by YIN (de Cheveigne and Kawahara, 2002), with parabolic interpolation; NaN where unvoiced or quiet.
    (librosa's pYIN crashes in numba on this machine, 16 Dec; clean steady singing needs no more than YIN.)"""
    n = 1 + (len(x) - frame) // HOP
    lmin, lmax = int(FS / fmax), int(FS / fmin)
    f0 = np.full(max(0, n), np.nan)
    voiced = np.zeros(max(0, n), dtype=bool)
    loud = 10 * np.log10(np.mean(x ** 2) + 1e-20)
    for i in range(n):
        w = x[i * HOP:i * HOP + frame].astype(np.float64)
        if 10 * np.log10(np.mean(w ** 2) + 1e-20) < loud - 25:
            continue
        # The difference function by FFT: d(t) = r(0) + r_t(0) - 2 r(t), over the first half of the frame.
        half = frame // 2
        a = w[:half]
        spec = np.fft.rfft(w, 2 * frame)
        spec_a = np.fft.rfft(a, 2 * frame)
        r = np.fft.irfft(spec * np.conj(spec_a), 2 * frame)[:half]
        cs = np.concatenate(([0.0], np.cumsum(w ** 2)))
        e0 = cs[half]
        et = cs[np.arange(half) + half] - cs[np.arange(half)]
        d = e0 + et - 2 * r
        d[0] = 0
        cm = np.ones(half)
        run = np.cumsum(d[1:])
        cm[1:] = d[1:] * np.arange(1, half) / np.maximum(run, 1e-20)
        seg = cm[lmin:min(lmax, half - 1)]
        below = np.where(seg < threshold)[0]
        if len(below):
            t = below[0]
            while t + 1 < len(seg) and seg[t + 1] < seg[t]:
                t += 1
        else:
            t = int(np.argmin(seg))
            if seg[t] > 0.3:
                continue
        tau = t + lmin
        if 1 <= tau < half - 1:
            y0, y1, y2 = cm[tau - 1], cm[tau], cm[tau + 1]
            den = y0 - 2 * y1 + y2
            tau = tau + (0.5 * (y0 - y2) / den if abs(den) > 1e-12 else 0)
        f0[i] = FS / tau
        voiced[i] = True
    return f0, voiced


def analyse(item):
    import soundfile as sf
    path, singer, sex, vowel, kind, dyn = item
    x, fs = sf.read(path, dtype='float32')
    if x.ndim > 1:
        x = x.mean(axis=1)
    assert fs == FS
    f0, voiced = yin(x)
    win = np.hanning(NFFT)
    freqs = np.fft.rfftfreq(NFFT, 1 / FS)
    frames = []
    pitch_track = []
    for i, (f, v) in enumerate(zip(f0, voiced)):
        if not v or not np.isfinite(f):
            pitch_track.append(np.nan)
            continue
        pitch_track.append(float(f))
        # Steady: within 30 cents of the frames either side (vibrato tones are kept for the vibrato, not the envelope).
        if i == 0 or i + 1 >= len(f0) or not (np.isfinite(f0[i - 1]) and np.isfinite(f0[i + 1])):
            continue
        if dyn != 'vib' and max(abs(1200 * np.log2(f0[i - 1] / f)), abs(1200 * np.log2(f0[i + 1] / f))) > 30:
            continue
        c = i * HOP
        a = c - NFFT // 2
        if a < 0 or a + NFFT > len(x):
            continue
        seg = x[a:a + NFFT] * win
        mag = np.abs(np.fft.rfft(seg))
        power = mag ** 2
        total = power.sum()
        if total <= 0:
            continue
        level = 10 * np.log10(np.mean(seg ** 2) + 1e-20)
        bin_hz = FS / NFFT
        harmonics = []
        k = 1
        while k * f <= 8000 and k <= 80:
            centre = k * f / bin_hz
            lo, hi = int(max(1, np.floor(centre - 0.03 * centre - 2))), int(np.ceil(centre + 0.03 * centre + 2))
            band = power[lo:hi + 1]
            # The harmonic's energy: its peak and the bins either side (a Hann window spreads it over three).
            p = int(lo + np.argmax(band))
            e = power[max(0, p - 1):p + 2].sum()
            harmonics.append((k * f, 10 * np.log10(e / total + 1e-20)))
            k += 1
        # The noise between the harmonics, 1-5 kHz: the median bin there against the harmonics' mean bin.
        sel = (freqs > 1000) & (freqs < 5000)
        if f > 120:
            idx = np.where(sel)[0]
            phase = (freqs[idx] / f) % 1
            between = idx[(phase > 0.35) & (phase < 0.65)]
            near = idx[(phase < 0.08) | (phase > 0.92)]
            hnr = 10 * np.log10(np.mean(power[near]) / (np.median(power[between]) + 1e-20) + 1e-20) if len(between) and len(near) else None
        else:
            hnr = None
        frames.append({'f0': float(f), 'level': float(level), 'h': harmonics, 'hnr': None if hnr is None else float(hnr)})
    return {'path': path, 'singer': singer, 'sex': sex, 'vowel': vowel, 'kind': kind, 'dyn': dyn, 'frames': frames, 'pitch': pitch_track}


def vibrato(pitch):
    """Rate (Hz) and extent (cents, half the swing) on the steady stretches of a vibrato recording: windows of 0.8 s whose pitch, its
    straight-line trend taken out, stays within 250 cents and swings at 4-8 Hz. The median over the windows (None if too few)."""
    p = np.array(pitch, dtype=float)
    win = 80
    out = []
    for a in range(0, len(p) - win, win // 2):
        seg = p[a:a + win]
        if not np.all(np.isfinite(seg)):
            continue
        c = 1200 * np.log2(seg / np.median(seg))
        t = np.arange(win)
        c = c - np.polyval(np.polyfit(t, c, 1), t)
        if np.ptp(c) > 500:
            continue
        spec = np.abs(np.fft.rfft(c * np.hanning(win), 1024))
        hz = np.fft.rfftfreq(1024, HOP / FS)
        band = (hz >= 4) & (hz <= 8)
        whole = (hz > 0.5) & (hz < 20)
        if spec[band].max() < 0.5 * spec[whole].max() or spec[band].max() <= 0:
            continue
        # Most of the swing in the vibrato's own band.
        if np.sum(spec[band] ** 2) < 0.5 * np.sum(spec[whole] ** 2):
            continue
        out.append((float(hz[band][np.argmax(spec[band])]), float(np.sqrt(2) * np.std(c))))
    if len(out) < 3:
        return None
    rates, ext = zip(*out)
    return {'rate': float(np.median(rates)), 'extent': float(np.median(ext))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--jobs', type=int, default=20)
    ap.add_argument('--limit', type=int, default=0)
    args = ap.parse_args()
    items = files()
    if args.limit:
        items = items[:: max(1, len(items) // args.limit)]
    print(f'{len(items)} recordings', file=sys.stderr)
    results = []
    with ProcessPoolExecutor(args.jobs) as ex:
        for n, r in enumerate(ex.map(analyse, items, chunksize=2)):
            results.append(r)
            if n % 100 == 0:
                print(f'  {n}/{len(items)}', file=sys.stderr)

    # The envelope: each harmonic's level into its band, by singer, sex, vowel, loudness and pitch; each singer's median first.
    def pitch_band(sex, f0):
        midi = 69 + 12 * np.log2(f0 / 440)
        lo = 48 if sex == 'm' else 60  # the octave above C3 (men) or C4 (women) is "mid"
        return 'low' if midi < lo else 'mid' if midi < lo + 12 else 'high'

    per = defaultdict(lambda: defaultdict(list))  # key -> singer -> [frames' band vectors]
    slope = defaultdict(lambda: defaultdict(list))
    breath = defaultdict(lambda: defaultdict(list))
    vib = defaultdict(list)
    f0s = defaultdict(list)
    for r in results:
        if r['dyn'] == 'vib':
            # (On the steady stretches: a scale's or arpeggio's notes move.)
            v = vibrato(r['pitch'])
            if v:
                vib[r['sex']].append({**v, 'singer': r['singer']})
            continue
        dyn = r['dyn'] if r['dyn'] != 'messa' else None
        for fr in r['frames']:
            if not fr['h']:
                continue
            vec = np.full(len(CENTRES), np.nan)
            sums = defaultdict(list)
            for hz, db in fr['h']:
                b = np.searchsorted(EDGES, hz) - 1
                if 0 <= b < len(CENTRES):
                    sums[b].append(db)
            for b, v in sums.items():
                vec[b] = 10 * np.log10(np.sum(10 ** (np.array(v) / 10)) / len(v))
            pb = pitch_band(r['sex'], fr['f0'])
            for d in ([dyn] if dyn else []) + ['all']:
                per[(r['sex'], r['vowel'], d, pb)][r['singer']].append(vec)
            # The slope: the harmonics above 2 kHz against those below 1 kHz, against the frame's level.
            hi = [10 ** (db / 10) for hz, db in fr['h'] if hz > 2000]
            lo = [10 ** (db / 10) for hz, db in fr['h'] if hz < 1000]
            if hi and lo:
                slope[(r['sex'], r['vowel'], dyn or 'messa')][r['singer']].append((fr['level'], 10 * np.log10(sum(hi) / sum(lo))))
            if fr['hnr'] is not None:
                breath[(r['sex'], dyn or 'messa')][r['singer']].append(fr['hnr'])
            f0s[(r['sex'], r['vowel'])].append(fr['f0'])

    envelopes = {}
    for key, singers in per.items():
        meds = []
        for s, vecs in singers.items():
            if len(vecs) < 10:
                continue
            meds.append(np.nanmedian(np.array(vecs), axis=0))
        if len(meds) < 3:
            continue
        m = np.nanmedian(np.array(meds), axis=0)
        envelopes['/'.join(key)] = {'singers': len(meds), 'db': [None if not np.isfinite(v) else round(float(v), 2) for v in m]}
    slopes = {}
    for key, singers in slope.items():
        per_singer = [float(np.median([s for _, s in v])) for v in singers.values() if len(v) >= 10]
        levels = [float(np.median([l for l, _ in v])) for v in singers.values() if len(v) >= 10]
        if per_singer:
            slopes['/'.join(key)] = {'singers': len(per_singer), 'slope_db': round(float(np.median(per_singer)), 2), 'level_db': round(float(np.median(levels)), 2)}
    breaths = {}
    for key, singers in breath.items():
        per_singer = [float(np.median(v)) for v in singers.values() if len(v) >= 10]
        if per_singer:
            breaths['/'.join(key)] = {'singers': len(per_singer), 'hnr_db': round(float(np.median(per_singer)), 2)}
    vibratos = {}
    for sex, vs in vib.items():
        by = defaultdict(list)
        for v in vs:
            by[v['singer']].append(v)
        rates = [float(np.median([v['rate'] for v in x])) for x in by.values()]
        ext = [float(np.median([v['extent'] for v in x])) for x in by.values()]
        vibratos[sex] = {'singers': len(by), 'rate_hz': round(float(np.median(rates)), 2), 'rate_range': [round(min(rates), 2), round(max(rates), 2)], 'extent_cents': round(float(np.median(ext)), 1), 'extent_range': [round(min(ext), 1), round(max(ext), 1)]}
    ranges = {'/'.join(k): [round(float(np.percentile(v, 5)), 1), round(float(np.percentile(v, 95)), 1)] for k, v in f0s.items()}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        'source': 'VocalSet 1.1 (Wilkins, Seetharaman, Wahl, Pardo; Northwestern University, 2018; CC BY 4.0; zenodo.org/records/1442513)',
        'recordings': len(results), 'bands_hz': [round(float(c), 1) for c in CENTRES],
        'envelopes': envelopes, 'slopes': slopes, 'breath': breaths, 'vibrato': vibratos, 'f0_range_hz': ranges,
    }, indent=1))
    print(f'written {OUT.relative_to(ROOT)}: {len(envelopes)} envelopes', file=sys.stderr)


if __name__ == '__main__':
    main()
