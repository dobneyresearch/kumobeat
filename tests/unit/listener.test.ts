import { describe, expect, it } from 'vitest';
import { learn, signal } from '../../src/app/taste.ts';
import { reject, rejectionWeight, setRejections, unreject } from '../../src/app/rejections.ts';
import type { Response } from '../../src/app/store.ts';

const said = (more: Partial<Response>): Response => ({ kind: 'stars', familyId: 'motown', seed: 4, steering: { energy: null, mood: 0.6, variation: 0.7 }, at: '2026-11-25T20:00:00Z', ...more }) as Response;

describe('stars and silence', () => {
  it('five is loved, three neither way, one disliked; heard to the end a little, left early nothing', () => {
    const s = [1, 2, 3, 4, 5].map((stars) => signal({ kind: 'stars', stars } as never));
    expect(s).toEqual([...s].sort((a, b) => a - b));
    expect(s[2]).toBe(0);
    expect(signal({ kind: 'stars', stars: 0 } as never)).toBe(0);
    expect(signal({ kind: 'heard', share: 1 } as never)).toBeGreaterThan(0);
    expect(signal({ kind: 'heard', share: 1 } as never)).toBeLessThan(s[3]! / 4);
    expect(signal({ kind: 'heard', share: 0.4 } as never)).toBe(0);
  });
  it('a track’s last stars are the ones that count', () => {
    const style = (list: Response[]) => learn(list).leaning.get('style:motown') ?? 0;
    expect(style([said({ stars: 1 }), said({ stars: 5 })])).toBeCloseTo(style([said({ stars: 5 })]), 6);
    expect(style([said({ stars: 5 }), said({ stars: 0 })])).toBe(0);
    expect(style([said({ stars: 1 })])).toBeLessThan(0);
  });
  it('sitting through many tracks isn’t taken for having said something', () => {
    const quiet = learn(Array.from({ length: 12 }, (_, i) => said({ kind: 'heard', seed: i + 1, share: 1 })));
    expect(quiet.evidence).toBe(0);
    expect(quiet.leaning.get('style:motown')!).toBeGreaterThan(0);
    expect(quiet.leaning.get('style:motown')!).toBeLessThan(0.25);
  });
  it('a thumb lifted is as if it had never been pressed', () => {
    setRejections([]);
    reject('bass', 'electric', 'motown');
    reject('bass', 'electric', 'funk');
    expect(rejectionWeight('bass', 'electric', 'motown')).toBeLessThan(0.6);
    const funk = rejectionWeight('bass', 'electric', 'funk');
    unreject('bass', 'electric', 'motown');
    expect(rejectionWeight('bass', 'electric', 'funk')).toBeGreaterThan(funk);
    unreject('bass', 'electric', 'motown');
    expect(rejectionWeight('bass', 'electric', 'funk')).toBeLessThan(0.6);
    setRejections([]);
  });
});

describe('trying things (27 Nov)', () => {
  it('a skip taken back is gone, and only that one', async () => {
    const store = await import('../../src/app/store.ts');
    const mem = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    const since = new Date(Date.now() - 1000).toISOString();
    store.respond({ kind: 'skip', familyId: 'disco', seed: 1, steering: { energy: null, mood: 0.5, variation: 0.7 } });
    store.respond({ kind: 'skip', familyId: 'soul', seed: 2, steering: { energy: null, mood: 0.5, variation: 0.7 } });
    store.withdraw('skip', 'disco', since);
    expect(store.responses().map((x) => x.familyId)).toEqual(['soul']);
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});
