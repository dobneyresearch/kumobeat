import { describe, expect, it } from 'vitest';
import { encodeWav } from '../../src/export/wav.ts';
import { loudness, samplePeak, truePeak } from '../../src/sound/master/loudness.ts';
import { limit, master } from '../../src/sound/master/master.ts';

const fs = 48000;

function sine(freq: number, seconds: number, amplitude: number, phase = 0): Float32Array {
  const x = new Float32Array(Math.round(fs * seconds));
  for (let i = 0; i < x.length; i++) x[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / fs + phase);
  return x;
}

describe('loudness (BS.1770)', () => {
  it('reads a −3.01 dBFS 997 Hz sine on both channels as −3.01 LUFS', () => {
    // BS.1770 calibration: a 997 Hz sine at −3.01 dBFS on both channels reads −3.01 LUFS.
    const a = 10 ** (-3.01 / 20);
    const l = sine(997, 5, a);
    const result = loudness([l, l], fs);
    expect(result.integrated).toBeCloseTo(-3.01, 1);
  });

  it('scales by 6 dB when the amplitude halves', () => {
    const loud = loudness([sine(440, 4, 0.5), sine(440, 4, 0.5)], fs).integrated;
    const quiet = loudness([sine(440, 4, 0.25), sine(440, 4, 0.25)], fs).integrated;
    expect(loud - quiet).toBeCloseTo(6.02, 1);
  });

  it('gates out silence', () => {
    const tone = sine(997, 4, 0.5);
    const withSilence = new Float32Array(tone.length * 2);
    withSilence.set(tone);
    // Blocks straddling the end of the tone read slightly lower, so allow a few tenths of a dB.
    const diff = loudness([withSilence], fs).integrated - loudness([tone], fs).integrated;
    expect(Math.abs(diff)).toBeLessThan(0.3);
    expect(loudness([new Float32Array(fs * 2)], fs).integrated).toBe(-Infinity);
  });
});

describe('true peak', () => {
  it('finds inter-sample peaks a sample-peak meter misses', () => {
    // A sine at fs/4 with a 45° phase: every sample is at ±0.707 of the true amplitude.
    const x = sine(fs / 4, 1, 1, Math.PI / 4);
    expect(samplePeak([x])).toBeCloseTo(-3.01, 1);
    expect(truePeak([x])).toBeGreaterThan(-0.6);
  });
});

describe('limiter and mastering', () => {
  it('keeps every true peak under the ceiling', () => {
    const x = sine(1000, 1, 1.5);
    // Add sharp transients.
    for (let i = 1000; i < x.length; i += 4000) x[i] = 2;
    const ceiling = 10 ** (-1 / 20);
    const { output, maxReductionDb } = limit([x], fs, { ceiling });
    expect(truePeak(output)).toBeLessThanOrEqual(-1 + 0.05);
    expect(maxReductionDb).toBeGreaterThan(3);
  });

  it('leaves quiet material untouched', () => {
    const x = sine(220, 1, 0.3);
    const { output, maxReductionDb } = limit([x], fs, { ceiling: 0.9 });
    expect(maxReductionDb).toBe(0);
    expect(output[0]![1234]).toBeCloseTo(x[1234]!, 6);
  });

  it('masters to −14 LUFS with a −1 dBTP ceiling', () => {
    // A kick-like signal: bursts of a decaying low sine, plus a quiet tone.
    const x = new Float32Array(fs * 6);
    for (let beat = 0; beat < 12; beat++) {
      const start = beat * fs * 0.5;
      for (let i = 0; i < fs * 0.3; i++) {
        x[start + i] = 0.9 * Math.exp(-i / (fs * 0.08)) * Math.sin((2 * Math.PI * 55 * i) / fs);
      }
    }
    const tone = sine(660, 6, 0.05);
    const l = x.map((v, i) => v + tone[i]!);
    const { output, report } = master([l, l], fs);
    expect(report.outputLufs).toBeCloseTo(-14, 0);
    expect(Math.abs(report.outputLufs + 14)).toBeLessThan(0.3);
    expect(report.outputTruePeak).toBeLessThanOrEqual(-1);
    expect(output).toHaveLength(2);
  });
});

describe('WAV', () => {
  it('writes a valid 24-bit stereo header and samples', () => {
    const wav = encodeWav([new Float32Array([0, 1, -1]), new Float32Array([0.5, 0, 0])], 48000, 24);
    const view = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(34, true)).toBe(24);
    expect(view.getUint32(40, true)).toBe(3 * 2 * 3);
    // Second frame, left channel: +1 → 8388607.
    const s = wav[44 + 6]! | (wav[44 + 7]! << 8) | (wav[44 + 8]! << 16);
    expect(s).toBe(8388607);
  });
});
