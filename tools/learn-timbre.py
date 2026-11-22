#!/usr/bin/env python3
"""Learn an instrument's timbre from its recorded notes: a harmonic-plus-noise model (LEADS.md, section 4).

The author, 22 Nov: "I like the harmonic-plus-noise model DDSP-lite as it fits with what we are doing… learn the
voice, rather than just reproduce it." DDSP's idea without the network: an instrument is a set of harmonics whose
levels depend on pitch and loudness, plus noise (breath, bow, reed) shaped across the spectrum. This measures both
from each recorded note and writes a small model the synthesiser (src/sound/worklets/harmonic.worklet.ts) plays from
any pitch and loudness curve, so slurs, bends and swells are just the curves moving.

For each note (a sample set's manifest gives its pitch and loudness layer):
- the pitch, tracked frame by frame around the written note;
- each harmonic's level, the median over the sustained middle (so the recording's vibrato averages out);
- the noise between the harmonics, by band, against the harmonics' level;
- the onset: over its first 150 ms, the overall level and the first 12 harmonics against their sustained levels, and
  the noise (the chiff of a flute, the blat of a trumpet, the scrape of a bow).

Usage: python3 -I tools/learn-timbre.py <sample-set-dir> <out.json>
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

FS = 48000
HARMONICS = 48
ONSET_HARMONICS = 12
ONSET_FRAMES = 30  # 5 ms apart: the first 150 ms
NOISE_BANDS = [250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 15000]


def decode(path: Path) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(FS), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def midi_hz(p: float) -> float:
    return 440.0 * 2 ** ((p - 69) / 12)


def spectrum(x: np.ndarray, at: int, n: int, pad: int = 4) -> np.ndarray:
    seg = x[at:at + n]
    if len(seg) < n:
        seg = np.pad(seg, (0, n - len(seg)))
    w = np.hanning(n)
    return np.abs(np.fft.rfft(seg * w, n * pad)) / (w.sum() / 2)


def track_f0(mag: np.ndarray, n_fft: int, f_guess: float) -> float:
    """The fundamental near the guess (±150 cents: a few recordings sit a semitone off their label) that best explains the first eight harmonics."""
    best, best_f = -1.0, f_guess
    for cents in np.linspace(-150, 150, 151):
        f = f_guess * 2 ** (cents / 1200)
        score = 0.0
        for k in range(1, 9):
            b = int(round(k * f * n_fft / FS))
            if b + 2 >= len(mag):
                break
            score += mag[b - 1:b + 2].max()
        if score > best:
            best, best_f = score, f
    return best_f


def harmonic_levels(mag: np.ndarray, n_fft: int, f0: float, count: int) -> np.ndarray:
    """Each harmonic's amplitude: the peak within ±3% of k·f0 (0 above the Nyquist)."""
    out = np.zeros(count)
    for k in range(1, count + 1):
        f = k * f0
        if f > FS / 2 * 0.95:
            break
        lo = int(np.floor(f * 0.97 * n_fft / FS))
        hi = int(np.ceil(f * 1.03 * n_fft / FS)) + 1
        out[k - 1] = mag[lo:hi].max()
    return out


BAND_EDGES = [float(np.sqrt(a * b)) for a, b in zip([NOISE_BANDS[0] / 1.6] + NOISE_BANDS, NOISE_BANDS + [NOISE_BANDS[-1] * 1.6])]


def noise_bands(mag: np.ndarray, n_fft: int, f0: float, window: int) -> np.ndarray:
    """The noise between the harmonics, per band, as the RMS level of that band's noise (the harmonics' peaks masked
    out). A Hann window normalised as `spectrum` does gives white noise of variance s² a per-bin amplitude of
    s·sqrt(6/window), so a band B Hz wide carries a²·window/6·B/(FS/2)."""
    freqs = np.arange(len(mag)) * FS / n_fft
    keep = np.ones(len(mag), bool)
    k = np.round(freqs / f0)
    keep &= np.abs(freqs - k * f0) > 0.22 * f0
    keep &= freqs > 0.5 * f0
    edges = BAND_EDGES
    out = []
    for i in range(len(NOISE_BANDS)):
        sel = keep & (freqs >= edges[i]) & (freqs < edges[i + 1])
        per_bin = np.sqrt(np.mean(mag[sel] ** 2)) if sel.any() else 0.0
        width = min(edges[i + 1], FS / 2) - edges[i]
        out.append(per_bin * np.sqrt(window / 6 * max(width, 0) / (FS / 2)))
    return np.array(out)


def db(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


def learn_note(x: np.ndarray, pitch: int) -> dict:
    peak = np.abs(x).max()
    onset = int(np.argmax(np.abs(x) > peak * 0.01))
    n_long = 4096
    hop = int(0.02 * FS)
    # The sustained middle: from 0.35 s after the onset to 0.35 s before the sound falls away.
    env = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)])
    loud = np.where(env > env.max() * 0.25)[0]
    end = (loud[-1] if len(loud) else len(env) - 1) * hop
    a, b = onset + int(0.35 * FS), max(onset + int(0.5 * FS), end - int(0.35 * FS))
    f_guess = midi_hz(pitch)
    frames, noises, f0s, levels = [], [], [], []
    for at in range(a, min(b, len(x) - n_long), hop):
        mag = spectrum(x, at, n_long)
        f0 = track_f0(mag, n_long * 4, f_guess)
        f0s.append(f0)
        frames.append(harmonic_levels(mag, n_long * 4, f0, HARMONICS))
        noises.append(noise_bands(mag, n_long * 4, f0, n_long))
        levels.append(np.sqrt(np.mean(x[at:at + n_long] ** 2)))
    if not frames:
        raise ValueError('no sustained frames')
    f0 = float(np.median(f0s))
    steady = np.median(np.array(frames), axis=0)
    noise = np.median(np.array(noises), axis=0)
    level = float(np.median(levels))
    top = steady.max()
    # Noise against the harmonics: each band's RMS over the strongest harmonic's amplitude, dB.
    noise_db = db(noise) - db(top)
    # The onset: 5 ms apart, 1024-sample windows, the first harmonics against their sustained levels.
    onset_frames = []
    for i in range(ONSET_FRAMES):
        at = onset + int(i * 0.005 * FS) - 512
        at = max(0, at)
        mag = spectrum(x, at, 1024, pad=8)
        h = harmonic_levels(mag, 1024 * 8, f0, ONSET_HARMONICS)
        nz = noise_bands(mag, 1024 * 8, f0, 1024) if f0 > 180 else np.zeros(len(NOISE_BANDS))
        rms = np.sqrt(np.mean(x[at:at + 1024] ** 2))
        onset_frames.append({
            'level': round(float(db(rms) - db(level)), 1),
            'harmonics': [round(float(v), 1) for v in np.clip(db(h) - db(steady[:ONSET_HARMONICS]), -60, 24)],
            'noise': [round(float(v), 1) for v in np.clip(db(nz) - db(top), -90, 0)],
        })
    return {
        'f0': round(f0, 3),
        'cents': round(float(1200 * np.log2(f0 / f_guess)), 1),
        'level': round(float(db(level)), 2),
        'harmonics': [round(float(v), 1) for v in np.clip(db(steady) - db(top), -90, 0)],
        'noise': [round(float(v), 1) for v in np.clip(noise_db, -90, 0)],
        'onset': onset_frames,
    }


def main() -> None:
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    manifest = json.loads((src / 'manifest.json').read_text())
    layers = []
    for s in manifest['samples']:
        if s.get('rr', 1) != 1:
            continue
        try:
            note = learn_note(decode(src / s['file']), s['pitch'])
        except Exception as e:  # a note too short or too quiet to learn from
            print(f"skip {s['file']}: {e}", file=sys.stderr)
            continue
        layers.append({'pitch': s['pitch'], 'velocity': s['velocity'], **note})
        print(f"{s['file']}: {note['f0']:.1f} Hz ({note['cents']:+.0f} c), harmonics {note['harmonics'][:6]}", file=sys.stderr)
    layers.sort(key=lambda l: (l['pitch'], l['velocity']))
    model = {
        'name': manifest['name'],
        'learnedFrom': f"{manifest['author']} ({manifest['license']})",
        'harmonics': HARMONICS,
        'noiseBands': NOISE_BANDS,
        'noiseEdges': [round(e, 1) for e in BAND_EDGES],
        'onsetStep': 0.005,
        'layers': layers,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(model, separators=(',', ':')))
    print(f"{out}: {len(layers)} notes, {out.stat().st_size // 1024} KB", file=sys.stderr)


if __name__ == '__main__':
    main()
