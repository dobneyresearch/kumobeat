// The sung lead produced as a pop vocal is (16 Dec, the author: "Add the production elements - I think they are worth doing").
// In a pop record the lead vocal is the most worked-on thing in the mix; ours went in nearly as it was sung. This is the
// channel strip a producer puts on it, before the hook rider (so the rider still holds it where it was against the band):
//
//   the voice → a little mud out (300 Hz) → compression (every syllable at about the same level) → a touch of warmth
//   (a soft saturator) → presence (3 kHz: the words through the band) → the esses held back (7 kHz) → air (10 kHz)
//
// The esses are held back by a fixed cut, not a de-esser that listens: Web Audio's compressor has no key input, and the
// voice's hiss is made here and kept in proportion. The compression lifts the quiet consonants against the vowels, so the
// cut grows with it.
//
// `amount` 0 leaves the voice as it was (the chain is straight through); 1 is the full treatment. The double, the plate
// and the echo throws, also part of it, are in the session and the mixer (they need the song's places).
import { saturationCurve } from '../instruments/types.ts';

export interface VocalChain {
  readonly input: GainNode;
  readonly output: GainNode;
}

export function vocalChain(ctx: BaseAudioContext, amount: number, lite = false): VocalChain {
  const a = Math.max(0, Math.min(1, amount));
  const input = ctx.createGain();
  const output = ctx.createGain();
  if (a <= 0) {
    input.connect(output);
    return { input, output };
  }
  const band = (type: BiquadFilterType, frequency: number, gain: number, q = 1) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.gain.value = gain;
    f.Q.value = q;
    return f;
  };
  const mud = band('peaking', 300, -2 * a, 1);
  // The voice reaches here peaking around −22 dBFS (measured 16 Dec, five sung styles): raised a fixed 14 dB into the
  // compressor and the saturator, so both work on it, and lowered as much after.
  const up = ctx.createGain();
  up.gain.value = 10 ** (14 / 20);
  // About 5 dB off the peaks at the light setting, 8 at the full (the voice's loudest syllables, raised, near −9 dBFS).
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12 - 8 * a;
  comp.ratio.value = 2 + 2 * a;
  comp.knee.value = 6;
  comp.attack.value = 0.004;
  comp.release.value = 0.12;
  // Web Audio's compressor lifts its own output by a fixed make-up gain (0.6 of what it takes off a full-scale signal),
  // more than the rider can take back: undone here, so the compression evens the voice out without making it louder
  // (measured 16 Dec: the lead rose up to 6 LU against the band without this).
  const makeup = ctx.createGain();
  makeup.gain.value = 10 ** ((0.6 * comp.threshold.value * (1 - 1 / comp.ratio.value)) / 20);
  // Warmth: a soft curve that rounds the loudest syllables a little.
  const warm = ctx.createWaveShaper();
  warm.curve = saturationCurve(1 + 0.8 * a);
  warm.oversample = lite ? 'none' : '2x';
  // Back down, less the level the compression took (the rider can't always make it up: the lead measured 1 to 2 LU under
  // where it was against the band at the full setting, in three of five styles, 16 Dec).
  const down = ctx.createGain();
  down.gain.value = 10 ** ((-14 + 1.5 * a) / 20);
  const presence = band('peaking', 3000, 3.5 * a, 0.9);
  const esses = band('peaking', 7000, -3 * a, 1.4);
  const air = band('highshelf', 10000, 1.5 * a);
  input.connect(mud).connect(up).connect(comp).connect(makeup).connect(warm).connect(down).connect(presence).connect(esses).connect(air).connect(output);
  return { input, output };
}

/**
 * Where an echo is thrown off the lead (a producer's throw: the last word of a line flung into a delay timed to the beat
 * and left to fade). Placed by the song, never at random: in a chorus, on the word held at the end of its eighth bar
 * (every second four-bar line). `bar` is the bar within its section; `beatInBar` where the note starts, `beats` how long
 * it lasts. (A chorus of four bars has none.)
 */
export function throwsHere(kind: string | undefined, bar: number, beatInBar: number, beats: number): boolean {
  return kind === 'drop' && bar % 8 === 7 && beats >= 1 && beatInBar + beats >= 3.25;
}
