#!/usr/bin/env python3
"""
The synthesised voice's resonances fitted to VocalSet's (16 Dec; LEADS 18). Reads docs/feasibility/voice/vocalset.json (tools/learn-voice.py)
and models the voice's spectrum as src/sound/instruments/voice.ts makes it: the throat's buzz (two periodic waves, harmonics falling as
1/k^1.7 and 1/k^1.05, each normalised to its peak as Web Audio does, mixed by how full the note is), five resonances in a cascade (Web Audio
lowpass biquads, Q in dB), and the lift above them (a high shelf). For each singer (women, men) and vowel, the five resonances' frequencies
and sharpness are fitted to the measured envelope over the singers' middle octave; their low and high octaves are held back to test it.
Writes src/sound/instruments/voice-learned.ts (the tables) and docs/feasibility/voice/fit.json (the errors before and after).

  python3 tools/fit-voice.py
"""

import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / 'docs' / 'feasibility' / 'voice' / 'vocalset.json').read_text())
FS = 48000
CENTRES = np.array(DATA['bands_hz'])
EDGES = np.concatenate(([CENTRES[0] / 2 ** (1 / 12)], np.sqrt(CENTRES[:-1] * CENTRES[1:]), [CENTRES[-1] * 2 ** (1 / 12)]))
USE = (CENTRES >= 150) & (CENTRES <= 6500)

# The hand-set table in voice.ts (a woman's; a man's is it scaled by 0.84), and the fourth and fifth as voiceSource adds them.
HAND = {'oo': [330, 760, 2600], 'oh': [460, 850, 2800], 'ah': [780, 1180, 2850], 'eh': [560, 1750, 2550], 'ee': [290, 2150, 2950]}
WIDTHS = [80, 100, 140]


def wave(tilt, n=48):
    k = np.arange(1, n)
    amp = 1 / k ** tilt
    t = np.linspace(0, 2 * np.pi, 4096, endpoint=False)
    peak = np.max(np.abs(np.sin(np.outer(t, k)) @ amp))
    return amp / peak


SOFT, FULL = wave(1.7), wave(1.05)


def lowpass(f, qdb, freqs):
    w0 = 2 * np.pi * f / FS
    alpha = np.sin(w0) / (2 * 10 ** (qdb / 20))
    cos = np.cos(w0)
    b = np.array([(1 - cos) / 2, 1 - cos, (1 - cos) / 2])
    a = np.array([1 + alpha, -2 * cos, 1 - alpha])
    return response(b, a, freqs)


def highshelf(f, gain, freqs):
    A = 10 ** (gain / 40)
    w0 = 2 * np.pi * f / FS
    alpha = np.sin(w0) / 2 * np.sqrt(2)
    cos = np.cos(w0)
    sq = 2 * np.sqrt(A) * alpha
    b = np.array([A * ((A + 1) + (A - 1) * cos + sq), -2 * A * ((A - 1) + (A + 1) * cos), A * ((A + 1) + (A - 1) * cos - sq)])
    a = np.array([(A + 1) - (A - 1) * cos + sq, 2 * ((A - 1) - (A + 1) * cos), (A + 1) - (A - 1) * cos - sq])
    return response(b, a, freqs)


def response(b, a, freqs):
    z = np.exp(-1j * 2 * np.pi * freqs / FS)
    return np.abs((b[0] + b[1] * z + b[2] * z ** 2) / (a[0] + a[1] * z + a[2] * z ** 2))


def bands(f0, formants, air, full, soft_wave=None, full_wave=None):
    """The voice's harmonics into the measuring bands, dB against the whole (as learn-voice.py measures a recording)."""
    k = np.arange(1, 48)
    hz = k * f0
    keep = hz <= 8000
    hz, k = hz[keep], k[keep]
    sw = SOFT if soft_wave is None else soft_wave
    fw = FULL if full_wave is None else full_wave
    amp = (1 - full) * sw[:len(k)] + full * fw[:len(k)]
    for f, q in formants:
        amp = amp * lowpass(f, q, hz)
    amp = amp * highshelf(3200, air, hz)
    p = amp ** 2
    p = p / p.sum()
    vec = np.full(len(CENTRES), np.nan)
    idx = np.searchsorted(EDGES, hz) - 1
    for b in np.unique(idx):
        if 0 <= b < len(CENTRES):
            vec[b] = 10 * np.log10(np.mean(p[idx == b]))
    return vec


def rules(table, f0, size=1.0):
    """voice.ts's formantsFor: the first formant rises with a high note, the second and third keep clear above it."""
    f1 = max(table[0][0] * size, f0 * 1.08)
    f2 = max(table[1][0] * size, f1 * 1.35)
    f3 = max(table[2][0] * size, f2 * 1.3)
    out = [(f1, table[0][1]), (f2, table[1][1]), (f3, table[2][1])]
    if len(table) > 3:
        f4 = max(table[3][0] * size, f3 * 1.12)
        f5 = max(table[4][0] * size, f4 * 1.15)
        out += [(f4, table[3][1]), (f5, table[4][1])]
    return out


def hand_table(vowel, f0):
    """The hand-set voice as it plays now (with the fourth and fifth of 16 Dec): Q from the widths."""
    fs = HAND[vowel]
    t = []
    for i, f in enumerate(fs):
        t.append((f, min(14, 20 * np.log10(f / (WIDTHS[i] * (1 + f0 / 1000))))))
    t.append((3500, min(12, 20 * np.log10(3500 / (220 * (1 + f0 / 1000))))))
    t.append((4500, min(10, 20 * np.log10(4500 / (320 * (1 + f0 / 1000))))))
    return t


PITCH = {'f': {'low': (200, 255), 'mid': (262, 520), 'high': (525, 800)}, 'm': {'low': (100, 128), 'mid': (131, 260), 'high': (262, 500)}}
FULL_AT = 0.73  # the mix at velocity 0.8, neutral colour


def model(sex, vowel, pb, table, air, size):
    lo, hi = PITCH[sex][pb]
    f0s = np.geomspace(lo, hi, 7)
    return np.nanmedian(np.array([bands(f0, rules(table(f0), f0, size), air, FULL_AT) for f0 in f0s]), axis=0)


def error(a, b):
    m = USE & np.isfinite(a) & np.isfinite(b)
    # Weighted by how much is there: within 30 dB of the strongest band counts fully, deeper bands less.
    top = np.nanmax(b[m])
    w = np.clip(1 - (top - b[m] - 30) / 20, 0.2, 1)
    return float(np.sum(w * np.abs(a[m] - b[m])) / np.sum(w))


def target(sex, vowel, pb):
    e = DATA['envelopes'].get(f'{sex}/{vowel}/all/{pb}')
    return None if e is None else np.array([np.nan if v is None else v for v in e['db']])


# How full the buzz is (voice.ts: 0.25 + 0.6 velocity at a neutral colour), loud, middling and soft.
FULLNESS = {'f': 0.82, 'mf': 0.73, 'p': 0.55}
F45 = [(3100, 4300), (4000, 5600)]


def main():
    out, report, tilts = {}, {}, {}
    for sex in ['f', 'm']:
        size = 1.0 if sex == 'f' else 0.84
        vowels = [v for v in HAND if target(sex, v, 'mid') is not None]
        goals = {(v, d): target(sex, v, 'mid') if d == 'mf' else (DATA['envelopes'].get(f'{sex}/{v}/{d}/mid')) for v in vowels for d in FULLNESS}
        goals = {k: (np.array([np.nan if x is None else x for x in g['db']]) if isinstance(g, dict) else g) for k, g in goals.items()}
        lo_b, hi_b, x0 = [], [], []
        for v in vowels:
            ref = [f * size for f in HAND[v]] + [3500 * size, 4500 * size]
            for i, f in enumerate(ref):
                lo_b.append(np.log((F45[i - 3][0] * size) if i >= 3 else f * 0.75))
                hi_b.append(np.log((F45[i - 3][1] * size) if i >= 3 else f * 1.33))
                x0.append(np.log(f))
            lo_b += [1] * 5; hi_b += [16] * 5; x0 += [10, 11, 10, 10, 8]
            lo_b.append(0); hi_b.append(18); x0.append(9)
        lo_b += [1.0, 0.5]; hi_b += [2.6, 1.6]; x0 += [1.7, 1.05]
        x0 = np.clip(x0, np.array(lo_b) + 1e-6, np.array(hi_b) - 1e-6)
        f0s = np.geomspace(*PITCH[sex]['mid'], 7)

        def tables(x):
            per = {}
            for j, v in enumerate(vowels):
                y = x[11 * j:11 * j + 11]
                per[v] = ([(float(np.exp(y[i])), float(y[5 + i])) for i in range(5)], float(y[10]))
            return per, float(x[-2]), float(x[-1])

        def predict(x, pb='mid', dyn=None):
            per, ts, tf = tables(x)
            sw, fw = wave(ts), wave(tf)
            f0g = np.geomspace(*PITCH[sex][pb], 7)
            res = {}
            for v in vowels:
                tab, air = per[v]
                for d in ([dyn] if dyn else FULLNESS):
                    res[(v, d)] = np.nanmedian(np.array([bands(f0, rules(tab, f0, 1.0), air, FULLNESS[d], sw, fw) for f0 in f0g]), axis=0)
            return res

        def residuals(x):
            pred = predict(x)
            r = []
            for k, g in goals.items():
                if g is None:
                    continue
                m = USE & np.isfinite(g) & np.isfinite(pred[k])
                top = np.nanmax(g[USE])
                w = np.clip(1 - (top - g - 30) / 20, 0.2, 1)
                d = np.where(m, np.sqrt(w) * (pred[k] - g), 0.0)
                r.append(d[USE])
            return np.concatenate(r)

        fit = least_squares(residuals, x0, bounds=(lo_b, hi_b), x_scale='jac', max_nfev=400)
        per, ts, tf = tables(fit.x)
        tilts[sex] = {'soft': round(ts, 3), 'full': round(tf, 3)}
        print(f'{sex}: the buzz falls as 1/k^{ts:.2f} soft, 1/k^{tf:.2f} full (was 1.70, 1.05)')
        for v in vowels:
            tab, air = per[v]
            out.setdefault(sex, {})[v] = {'formants': [[round(f), round(q, 2)] for f, q in tab], 'air': round(air, 2)}
            row = {}
            for pb in PITCH[sex]:
                for d in FULLNESS:
                    g = target(sex, v, pb) if d == 'mf' else DATA['envelopes'].get(f'{sex}/{v}/{d}/{pb}')
                    if isinstance(g, dict):
                        g = np.array([np.nan if x is None else x for x in g['db']])
                    if g is None:
                        continue
                    before = error(np.nanmedian(np.array([bands(f0, rules(hand_table(v, f0), f0, size), 11, FULLNESS[d]) for f0 in np.geomspace(*PITCH[sex][pb], 7)]), axis=0), g)
                    after = error(predict(fit.x, pb, d)[(v, d)], g)
                    row[f'{pb}/{d}'] = [round(before, 2), round(after, 2)]
            report[f'{sex}/{v}'] = row
            mids = [row[k] for k in row if k.startswith('mid/')]
            held = [row[k] for k in row if not k.startswith('mid/')]
            print(f'  {v}: mean dB error, fitted (mid) {np.mean([b for b, _ in mids]):.1f} -> {np.mean([a for _, a in mids]):.1f}; held out (low, high) {np.mean([b for b, _ in held]):.1f} -> {np.mean([a for _, a in held]):.1f}   ' + ' '.join(f'{f}/{q}' for f, q in out[sex][v]['formants']) + f' air {out[sex][v]["air"]}')
    (ROOT / 'docs' / 'feasibility' / 'voice' / 'fit.json').write_text(json.dumps({'tables': out, 'tilts': tilts, 'errors': report}, indent=1))
    ts = ['// Generated by tools/fit-voice.py from VocalSet (Wilkins, Seetharaman, Wahl, Pardo; Northwestern University, 2018; CC BY 4.0;',
          '// zenodo.org/records/1442513): the five resonances of each vowel, [Hz, Q in dB], for a woman (`f`) and a man (`m`), fitted to the',
          "// singers' middle octave with the lift above them (dB), and the buzz's fall (1/k^tilt) soft and full. Don't edit: run the tool (LEADS 18).",
          "import type { Vowel } from '../../core/inflection.ts';",
          '',
          "export const LEARNED_VOWELS: Record<'f' | 'm', Record<Exclude<Vowel, 'mm'>, { formants: [number, number][]; air: number }>> = " + json.dumps(out, indent=2).replace('"', "'") + ';',
          '',
          "export const LEARNED_TILTS: Record<'f' | 'm', { soft: number; full: number }> = " + json.dumps(tilts).replace('"', "'") + ';',
          '']
    (ROOT / 'src' / 'sound' / 'instruments' / 'voice-learned.ts').write_text('\n'.join(ts))


if __name__ == '__main__':
    main()
