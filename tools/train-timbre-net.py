#!/usr/bin/env python3
"""A small network that plays an instrument's timbre (LEADS.md, section 9: the learned model's second attempt).

The author, 22 Nov: "Could you blend it as a minimal neural network (say three layers)... something that would allow
the cross-variance and second and third order effects to shape the sound?" The first model was a table: each
harmonic's level by pitch and loudness, held perfectly still, and a separate 150 ms onset. This learns, frame by
frame from real notes, a function from how the note is being played to what it sounds like:

  inputs (7):   pitch; log time since the note began; how fast the pitch moves (over ~20 and ~80 ms: a vibrato's
                swing changes the colour as the harmonics cross the instrument's resonances); and three latent
                inputs, the note's own life (what pitch and time don't explain).
  outputs (60): 48 harmonics' levels and 12 noise bands', dB against the note's settled level (so the attack's
                loudness is learned with its colour).
  network:      7 -> 48 -> 48 -> 60, tanh, about 5,700 weights.

The latents are fitted per frame while the network trains (generative latent optimisation: no encoder), kept small
and smooth; their size and how fast they wander are measured, and the synthesiser plays them as slow random walks
with the same statistics, so a held note moves the way the real ones did, its harmonics together as the instrument's
do (the cross-variance), not one frozen spectrum. Every fifth note is held out to see it generalise.

Usage: python3 -I tools/train-timbre-net.py <dir of notes> <out.json> [--name NAME] [--epochs N]
Notes: Iowa MIS names (Trumpet.vib.ff.C4.stereo.ogg; violin arco only) or a sample set with a manifest.json.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

FS = 48000
HARMONICS = 64
NOISE_BANDS = [100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 15000]
BAND_EDGES = [float(np.sqrt(a * b)) for a, b in zip([NOISE_BANDS[0] / 1.6] + NOISE_BANDS, NOISE_BANDS + [NOISE_BANDS[-1] * 1.6])]
HOP = 0.01
SECONDS = 1.6
LATENTS = 3
HIDDEN = 48
FLOOR = -80.0
LIFE = 0.08
NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}


def decode(path: Path) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(FS), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def notes_in(src: Path) -> list[tuple[Path, int]]:
    """The notes to learn from and their written pitch (MIDI)."""
    man = src / 'manifest.json'
    if man.exists():
        m = json.loads(man.read_text())
        top = max(s['velocity'] for s in m['samples'])
        return [(src / s['file'], s['pitch']) for s in m['samples'] if s.get('rr', 1) == 1 and s['velocity'] == top]
    out = []
    for p in sorted(src.glob('*.ogg')):
        if 'pizz' in p.name:
            continue
        m = re.search(r'\.([A-G]b?)(\d)\.', p.name)
        if m:
            out.append((p, 12 * (int(m.group(2)) + 1) + NAMES[m.group(1)]))
    return out


def frames_of(x: np.ndarray, pitch: int) -> dict | None:
    """Per 10 ms frame from the note's start: f0, the harmonics' and noise bands' levels (dB against the settled level)."""
    peak = np.abs(x).max()
    if peak < 1e-4:
        return None
    on = int(np.argmax(np.abs(x) > peak * 0.02))
    settle = np.sqrt(np.mean(x[on + int(0.15 * FS):on + int(0.3 * FS)] ** 2))
    if settle < 1e-5:
        return None
    f_guess = 440 * 2 ** ((pitch - 69) / 12)
    # A window of at least four cycles (the harmonics resolved), centred on each frame.
    # (Long enough that the gaps between harmonics outlast each one's main lobe, ±2.5 bins: at 1024 samples a note
    # under ~235 Hz left no gap at all, and its noise had read as silence: the low trombone, sax and clarinet learned
    # without breath, 22 Nov.)
    n_long = int(2 ** np.ceil(np.log2(max(1024, 9 * FS / f_guess))))
    pad = 4
    # The first 100 ms every 2.5 ms with a short window (the real attack's rise, which 10 ms frames through a 20 ms
    # window had smoothed: the first trial's attacks started 5-10 dB loud), then every 10 ms.
    times = list(np.arange(0, 0.1, 0.0025)) + list(np.arange(0.1, SECONDS, HOP))
    n_short = int(2 ** np.ceil(np.log2(max(512, 2.5 * FS / f_guess))))
    f0s, harm, noise, when = [], [], [], []
    f0 = f_guess
    cents = np.linspace(-60, 60, 41)
    for i, at in enumerate(times):
        n = n_short if at < 0.1 else n_long
        nfft = n * pad
        win = np.hanning(n)
        freqs = np.arange(nfft // 2 + 1) * FS / nfft
        c = on + int(at * FS)
        a = c - n // 2
        seg = x[max(0, a):a + n]
        if a < 0:
            seg = np.pad(seg, (-a, 0))
        if len(seg) < n:
            break
        mag = np.abs(np.fft.rfft(seg * win, nfft)) / (win.sum() / 2)
        # The pitch, near the last frame's (or the written note's): the candidate that best explains 8 harmonics.
        cand = f0 * 2 ** (cents / 1200)
        ks = np.arange(1, 9)
        bins = np.clip(np.round(np.outer(cand, ks) * nfft / FS).astype(int), 1, len(mag) - 2)
        score = np.maximum(np.maximum(mag[bins - 1], mag[bins]), mag[bins + 1]).sum(1)
        f0 = float(cand[np.argmax(score)]) if i else float(f_guess * 2 ** (cents[np.argmax(score)] / 1200))
        if abs(1200 * np.log2(f0 / f_guess)) > 150:
            f0 = f_guess
        # Each harmonic's energy across its band (as learn-timbre.py: a vibrato's smear kept).
        h = np.zeros(HARMONICS)
        for k in range(1, HARMONICS + 1):
            fk = k * f0
            if fk > FS / 2 * 0.95:
                break
            half = min(max(0.03 * fk, 2.5 * FS / n), 0.45 * f0)
            lo, hi = int(np.floor((fk - half) * nfft / FS)), int(np.ceil((fk + half) * nfft / FS)) + 1
            # (A sine's band holds 1.5·pad·A² with this window: measured, 22 Nov. 6·pad had read every harmonic 6 dB
            # low against the noise, a breathier instrument than the real.)
            h[k - 1] = np.sqrt(np.sum(mag[lo:hi] ** 2) / (1.5 * pad))
        # The noise between the harmonics by band: the median bin (vibrato's smear is not breath).
        # Clear of each harmonic's main lobe as this window draws it (±2.5 bins: a short window's lobe is wide, and a
        # 330 Hz clarinet's fundamental had leaked into the 250 Hz band as "noise", which the network learned as a
        # rumble under the note, 22 Nov).
        kk = np.maximum(1, np.round(freqs / f0))
        lobe = max(0.22 * f0, 2.5 * FS / n)
        keep = (np.abs(freqs - kk * f0) > lobe) & (freqs > 60)
        nz = []
        # Above the last harmonic modelled, a band carries everything in it, harmonics too (a low sax's or trombone's
        # brightness up there had been left out altogether: 10-17 dB dull above 5 kHz, its brass). Its mean power.
        past = (HARMONICS + 0.5) * f0
        for b in range(len(NOISE_BANDS)):
            lo_e, hi_e = BAND_EDGES[b], min(BAND_EDGES[b + 1], FS / 2)
            # The part past the last harmonic, all of it (a band's power is its bins' sum ÷ 3·pad, for noise and
            # harmonics alike: measured, 22 Nov).
            above = np.sum(mag[(freqs >= max(lo_e, past)) & (freqs < hi_e)] ** 2) / (3 * pad)
            # The part below it, the noise between the harmonics (the median bin), over that part's width.
            sel = keep & (freqs >= lo_e) & (freqs < min(hi_e, past))
            width = max(0.0, min(hi_e, past) - lo_e)
            if width > 0 and sel.sum() <= 2:
                # A window too short to see between the harmonics here (an attack's, on a low note): filled in below
                # from the nearest frame that could.
                nz.append(np.nan)
                continue
            per = np.sqrt(np.median(mag[sel] ** 2) / np.log(2)) if sel.sum() > 2 else 0.0
            nz.append(np.sqrt(per ** 2 * n / 6 * width / (FS / 2) + above))
        f0s.append(f0)
        when.append(at)
        harm.append(np.maximum(FLOOR, 20 * np.log10(np.maximum(h, 1e-12) / settle)))
        nzv = np.array(nz, dtype=float)
        noise.append(np.where(np.isnan(nzv), np.nan, np.maximum(FLOOR, 20 * np.log10(np.maximum(np.nan_to_num(nzv), 1e-12) / settle))))
        # Stop where the note has died away.
        if at > 0.4 and np.sqrt(np.mean(seg[n // 4:3 * n // 4] ** 2)) < settle * 0.05:
            break
    if len(f0s) < 70:
        return None
    noise_a = np.array(noise)
    for b in range(noise_a.shape[1]):
        col = noise_a[:, b]
        ok = ~np.isnan(col)
        if not ok.any():
            noise_a[:, b] = FLOOR
        elif not ok.all():
            idx = np.arange(len(col))
            noise_a[:, b] = np.interp(idx, idx[ok], col[ok])
    noise = list(noise_a)
    return {'f0': np.array(f0s), 't': np.array(when), 'out': np.hstack([np.array(harm), np.array(noise)])}


def features(f0: np.ndarray, t: np.ndarray) -> np.ndarray:
    """The controls of each frame: pitch, log time since the start, the pitch's movement over ~20 and ~80 ms."""
    midi = 69 + 12 * np.log2(f0 / 440)
    c = 100 * midi
    back = lambda s: np.interp(t - s, t, c, left=c[0])  # noqa: E731
    d2 = (c - back(0.02)) / 2  # cents per 10 ms, over 20 ms
    d8 = (c - back(0.08)) / 8
    # (Log time from 2 ms: the first few milliseconds told apart.)
    return np.stack([(midi - 66) / 18, (np.log10(t + 0.002) + 1.3) / 1.5, np.tanh(d2 / 3), np.tanh(d8 / 3)], 1)


def main() -> None:
    args = sys.argv[1:]
    src, out = Path(args[0]), Path(args[1])
    name = args[args.index('--name') + 1] if '--name' in args else src.name
    epochs = int(args[args.index('--epochs') + 1]) if '--epochs' in args else 300
    hidden = int(args[args.index('--hidden') + 1]) if '--hidden' in args else HIDDEN
    rng = np.random.default_rng(22)
    notes = []
    for p, pitch in notes_in(src):
        try:
            fr = frames_of(decode(p), pitch)
        except Exception as e:  # noqa: BLE001 (a file that won't decode)
            print(f'skip {p.name}: {e}', file=sys.stderr)
            continue
        if fr:
            fr['name'] = p.name
            fr['x'] = features(fr['f0'], fr['t'])
            notes.append(fr)
    if len(notes) < 5:
        sys.exit(f'too few notes in {src}')
    # The loudness of each frame (harmonics and noise together, dB against the settled level), taken out of the
    # network's targets: the network learns the colour, a table learns the attack's loudness exactly. (One small
    # network softened a real attack's steep rise, 12 dB loud at a trumpet note's start, and weighting it harder only
    # spoiled the colour.)
    for n in notes:
        o = n['out']
        lev = 10 * np.log10(np.sum(10 ** (o[:, :HARMONICS] / 10) / 2, 1) + np.sum(10 ** (o[:, HARMONICS:] / 10), 1))
        n['level'] = lev
        n['out'] = o - lev[:, None]
    # The attack's loudness: every 2.5 ms over the first 300 ms, on a grid of pitches 3 semitones apart, the median of
    # the notes near each (weighted by closeness, ~4 semitones): a median keeps the typical rise steep, where a mean
    # (or a straight line through them) smeared quick and slow attacks into a slow one, 6 dB short at 15-45 ms.
    grid = np.arange(0, 0.3001, 0.0025)
    P = np.array([69 + 12 * np.log2(n['f0'][len(n['f0']) // 2] / 440) for n in notes])
    L = np.array([np.interp(grid, n['t'], n['level']) for n in notes])
    pgrid = np.arange(np.floor(P.min()), np.ceil(P.max()) + 3, 3.0)

    def wmedian(v, w):
        o = np.argsort(v)
        c = np.cumsum(w[o])
        return float(v[o][np.searchsorted(c, c[-1] / 2)])

    table = np.array([[wmedian(L[:, j], np.exp(-0.5 * ((P - pg) / 4) ** 2)) for j in range(len(grid))] for pg in pgrid])
    fit = np.array([table[np.argmin(np.abs(pgrid - p))] for p in P])
    print(f'  attack loudness: first 50 ms within {float(np.median(np.abs(fit - L)[:, :20])):.1f} dB of the notes (median)', file=sys.stderr)
    held = set(range(4, len(notes), 5))
    print(f'{name}: {len(notes)} notes, {sum(len(n["f0"]) for n in notes)} frames; {len(held)} held out', file=sys.stderr)

    OUT = HARMONICS + len(NOISE_BANDS)
    Y = np.vstack([n['out'] for n in notes])
    mu, sd = Y.mean(0), Y.std(0) + 1.0
    # What matters to the ear: a harmonic near the top of the note counts fully, one 60 dB down hardly; noise less.
    for n in notes:
        y = n['out']
        top = y[:, :HARMONICS].max(1, keepdims=True)
        # (At least 0.25: the quiet upper harmonics had been all but ignored, and the network drifted bright there.)
        wh = np.clip((y[:, :HARMONICS] - top + 60) / 60, 0.25, 1)
        # Noise counted evenly (it is what hisses if the network overshoots it, where it is quiet and was all but
        # ignored: the first trial's top band 17-35 dB loud); the start of the note counted double.
        wn = np.full_like(y[:, HARMONICS:], 0.3)
        # (The first 50 ms twice over, for the attack's colour; its loudness is the table's, below.)
        early = np.where(n['t'] < 0.05, 2.0, 1.0)[:, None]
        n['w'] = np.hstack([wh, wn]) * early * (sd / sd.mean())
        n['y'] = (y - mu) / sd
        n['z'] = np.zeros((len(y), LATENTS))
    IN = 4 + LATENTS
    sizes = [IN, hidden, hidden, OUT]
    W = [rng.normal(0, 1 / np.sqrt(a), (a, b)) for a, b in zip(sizes, sizes[1:])]
    B = [np.zeros(b) for b in sizes[1:]]
    mW = [np.zeros_like(w) for w in W] + [np.zeros_like(b) for b in B]
    vW = [np.zeros_like(w) for w in W] + [np.zeros_like(b) for b in B]
    step = 0
    lr, lz = 2e-3, 0.05
    SMOOTH, SMALL = 4.0, 0.05

    def forward(x):
        h1 = np.tanh(x @ W[0] + B[0])
        h2 = np.tanh(h1 @ W[1] + B[1])
        return h1, h2, h2 @ W[2] + B[2]

    train = [i for i in range(len(notes)) if i not in held]
    for epoch in range(epochs):
        rng.shuffle(train)
        total = 0.0
        for i in train:
            n = notes[i]
            x = np.hstack([n['x'], n['z']])
            h1, h2, y = forward(x)
            # Over-predicted noise costs three times as much as under (hiss is the fault the ear hears).
            over = np.ones_like(y)
            over[:, HARMONICS:] = np.where(y[:, HARMONICS:] > n['y'][:, HARMONICS:], 3.0, 1.0)
            # And an upper harmonic too bright costs a little more (harsh; twice had dulled the sax).
            over[:, 8:HARMONICS] = np.where(y[:, 8:HARMONICS] > n['y'][:, 8:HARMONICS], 1.3, 1.0)
            err = (y - n['y']) * n['w'] * over
            total += float(np.mean(err * (y - n['y'])))
            g = 2 * err / err.size
            gW2 = h2.T @ g
            gB2 = g.sum(0)
            d2 = (g @ W[2].T) * (1 - h2 ** 2)
            gW1 = h1.T @ d2
            gB1 = d2.sum(0)
            d1 = (d2 @ W[1].T) * (1 - h1 ** 2)
            gW0 = x.T @ d1
            gB0 = d1.sum(0)
            gx = d1 @ W[0].T
            # The latents: pulled towards explaining the frame, kept small and smooth in time.
            z = n['z']
            gz = gx[:, 4:] * len(z) + SMALL * z
            gz[1:] += SMOOTH * (z[1:] - z[:-1])
            gz[:-1] -= SMOOTH * (z[1:] - z[:-1])
            n['z'] = z - lz * gz
            step += 1
            for k, (p, gp) in enumerate(zip(W + B, [gW0, gW1, gW2, gB0, gB1, gB2])):
                mW[k] = 0.9 * mW[k] + 0.1 * gp
                vW[k] = 0.999 * vW[k] + 0.001 * gp * gp
                upd = lr * (mW[k] / (1 - 0.9 ** step)) / (np.sqrt(vW[k] / (1 - 0.999 ** step)) + 1e-8)
                p -= upd
        if epoch % 25 == 0 or epoch == epochs - 1:
            print(f'  epoch {epoch}: training loss {total / len(train):.4f}', file=sys.stderr)

    # The held-out notes: their latents fitted with the network fixed, as a fair test (the controls alone, then with).
    def db_error(n, z):
        _, _, y = forward(np.hstack([n['x'], z]))
        pred = y * sd + mu
        e = np.abs(pred - n['out'])
        return float(np.sum(e * n['w']) / np.sum(n['w']))

    for split, idx in (('training', train), ('held out', sorted(held))):
        errs = [db_error(notes[i], np.zeros_like(notes[i]['z'])) for i in idx]
        print(f'  {split}: {np.mean(errs):.2f} dB weighted error with the latents at rest', file=sys.stderr)

    # The latents' life: how big (per dimension) and how fast they wander (the lag where their autocorrelation halves).
    # Split into each note's own offset (its colour: drawn once a note, a learned round-robin) and the movement within
    # it (what wanders): together they had played the differences between notes as a wobble, 4x a real note's.
    Z = [notes[i]['z'] - notes[i]['z'].mean(0) for i in train]
    between = np.array([notes[i]['z'].mean(0) for i in train]).std(0)
    size = np.vstack(Z).std(0)
    tau = []
    for d in range(LATENTS):
        acs = []
        for z in Z:
            v = z[:, d] - z[:, d].mean()
            if np.sum(v * v) < 1e-12:
                continue
            ac = np.correlate(v, v, 'full')[len(v) - 1:] / np.sum(v * v)
            acs.append(int(np.argmax(ac < 0.5)) if np.any(ac < 0.5) else len(v))
        tau.append(float(np.median(acs) * HOP / np.log(2)) if acs else 0.2)
    print(f'  latents: within a note {np.round(size, 3).tolist()} (time constants {np.round(tau, 3).tolist()} s), between notes {np.round(between, 3).tolist()}', file=sys.stderr)

    # The latents' size as played: their fitted sizes also explain the measurement's own jitter (played at those, a
    # held trumpet moved 0.6-0.8 dB where the real one moves 0.2-0.35), and in training the players' own vibrato moves
    # the notes too (so a simulation through the training notes credits the latents with almost nothing). Set on the
    # bench, rendered notes against the real ones (22 Nov): about a twelfth of their fitted size.
    size, between = size * LIFE, between * LIFE

    r = lambda a: np.round(a, 5).tolist()  # noqa: E731
    model = {
        'kind': 'net',
        'name': name,
        'learnedFrom': str(src.name),
        'harmonics': HARMONICS,
        'noiseBands': NOISE_BANDS,
        'noiseEdges': [round(e, 1) for e in BAND_EDGES],
        'hop': HOP,
        'pitchRange': [float(min(69 + 12 * np.log2(n['f0'].mean() / 440) for n in notes)), float(max(69 + 12 * np.log2(n['f0'].mean() / 440) for n in notes))],
        'weights': [r(w) for w in W],
        'biases': [r(b) for b in B],
        'outMean': r(mu),
        'outScale': r(sd),
        'latents': {'size': r(size), 'tau': [round(t, 4) for t in tau], 'between': r(between)},
        'attack': {'step': 0.0025, 'pitches': r(pgrid), 'levels': [np.round(row, 2).tolist() for row in table]},
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(model, separators=(',', ':')))
    print(f'{out}: {out.stat().st_size // 1024} KB', file=sys.stderr)


if __name__ == '__main__':
    main()
