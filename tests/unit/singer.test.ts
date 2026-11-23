import { describe, expect, it } from 'vitest';
import { LOW_SINGER, soundFor } from '../../src/app/route.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { BODIES } from '../../src/sound/instruments/voice.ts';

describe('who sings (24 Nov)', () => {
  it('every low-singer style exists, and the styles sung mostly by men get the low singer', () => {
    for (const id of LOW_SINGER) expect(FAMILIES[id], id).toBeDefined();
    expect(soundFor(FAMILIES['reggae']!, {}, 1).sound.singer).toBe('low');
    expect(soundFor(FAMILIES['nocturne']!, {}, 1).sound.singer).toBe('high');
    expect(soundFor(FAMILIES['reggae']!, { singer: 'high' }, 1).sound.singer).toBe('high');
  });

  it('the low singer sings an octave down, in a tenor range, through a bigger mouth', () => {
    expect(BODIES.low.shift).toBe(-12);
    // The tune is written middle C to the A above the next C (60–81): the tenor's C3 to A4.
    expect(60 + BODIES.low.shift).toBe(48);
    expect(BODIES.low.size).toBeGreaterThan(0.8);
    expect(BODIES.low.size).toBeLessThan(0.88);
  });
});
