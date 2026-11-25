import { describe, expect, it } from 'vitest';
import { History } from '../../src/core/history.ts';

function rig() {
  let t = 0;
  let value = 0;
  const h = new History(() => {}, () => t, 5);
  const set = (v: number, label = 'Energy', merge = true) => {
    const was = value;
    value = v;
    h.did({ label, undo: () => void (value = was), redo: () => void (value = v) }, merge);
  };
  return { h, set, get: () => value, wait: (ms: number) => void (t += ms) };
}

describe('undo and redo', () => {
  it('goes back and forward, saying what', async () => {
    const r = rig();
    r.set(1, 'Energy');
    r.set(2, 'Mood');
    expect(r.h.next).toEqual({ undo: 'Mood', redo: null });
    expect(await r.h.undo()).toBe('Mood');
    expect(r.get()).toBe(1);
    expect(await r.h.undo()).toBe('Energy');
    expect(r.get()).toBe(0);
    expect(await r.h.undo()).toBeNull();
    expect(await r.h.redo()).toBe('Energy');
    expect(await r.h.redo()).toBe('Mood');
    expect(r.get()).toBe(2);
    expect(await r.h.redo()).toBeNull();
  });
  it('a dial being turned is one change; a pause makes two', async () => {
    const r = rig();
    for (let v = 1; v <= 5; v++) {
      r.set(v);
      r.wait(200);
    }
    r.wait(3000);
    r.set(9);
    await r.h.undo();
    expect(r.get()).toBe(5);
    await r.h.undo();
    expect(r.get()).toBe(0);
    await r.h.redo();
    expect(r.get()).toBe(5);
  });
  it('something new after undoing clears what could be redone, and isn’t merged into what came before', async () => {
    const r = rig();
    r.set(1);
    r.wait(5000);
    r.set(2);
    await r.h.undo();
    r.set(3);
    expect(r.h.next.redo).toBeNull();
    await r.h.undo();
    expect(r.get()).toBe(1);
  });
  it('remembers only so many', async () => {
    const r = rig();
    for (let v = 1; v <= 8; v++) r.set(v, `n${v}`);
    let n = 0;
    while (await r.h.undo()) n++;
    expect(n).toBe(5);
    expect(r.get()).toBe(3);
  });
});
