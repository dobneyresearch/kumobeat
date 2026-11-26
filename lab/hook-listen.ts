// A short blind test of the hook written first (26 Nov, the author: "keep it as a variation option"; short clips, after finding the
// verse's long ones hard: "I get caught listening to the verse, not the transition"). One chorus of a piece twice: its chords
// chosen first and the hook written over them, or its hook written first and chords found for it. Which is which is hidden. Saved
// to docs/feasibility/listening/hook-listen.json.
import { compose } from '../src/compose/compose.ts';
import { fullHook } from '../src/compose/players.ts';
import { makeRng } from '../src/core/rng.ts';
import { writeOut, type Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import type { Family } from '../src/families/types.ts';
import { hookFor } from '../src/app/route.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';

const STYLES = ['motown', 'british-beat', 'country'];
const WORDS = ['Love', 'Catchy', 'Dull', 'Cheesy', 'Ugh'] as const;
const CHOICES = [['a2', 'A, clearly'], ['a1', 'A, slightly'], ['same', 'No difference'], ['b1', 'B, slightly'], ['b2', 'B, clearly']] as const;
type Choice = (typeof CHOICES)[number][0];
interface Answer {
  id: string;
  style: string;
  seed: number;
  /** The hook's length in bars (a cycle: four, or eight). */
  bars: number;
  /** Which is the hook written first. */
  fresh: 'A' | 'B';
  choice?: Choice;
  words: { a: string[]; b: string[] };
  seconds?: number;
}
// (2: the hook-first hooks play games with their rhythm, 26 Nov; the first round's answers are in hook-listen-v1.json.)
const VERSION = 2;
const KEY = `kumobeat.hook-listen-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

/** Chords first, as most pieces are; or the hook first, its chords found for it. */
// (Not hook first at all: since 26 Nov every style with the verse writes some hooks first unless told not to.)
const chordsFirst = (f: Family): Family => ({ ...f, hookFirst: 0 });
const hookFirst = (f: Family): Family => ({ ...f, hookFirst: 1 });

/** The fifteen pairs, the same every time: five pieces of each style. */
export function pairs(): Answer[] {
  const out: Answer[] = [];
  for (const style of STYLES) {
    const family = FAMILIES[style]!;
    const rng = makeRng(20261126 + VERSION, `hook-listen/${style}`);
    for (let k = 0; k < 5; k++) {
      const seed = rng.int(1, 99999);
      const bars = compose(hookFirst(family), seed, { mood: family.intent.mood ?? 0.5 }).motif.segments.length * 2;
      out.push({ id: `${style}/${seed}`, style, seed, bars, fresh: rng.chance(0.5) ? 'A' : 'B', words: { a: [], b: [] } });
    }
  }
  return out.map((p, i) => ({ p, k: (i % 5) * 3 + Math.floor(i / 5) })).sort((x, y) => x.k - y.k).map((x) => x.p);
}

/** The first full chorus, one time round its hook (four or eight bars), at −16 LUFS. */
async function clip(p: Answer, fresh: boolean, ctx: BaseAudioContext): Promise<AudioBuffer> {
  const own = FAMILIES[p.style]!;
  const family = fresh ? hookFirst(own) : chordsFirst(own);
  const steering: Steering = { energy: null, mood: own.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: false, hook: hookFor(own, p.seed) };
  const bars = compose(family, p.seed, { mood: own.intent.mood ?? 0.5 }).motif.segments.length * 2;
  const r = await renderPiece({
    piece: { family, seed: p.seed },
    steering,
    trims: {},
    tempoScale: 1,
    stems: false,
    seconds: 1,
    part: (all) => {
      const at = Math.max(0, all.findIndex((b) => fullHook(b.section)));
      return [at, Math.min(all.length, at + bars)];
    },
  });
  const gain = Math.min(10 ** ((-16 - loudness(r.mix, 48000).integrated) / 20), 10 ** ((-1 - truePeak(r.mix)) / 20));
  const out = ctx.createBuffer(2, r.mix[0].length, 48000);
  r.mix.forEach((x, c) => out.copyToChannel(x.map((v) => v * gain) as Float32Array<ArrayBuffer>, c));
  return out;
}

let audio: AudioContext | null = null;
const clips = new Map<string, Promise<AudioBuffer>>();
const clipFor = (p: Answer, w: 'a' | 'b'): Promise<AudioBuffer> => {
  const key = `${p.id}/${w}`;
  let c = clips.get(key);
  if (!c) clips.set(key, (c = clip(p, (w === 'a') === (p.fresh === 'A'), (audio ??= new AudioContext({ sampleRate: 48000 })))));
  return c;
};
let playing: { src: AudioBufferSourceNode; which: string; at: number; seconds: number } | null = null;
function stop(): void {
  try {
    playing?.src.stop();
  } catch {
    // Already over.
  }
  playing = null;
}

let saving = 0;
function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(answers));
  } catch {
    // For this visit.
  }
  clearTimeout(saving);
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: `hook-listen-v${VERSION}`, version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
}

const ALL = pairs();
const done = () => ALL.filter((p) => answers[p.id]?.choice).length;
let now = 0;

function show(): void {
  stop();
  const next = ALL.find((p) => !answers[p.id]?.choice);
  if (!next) return result();
  const p = (answers[next.id] ??= next);
  now = performance.now();
  $('#status').textContent = `${FAMILIES[p.style]!.name}, a chorus · pair ${ALL.indexOf(next) + 1} of ${ALL.length}`;
  const pair = document.createElement('div');
  pair.className = 'pair';
  const two = document.createElement('div');
  two.className = 'two';
  for (const w of ['a', 'b'] as const) {
    const one = document.createElement('div');
    one.className = 'one';
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'respond play';
    play.dataset.which = w;
    play.textContent = `▶ ${w.toUpperCase()}`;
    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('span');
    bar.append(fill);
    play.addEventListener('click', () => void (async () => {
      const was = playing?.which;
      stop();
      if (was === w) return;
      play.textContent = 'Getting ready…';
      const buffer = await clipFor(p, w);
      play.textContent = `▶ ${w.toUpperCase()}`;
      if (!play.isConnected) return;
      await audio!.resume();
      stop();
      const src = audio!.createBufferSource();
      src.buffer = buffer;
      src.connect(audio!.destination);
      src.start();
      playing = { src, which: w, at: audio!.currentTime, seconds: buffer.duration };
      (function tick() {
        if (playing?.src !== src) return void (fill.style.width = '0');
        fill.style.width = `${Math.min(100, (100 * (audio!.currentTime - playing.at)) / playing.seconds)}%`;
        requestAnimationFrame(tick);
      })();
    })());
    const words = document.createElement('div');
    words.className = 'row';
    for (const word of WORDS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = word;
      b.setAttribute('aria-pressed', String(p.words[w].includes(word)));
      b.addEventListener('click', () => {
        p.words[w] = p.words[w].includes(word) ? p.words[w].filter((x) => x !== word) : [...p.words[w], word];
        b.setAttribute('aria-pressed', String(p.words[w].includes(word)));
        keep();
      });
      words.append(b);
    }
    one.append(play, bar, words);
    two.append(one);
  }
  const choose = document.createElement('div');
  choose.className = 'row choose';
  for (const [id, name] of CHOICES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.choice = id;
    b.textContent = name;
    b.addEventListener('click', () => {
      p.choice = id;
      p.seconds = Math.round((performance.now() - now) / 1000);
      keep();
      show();
    });
    choose.append(b);
  }
  pair.append(two, choose);
  // A wrong press put right (26 Nov, the author: "I mis-pressed on item 4"): any answer can be taken back and heard again.
  const answered = ALL.filter((x) => answers[x.id]?.choice);
  if (answered.length) {
    const redo = document.createElement('details');
    redo.className = 'redo';
    const sum = document.createElement('summary');
    sum.textContent = 'Change an answer';
    const row = document.createElement('div');
    row.className = 'row';
    answered.forEach((x) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.redo = x.id;
      b.textContent = `${ALL.indexOf(x) + 1}. ${FAMILIES[x.style]!.name}`;
      b.addEventListener('click', () => {
        delete answers[x.id]!.choice;
        delete answers[x.id]!.seconds;
        keep();
        show();
      });
      row.append(b);
    });
    redo.append(sum, row);
    pair.append(redo);
  }
  $('#pair').replaceChildren(pair);
  void clipFor(p, 'a').then(() => clipFor(p, 'b')).then(() => {
    const after = ALL.find((x) => x.id !== p.id && !answers[x.id]?.choice);
    if (after) void clipFor((answers[after.id] ??= after), 'a').then(() => clipFor(answers[after.id]!, 'b'));
  });
}

const freshWon = (a: Answer) => a.choice && a.choice !== 'same' && a.choice[0]!.toUpperCase() === a.fresh;
function result(): void {
  stop();
  $('#status').textContent = 'All done. Thank you.';
  $('#pair').replaceChildren();
  const box = document.createElement('div');
  box.className = 'pair';
  const list = Object.values(answers).filter((a) => a.choice);
  const decided = list.filter((a) => a.choice !== 'same');
  const h = document.createElement('h2');
  h.textContent = `You chose the hook written first in ${decided.filter(freshWon).length} of ${decided.length}${list.length > decided.length ? ` (no difference in ${list.length - decided.length})` : ''}.`;
  const ul = document.createElement('ul');
  for (const p of ALL) {
    const a = answers[p.id]!;
    const li = document.createElement('li');
    li.textContent = `${FAMILIES[a.style]!.name} (${a.bars}-bar hook): ${a.choice === 'same' ? 'no difference' : freshWon(a) ? 'the hook first' : 'the chords first'}${[...a.words.a.map((w) => `A ${w.toLowerCase()}`), ...a.words.b.map((w) => `B ${w.toLowerCase()}`)].map((w) => ` · ${w}`).join('')}`;
    ul.append(li);
  }
  box.append(h, ul);
  $('#result').replaceChildren(box);
}

const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
    try {
      const kept = localStorage.getItem(KEY);
      check('fifteen pairs, the same every time, the hook first first about half the time', ALL.length === 15 && new Set(ALL.map((p) => p.id)).size === 15 && JSON.stringify(pairs()) === JSON.stringify(ALL) && Math.abs(ALL.filter((p) => p.fresh === 'A').length - 7.5) <= 4, `hook first as A in ${ALL.filter((p) => p.fresh === 'A').length}; bars ${ALL.map((p) => p.bars).join(' ')}`);
      const one = ALL[0]!;
      const a = compose(hookFirst(FAMILIES[one.style]!), one.seed).sketch;
      const b = compose(chordsFirst(FAMILIES[one.style]!), one.seed).sketch;
      check('one is the hook first, the other chords first, and their chords differ', a.progression.note === 'found for the hook' && b.progression.note !== 'found for the hook' && !b.hookFirst, `${a.progression.chords.map((c) => c.symbol).join(' ')} / ${b.progression.chords.map((c) => c.symbol).join(' ')}`);
      const levels: string[] = [];
      let level = true;
      let differ = true;
      const off = new OfflineAudioContext(2, 1, 48000);
      for (const p of [ALL[0]!, ALL[1]!, ALL[2]!]) {
        const [x1, x2] = [await clip(p, true, off), await clip(p, false, off)];
        const l = [x1, x2].map((x) => loudness([x.getChannelData(0), x.getChannelData(1)], 48000).integrated);
        if (Math.abs(l[0]! - l[1]!) > 1 || Math.min(x1.duration, x2.duration) < 5 || Math.max(x1.duration, x2.duration) > 22) level = false;
        const u = x1.getChannelData(0), v = x2.getChannelData(0);
        let d = 0;
        for (let i = 0; i < Math.min(u.length, v.length); i += 7) d += Math.abs(u[i]! - v[i]!);
        if (d < 1) differ = false;
        levels.push(`${p.id} ${l.map((x) => x.toFixed(1)).join('/')} LUFS ${x1.duration.toFixed(1)}/${x2.duration.toFixed(1)} s`);
      }
      check('short (a hook’s time round), the same loudness, and different', level && differ, levels.join('; '));
      answers = Object.fromEntries(ALL.slice(0, 3).map((p) => [p.id, { ...p, choice: 'a1' as const }]));
      show();
      document.querySelector<HTMLButtonElement>(`[data-redo="${ALL[1]!.id}"]`)!.click();
      check('a wrong press taken back: that pair comes again', !answers[ALL[1]!.id]!.choice && /pair 2 of 15/.test($('#status').textContent!), $('#status').textContent);
      answers = Object.fromEntries(ALL.slice(0, 14).map((p) => [p.id, { ...p, choice: 'a1' as const }]));
      show();
      document.querySelector<HTMLButtonElement>('[data-choice="b2"]')!.click();
      check('the last answered, the result shown', /chose the hook written first in \d+ of 15/.test($('#result').textContent!), $('#result h2').textContent);
      if (kept === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, kept);
      clearTimeout(saving);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else show();
