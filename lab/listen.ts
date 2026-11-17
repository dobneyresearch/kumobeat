// Blind A/B listening test. Each comparison changes one thing and is asked several times in shuffled order,
// with sides swapped at random, so a real preference (3 of 3) can be told from a guess. Nothing is revealed
// until the end. The current test is ?set=drums (the default); ?set=piano and ?set=first replay earlier ones.

import { makeRng } from '../src/core/rng.ts';
import { loopInfo } from './proof-loop.ts';
import { LEAD_IN, renderVariant, SAMPLE_RATE, type Variant } from './render.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

interface Comparison {
  id: string;
  /** What changes, shown at the end. */
  change: string;
  original: Variant;
  changed: Variant;
}

const PIANO: Variant = { sound: { keys: 'piano' } };
/** The first test was run with the FM electric piano, before the grand piano became the default. */
const EP: Variant = { sound: { keys: 'epiano' } };

const BOOMBAP: Variant = { loop: { style: 'boombap' } };
const BOOMBAP_KIT: Variant = { loop: { style: 'boombap' }, sound: { drums: 'recorded' } };

const SETS: Record<string, { comparisons: Comparison[]; repeats: number }> = {
  drums: {
    repeats: 3,
    comparisons: [
      { id: 'house-perc', change: 'Euro house: recorded clap, shaker and congas instead of synthesised ones', original: {}, changed: { sound: { perc: 'recorded' } } },
      { id: 'hiphop-kit', change: 'boom-bap: the recorded drum kit instead of a synthesised 808-style kit', original: BOOMBAP, changed: BOOMBAP_KIT },
      { id: 'hiphop-groove', change: 'boom-bap: a lazy, human groove (snare and keys behind the beat) instead of the grid', original: BOOMBAP_KIT, changed: { ...BOOMBAP_KIT, loop: { style: 'boombap', groove: 1 } } },
    ],
  },
  piano: {
    repeats: 3,
    comparisons: [
      { id: 'piano-keys', change: 'chords on the sampled grand piano instead of the synthesised electric piano', original: { sound: { keys: 'epiano' } }, changed: PIANO },
      { id: 'piano-hook', change: 'the hook on the grand piano instead of the synth pluck (chords on piano in both)', original: PIANO, changed: { sound: { keys: 'piano', hook: 'piano' } } },
      { id: 'piano-riff', change: 'a syncopated piano riff instead of block chords (piano in both)', original: PIANO, changed: { ...PIANO, loop: { keys: 'riff' } } },
      { id: 'groove', change: 'the order-map groove: looser timing and dynamics (piano in both)', original: PIANO, changed: { ...PIANO, loop: { groove: 1 } } },
    ],
  },
  first: {
    repeats: 1,
    comparisons: [
      { id: 'warmth', change: 'warmth: tape, drift, room, softer keys', original: EP, changed: { sound: { keys: 'epiano', warm: true }, loop: { drift: 6 } } },
      { id: 'harmony', change: 'chords: Am9–Dm9–Fmaj9–E7♭9', original: EP, changed: { ...EP, loop: { harmony: 'rich' } } },
      { id: 'keys', change: 'keys: a syncopated riff', original: EP, changed: { ...EP, loop: { keys: 'riff' } } },
      { id: 'groove', change: 'groove: the order map', original: EP, changed: { ...EP, loop: { groove: 1 } } },
      { id: 'darker', change: 'a darker top end', original: EP, changed: { sound: { keys: 'epiano', air: -10, hatTop: 7000 } } },
    ],
  },
};

interface Trial {
  comparison: Comparison;
  changeIsA: boolean;
  firstHeard?: 'A' | 'B';
}

interface Answer {
  id: string;
  /** true: preferred the change; false: preferred the original; null: couldn't tell. */
  preferredChange: boolean | null;
  changeWasA: boolean;
  firstHeard: 'A' | 'B';
  secondsOnA: number;
  secondsOnB: number;
}

const setName = new URLSearchParams(location.search).get('set') ?? 'drums';
const set = SETS[setName] ?? SETS.drums!;
const rng = makeRng(Date.now(), 'listening-order');

/** Every comparison `repeats` times, shuffled, never the same comparison twice in a row where avoidable. */
function makeTrials(): Trial[] {
  const pool: Trial[] = [];
  for (const comparison of set.comparisons) {
    for (let r = 0; r < set.repeats; r++) pool.push({ comparison, changeIsA: rng.chance(0.5) });
  }
  for (let attempt = 0; attempt < 50; attempt++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    if (pool.every((t, i) => i === 0 || t.comparison.id !== pool[i - 1]!.comparison.id)) break;
  }
  return pool;
}

let ctx: AudioContext;
const trials = makeTrials();
let index = 0;
const answers: Answer[] = [];
let playing: ReturnType<typeof playPair> | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();

/** Render each distinct variant once. */
function toBuffer(variant: Variant): Promise<AudioBuffer> {
  const key = JSON.stringify(variant);
  let b = buffers.get(key);
  if (!b) {
    b = renderVariant(variant, 2).then(({ channels }) => {
      const buffer = ctx.createBuffer(2, channels[0]!.length, SAMPLE_RATE);
      channels.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i));
      return buffer;
    });
    buffers.set(key, b);
  }
  return b;
}

/** Play two buffers in sync, looping the second pass of the loop (so reverb tails carry over), one audible. */
function playPair(a: AudioBuffer, b: AudioBuffer, loopSeconds: number) {
  const start = ctx.currentTime + 0.1;
  const gains = [a, b].map((buffer, i) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = LEAD_IN + loopSeconds;
    src.loopEnd = LEAD_IN + 2 * loopSeconds;
    const g = ctx.createGain();
    g.gain.value = i === 0 ? 1 : 0;
    src.connect(g).connect(ctx.destination);
    src.start(start);
    return { src, g };
  });
  let side: 'A' | 'B' = 'A';
  const seconds = [0, 0];
  let since = performance.now();
  const account = () => {
    const now = performance.now();
    seconds[side === 'A' ? 0 : 1]! += (now - since) / 1000;
    since = now;
  };
  return {
    select(next: 'A' | 'B') {
      account();
      side = next;
      const t = ctx.currentTime;
      gains[0]!.g.gain.setTargetAtTime(next === 'A' ? 1 : 0, t, 0.01);
      gains[1]!.g.gain.setTargetAtTime(next === 'B' ? 1 : 0, t, 0.01);
      $('#hearA').setAttribute('aria-pressed', String(next === 'A'));
      $('#hearB').setAttribute('aria-pressed', String(next === 'B'));
    },
    stop() {
      account();
      for (const { src, g } of gains) {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        src.stop(ctx.currentTime + 0.2);
      }
    },
    times: () => {
      account();
      return [seconds[0]!, seconds[1]!] as [number, number];
    },
  };
}

function setChoicesEnabled(on: boolean): void {
  for (const id of ['#pickA', '#pickB', '#pickNone', '#hearA', '#hearB']) $<HTMLButtonElement>(id).disabled = !on;
}

async function ask(): Promise<void> {
  const trial = trials[index]!;
  $('#progress').textContent = `Question ${index + 1} of ${trials.length} · preparing…`;
  setChoicesEnabled(false);
  const { original, changed } = trial.comparison;
  const [bufA, bufB] = await Promise.all([toBuffer(trial.changeIsA ? changed : original), toBuffer(trial.changeIsA ? original : changed)]);
  // Prepare the next question's sounds while this one plays.
  const next = trials[index + 1];
  if (next) {
    void toBuffer(next.comparison.original);
    void toBuffer(next.comparison.changed);
  }
  playing = playPair(bufA, bufB, loopInfo(original.loop).seconds);
  // Start on a random side: in test 3, A (always heard first) was picked 7 times out of 8.
  trial.firstHeard = rng.chance(0.5) ? 'A' : 'B';
  playing.select(trial.firstHeard);
  $('#progress').textContent = `Question ${index + 1} of ${trials.length} · listen to both, then pick`;
  setChoicesEnabled(true);
}

async function pick(side: 'A' | 'B' | null): Promise<void> {
  if (!playing) return;
  const trial = trials[index]!;
  const [secondsOnA, secondsOnB] = playing.times();
  playing.stop();
  playing = null;
  answers.push({
    id: trial.comparison.id,
    preferredChange: side === null ? null : (side === 'A') === trial.changeIsA,
    changeWasA: trial.changeIsA,
    firstHeard: trial.firstHeard ?? 'A',
    secondsOnA,
    secondsOnB,
  });
  index += 1;
  if (index < trials.length) await ask();
  else await finish();
}

function verdict(changed: number, original: number, total: number): string {
  if (total === 1) return changed ? 'The change' : original ? 'The original' : "Couldn't tell";
  if (changed === total) return 'The change, every time';
  if (original === total) return 'The original, every time';
  if (changed > original) return 'Leaning to the change';
  if (original > changed) return 'Leaning to the original';
  return 'No preference';
}

async function finish(): Promise<void> {
  $('#question').hidden = true;
  $('#done').hidden = false;
  $('#progress').textContent = 'Finished. Thank you.';
  const rows = set.comparisons.map((c) => {
    const mine = answers.filter((a) => a.id === c.id);
    const changed = mine.filter((a) => a.preferredChange === true).length;
    const original = mine.filter((a) => a.preferredChange === false).length;
    return { c, changed, original, total: mine.length };
  });
  $('#summary').innerHTML =
    '<thead><tr><th>Change</th><th>Chose change</th><th>Chose original</th><th>Overall</th></tr></thead><tbody>' +
    rows
      .map((r) => `<tr><td>${r.c.change}</td><td>${r.changed}</td><td>${r.original}</td><td>${verdict(r.changed, r.original, r.total)}</td></tr>`)
      .join('') +
    '</tbody>';
  const auto = new URLSearchParams(location.search).get('auto') === '1';
  const name = `listen-${auto ? 'auto-check' : setName}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const summary = rows.map((r) => ({ id: r.c.id, change: r.c.change, choseChange: r.changed, choseOriginal: r.original, of: r.total }));
  try {
    const res = await fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name, set: setName, summary, answers }) });
    $('#saved').textContent = res.ok ? `Saved as docs/feasibility/listening/${name}.json` : 'Could not save the results.';
  } catch {
    $('#saved').textContent = 'Could not save the results (is the dev server running?).';
  }
}

$<HTMLButtonElement>('#start').addEventListener('click', async (e) => {
  (e.currentTarget as HTMLButtonElement).hidden = true;
  ctx = new AudioContext({ latencyHint: 'interactive' });
  await ctx.resume();
  $('#question').hidden = false;
  await ask();
});
$<HTMLButtonElement>('#hearA').addEventListener('click', () => playing?.select('A'));
$<HTMLButtonElement>('#hearB').addEventListener('click', () => playing?.select('B'));
$<HTMLButtonElement>('#pickA').addEventListener('click', () => void pick('A'));
$<HTMLButtonElement>('#pickB').addEventListener('click', () => void pick('B'));
$<HTMLButtonElement>('#pickNone').addEventListener('click', () => void pick(null));
document.addEventListener('keydown', (e) => {
  if (e.key === 'a' || e.key === 'A') playing?.select('A');
  if (e.key === 'b' || e.key === 'B') playing?.select('B');
});

// Automated run-through for the browser check: answers every question, then reports. Its saved file is named
// listen-auto-check-… and can be deleted.
const autoPort = new URLSearchParams(location.search).get('report');
if (new URLSearchParams(location.search).get('auto') === '1' && autoPort) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const t0 = performance.now();
    try {
      $<HTMLButtonElement>('#start').click();
      while ($<HTMLElement>("#done").hidden) {
        await new Promise((r) => setTimeout(r, 50));
        if (!$<HTMLButtonElement>('#pickA').disabled && playing) {
          await new Promise((r) => setTimeout(r, 300));
          $<HTMLButtonElement>(rng.chance(0.5) ? '#pickA' : '#pickB').click();
        }
        if (performance.now() - t0 > 240000) throw new Error('timed out');
      }
      await new Promise((r) => setTimeout(r, 500));
      results.push({ name: 'Listening test runs through every question', ok: answers.length === trials.length, detail: `${answers.length} of ${trials.length} in ${(performance.now() - t0) / 1000 | 0} s` });
      results.push({ name: 'Each comparison asked the set number of times', ok: set.comparisons.every((c) => answers.filter((a) => a.id === c.id).length === set.repeats), detail: `${set.repeats} each` });
      results.push({ name: 'Results saved', ok: $('#saved').textContent?.startsWith('Saved') ?? false, detail: $('#saved').textContent ?? '' });
    } catch (e) {
      results.push({ name: 'listening run-through completed', ok: false, detail: String(e) });
    }
    await fetch(`http://127.0.0.1:${autoPort}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
