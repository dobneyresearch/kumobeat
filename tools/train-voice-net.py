#!/usr/bin/env python3
"""
A learned singing voice (LEADS 18, stage 2): the small network the learned instruments play (tools/train-timbre-net.py), taught by
VocalSet's singers, with two more controls: the vowel (ah, eh, ee, oh, oo; a mix of them between two, as a mouth moves) and how loud the
singer is (pp 0, straight 0.5, forte 1). One network for the women, one for the men, each from all of that sex's singers: the latents
take up what differs between them, and are played as a slow wander, so no one singer is the voice. One singer of each sex is held out
to see it generalise.

Learned from the long tones (straight, forte, pp) and the slow scales and arpeggios: each file holds several notes, split here by the pitch (YIN, as
tools/learn-voice.py has it). Recordings stay in private/training/vocalset/ (git-ignored); only the network is written.

  python3 -I tools/train-voice-net.py f public/models/voice-f-net.json [--epochs N] [--jobs N]
"""

import importlib.util
import json
import sys
import wave
from multiprocessing import Pool
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'private' / 'training' / 'vocalset' / 'FULL'


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


T = load('timbre', 'train-timbre-net.py')
V = load('learnvoice', 'learn-voice.py')

VOWELS = {'a': 'ah', 'e': 'eh', 'i': 'ee', 'o': 'oh', 'u': 'oo'}
ORDER = ['ah', 'eh', 'ee', 'oh', 'oo']
LOUD = {'pp': 0.0, 'straight': 0.5, 'forte': 1.0}
# The long tones, and the slow scales and arpeggios (sung legato: notes of half a second and more, one into the next).
TAKES = [('long_tones', t, l) for t, l in LOUD.items()] + [(k, t, l) for k in ('scales', 'arpeggios') for t, l in (('slow_forte', 1.0), ('slow_piano', 0.0), ('straight', 0.5))]
HELD_OUT = {'f': 'female9', 'm': 'male9'}


def files(sex):
    out = []
    for singer in sorted(DATA.iterdir()):
        if not singer.name.startswith('female' if sex == 'f' else 'male'):
            continue
        for kind, tech, loud in TAKES:
            for w in sorted((singer / kind / tech).glob('*.wav')):
                v = w.stem.rsplit('_', 1)[-1]
                if v in VOWELS:
                    out.append((str(w), singer.name, VOWELS[v], loud))
    return out


def read(path):
    with wave.open(path) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
        return x, w.getframerate()


def notes_of(item):
    """The held notes in one recording, each measured as the learned instruments' notes are."""
    path, singer, vowel, loud = item
    try:
        x44, rate = read(path)
        if rate != V.FS:
            return []
        f0, _ = V.yin(x44)
        x = T.decode(Path(path))
    except Exception as e:  # noqa: BLE001 (a file that won't decode)
        print(f'skip {path}: {e}', file=sys.stderr)
        return []
    hop = V.HOP / V.FS
    midi = 69 + 12 * np.log2(f0 / 440)
    out = []
    i = 0
    n = len(midi)
    while i < n:
        if not np.isfinite(midi[i]):
            i += 1
            continue
        j = i
        while j + 1 < n and np.isfinite(midi[j + 1]) and abs(midi[j + 1] - np.median(midi[i:j + 1])) < 0.8:
            j += 1
        if (j - i) * hop >= 0.5:
            pitch = int(round(float(np.median(midi[i:j + 1]))))
            a = max(0, int((i * hop - 0.1) * T.FS))
            b = int(((j + 1) * hop + 0.05) * T.FS)
            fr = T.frames_of(x[a:b], pitch)
            if fr:
                fr.update(name=f'{Path(path).name}@{i * hop:.1f}', singer=singer, vowel=vowel, loud=loud)
                out.append(fr)
        i = j + 1
    return out


def controls(fr):
    c = np.zeros(len(ORDER) + 1)
    c[ORDER.index(fr['vowel'])] = 1
    c[-1] = fr['loud']
    return np.repeat(c[None, :], len(fr['f0']), 0)


def main():
    args = sys.argv[1:]
    sex, out = args[0], Path(args[1])
    epochs = int(args[args.index('--epochs') + 1]) if '--epochs' in args else 300
    jobs = int(args[args.index('--jobs') + 1]) if '--jobs' in args else 16
    hidden = int(args[args.index('--hidden') + 1]) if '--hidden' in args else 64
    # The latents held at rest unless asked (--latents): free, they took up the vowel itself (each note's vowel is constant), and the
    # network barely listened to its vowel control (the right vowel 0.5 dB nearer than a wrong one, 16 Dec).
    free = '--latents' in args
    rng = np.random.default_rng(16)
    with Pool(jobs) as pool:
        notes = [fr for frs in pool.map(notes_of, files(sex), chunksize=2) for fr in frs]
    for n in notes:
        n['x'] = np.hstack([T.features(n['f0'], n['t']), controls(n)])
    H = T.HARMONICS
    for n in notes:
        o = n['out']
        lev = 10 * np.log10(np.sum(10 ** (o[:, :H] / 10) / 2, 1) + np.sum(10 ** (o[:, H:] / 10), 1))
        n['level'] = lev
        n['out'] = o - lev[:, None]
    held = [i for i, n in enumerate(notes) if n['singer'] == HELD_OUT[sex]]
    train = [i for i, n in enumerate(notes) if n['singer'] != HELD_OUT[sex]]
    print(f'voice {sex}: {len(notes)} notes from {len({n["singer"] for n in notes})} singers, {sum(len(n["f0"]) for n in notes)} frames; '
          f'{len(held)} held out ({HELD_OUT[sex]})', file=sys.stderr)

    # The attack's loudness, as the instruments have it (a table by pitch, every 2.5 ms over 300 ms; the median of the notes near).
    grid = np.arange(0, 0.3001, 0.0025)
    P = np.array([69 + 12 * np.log2(n['f0'][len(n['f0']) // 2] / 440) for n in notes])
    L = np.array([np.interp(grid, n['t'], n['level']) for n in notes])
    pgrid = np.arange(np.floor(P.min()), np.ceil(P.max()) + 3, 3.0)

    def wmedian(v, w):
        o = np.argsort(v)
        c = np.cumsum(w[o])
        return float(v[o][np.searchsorted(c, c[-1] / 2)])

    table = np.array([[wmedian(L[:, j], np.exp(-0.5 * ((P - pg) / 4) ** 2)) for j in range(len(grid))] for pg in pgrid])

    OUT = H + len(T.NOISE_BANDS)
    Y = np.vstack([n['out'] for n in notes])
    mu, sd = Y.mean(0), Y.std(0) + 1.0
    for n in notes:
        y = n['out']
        top = y[:, :H].max(1, keepdims=True)
        wh = np.clip((y[:, :H] - top + 60) / 60, 0.25, 1)
        wn = np.full_like(y[:, H:], 0.3)
        early = np.where(n['t'] < 0.05, 2.0, 1.0)[:, None]
        n['w'] = np.hstack([wh, wn]) * early * (sd / sd.mean())
        n['y'] = (y - mu) / sd
        n['z'] = np.zeros((len(y), T.LATENTS))
    FIXED = n['x'].shape[1]
    IN = FIXED + T.LATENTS
    sizes = [IN, hidden, hidden, OUT]
    W = [rng.normal(0, 1 / np.sqrt(a), (a, b)) for a, b in zip(sizes, sizes[1:])]
    B = [np.zeros(b) for b in sizes[1:]]
    mW = [np.zeros_like(w) for w in W] + [np.zeros_like(b) for b in B]
    vW = [np.zeros_like(w) for w in W] + [np.zeros_like(b) for b in B]
    step = 0
    lr, lz = 2e-3, (0.05 if free else 0.0)
    SMOOTH, SMALL = 4.0, 0.05

    def forward(x):
        h1 = np.tanh(x @ W[0] + B[0])
        h2 = np.tanh(h1 @ W[1] + B[1])
        return h1, h2, h2 @ W[2] + B[2]

    for epoch in range(epochs):
        rng.shuffle(train)
        total = 0.0
        for i in train:
            n = notes[i]
            x = np.hstack([n['x'], n['z']])
            h1, h2, y = forward(x)
            over = np.ones_like(y)
            over[:, H:] = np.where(y[:, H:] > n['y'][:, H:], 3.0, 1.0)
            over[:, 8:H] = np.where(y[:, 8:H] > n['y'][:, 8:H], 1.3, 1.0)
            err = (y - n['y']) * n['w'] * over
            total += float(np.mean(err * (y - n['y'])))
            g = 2 * err / err.size
            gW2, gB2 = h2.T @ g, g.sum(0)
            d2 = (g @ W[2].T) * (1 - h2 ** 2)
            gW1, gB1 = h1.T @ d2, d2.sum(0)
            d1 = (d2 @ W[1].T) * (1 - h1 ** 2)
            gW0, gB0 = x.T @ d1, d1.sum(0)
            gx = d1 @ W[0].T
            z = n['z']
            gz = gx[:, FIXED:] * len(z) + SMALL * z
            gz[1:] += SMOOTH * (z[1:] - z[:-1])
            gz[:-1] -= SMOOTH * (z[1:] - z[:-1])
            n['z'] = z - lz * gz
            step += 1
            for k, (p, gp) in enumerate(zip(W + B, [gW0, gW1, gW2, gB0, gB1, gB2])):
                mW[k] = 0.9 * mW[k] + 0.1 * gp
                vW[k] = 0.999 * vW[k] + 0.001 * gp * gp
                p -= lr * (mW[k] / (1 - 0.9 ** step)) / (np.sqrt(vW[k] / (1 - 0.999 ** step)) + 1e-8)
        if epoch % 25 == 0 or epoch == epochs - 1:
            print(f'  epoch {epoch}: training loss {total / len(train):.4f}', file=sys.stderr)

    def db_error(n, z):
        _, _, y = forward(np.hstack([n['x'], z]))
        e = np.abs(y * sd + mu - n['out'])
        return float(np.sum(e * n['w']) / np.sum(n['w']))

    report = {}
    for split, idx in (('training', train), ('held out', held)):
        errs = [db_error(notes[i], np.zeros_like(notes[i]['z'])) for i in idx]
        report[split] = round(float(np.mean(errs)), 2)
        print(f'  {split}: {np.mean(errs):.2f} dB weighted error with the latents at rest', file=sys.stderr)
    # The vowels told apart: each held-out note's error with its own vowel against the nearest other vowel's (a network that ignored the
    # vowel would score them alike).
    wrong = []
    for i in held:
        n = notes[i]
        own = db_error(n, np.zeros_like(n['z']))
        others = []
        for v in ORDER:
            if v == n['vowel']:
                continue
            m = dict(n)
            c = controls({**n, 'vowel': v})
            m['x'] = np.hstack([n['x'][:, :4], c])
            others.append(db_error(m, np.zeros_like(n['z'])))
        wrong.append(min(others) - own)
    report['vowel margin'] = round(float(np.mean(wrong)), 2)
    print(f'  held out: the right vowel {np.mean(wrong):.2f} dB closer than the nearest wrong one (mean)', file=sys.stderr)

    Z = [notes[i]['z'] - notes[i]['z'].mean(0) for i in train]
    between = np.array([notes[i]['z'].mean(0) for i in train]).std(0)
    size = np.vstack(Z).std(0)
    tau = []
    for d in range(T.LATENTS):
        acs = []
        for z in Z:
            v = z[:, d] - z[:, d].mean()
            if np.sum(v * v) < 1e-12:
                continue
            ac = np.correlate(v, v, 'full')[len(v) - 1:] / np.sum(v * v)
            acs.append(int(np.argmax(ac < 0.5)) if np.any(ac < 0.5) else len(v))
        tau.append(float(np.median(acs) * T.HOP / np.log(2)) if acs else 0.2)
    size, between = size * T.LIFE, between * T.LIFE

    r = lambda a: np.round(a, 5).tolist()  # noqa: E731
    model = {
        'kind': 'net',
        'name': f'voice-{sex}',
        'learnedFrom': 'VocalSet (Wilkins, Seetharaman, Wahl, Pardo; Northwestern University, 2018; CC BY 4.0): long tones of '
                       f'{len({n["singer"] for n in notes}) - 1} singers',
        'harmonics': H,
        'noiseBands': T.NOISE_BANDS,
        'noiseEdges': [round(e, 1) for e in T.BAND_EDGES],
        'hop': T.HOP,
        'pitchRange': [float(np.percentile(P, 2)), float(np.percentile(P, 98))],
        'controls': ORDER + ['loud'],
        'weights': [r(w) for w in W],
        'biases': [r(b) for b in B],
        'outMean': r(mu),
        'outScale': r(sd),
        'latents': {'size': r(size), 'tau': [round(t, 4) for t in tau], 'between': r(between)},
        'attack': {'step': 0.0025, 'pitches': r(pgrid), 'levels': [np.round(row, 2).tolist() for row in table]},
        'errors': report,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(model, separators=(',', ':')))
    print(f'{out}: {out.stat().st_size // 1024} KB', file=sys.stderr)


if __name__ == '__main__':
    main()
