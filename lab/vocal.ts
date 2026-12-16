// The voice, produced (16 Dec, the author: "Add the production elements - I think they are worth doing"). The sung lead as it was,
// produced lightly (compressed, brought forward, on a plate) and fully (with a double in the choruses and echoes thrown off the ends
// of lines): fx/vocal.ts. Five sung styles, each from the verse before its first chorus to the chorus's end, the voice leading, levelled
// to −16 LUFS, the three hidden behind A to C. Saved to docs/feasibility/listening/vocal-v1.json.
import { makeRng } from '../src/core/rng.ts';
import type { Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';
import type { Trims } from '../src/sound/session.ts';

/** The songs: pop and song styles where a singer usually leads. */
const STYLES = ['britpop', 'motown', 'euro-disco', 'soul-ballad', 'country'];
const RATINGS = [['like', 'Like it'], ['fine', 'Fine'], ['dislike', 'Don’t like']] as const;
type Rating = (typeof RATINGS)[number][0];
type Way = 'sung' | 'light' | 'full';
const WAYS: readonly Way[] = ['sung', 'light', 'full'];
const AMOUNT: Record<Way, number> = { sung: 0, light: 0.5, full: 1 };
const NAMES: Record<Way, string> = { sung: 'as sung (now)', light: 'light: compressed, forward, a plate', full: 'full: and a double, echo throws' };
const LETTERS = 'ABC';
interface Answer {
  id: string;
  seed: number;
  /** Which way is behind each letter. */
  order: Way[];
  ratings: Partial<Record<Way, Rating>>;
  best?: Way;
}
const VERSION = 1;
const KEY = `kumobeat.vocal-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

function songs(): Answer[] {
  return STYLES.filter((id) => FAMILIES[id]).map((id) => {
    const rng = makeRng(20261216 + VERSION, `vocal/${id}`);
    const order = [...WAYS];
    for (let i = order.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return { id, seed: rng.int(1, 99999), order, ratings: {} };
  });
}

/** From four bars before the first chorus to its end (at most 14 bars of it). */
async function clip(p: Answer, way: Way, ctx: BaseAudioContext): Promise<AudioBuffer> {
  const r = await render(p, way, false);
  const gain = Math.min(10 ** ((-16 - loudness(r.mix, 48000).integrated) / 20), 10 ** ((-1 - truePeak(r.mix)) / 20));
  const out = ctx.createBuffer(2, r.mix[0].length, 48000);
  r.mix.forEach((x, c) => out.copyToChannel(x.map((v) => v * gain) as Float32Array<ArrayBuffer>, c));
  return out;
}

function render(p: Answer, way: Way, stems: boolean, trims: Trims = {}) {
  const family = FAMILIES[p.id]!;
  const steering: Steering = { energy: null, mood: family.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: true, hook: 'voice', produced: AMOUNT[way] };
  return renderPiece({
    piece: { family, seed: p.seed },
    steering,
    trims,
    tempoScale: 1,
    stems,
    seconds: 1,
    part: (all) => {
      const into = all.findIndex((b) => b.section.kind === 'drop');
      if (into < 0) return [0, Math.min(all.length, 16)];
      let end = into;
      while (end < all.length && all[end]!.section.kind === 'drop' && end - into < 14) end++;
      return [Math.max(0, into - 4), end];
    },
  });
}

/**
 * What can be measured of the lead singer (the lead's stem with the backing singers and answers silenced): how
 * squeezed it is (its peak over its loudness, the PLR, dB: compression brings it down), how far it sits under the whole
 * mix (integrated, LU), and how much of it is in the presence band (2–5 kHz, share of its energy, dB).
 */
async function measure(p: Answer, way: Way): Promise<{ plr: number; under: number; presence: number }> {
  // (The backing singers and answers silent: the singer alone, with their plate and echoes.)
  const r = await render(p, way, true, { answers: -80 });
  const lead = r.stems!.lead;
  const fs = 48000;
  const off = new OfflineAudioContext(1, lead[0].length, fs);
  const buf = off.createBuffer(1, lead[0].length, fs);
  buf.copyToChannel(lead[0].map((v, i) => (v + lead[1][i]!) / 2) as Float32Array<ArrayBuffer>, 0);
  const src = off.createBufferSource();
  src.buffer = buf;
  const hp = off.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2000;
  const lp = off.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5000;
  src.connect(hp).connect(lp).connect(off.destination);
  src.start();
  const band = (await off.startRendering()).getChannelData(0);
  let all = 0;
  let mid = 0;
  for (let i = 0; i < band.length; i++) {
    all += ((lead[0][i]! + lead[1][i]!) / 2) ** 2;
    mid += band[i]! ** 2;
  }
  return { plr: truePeak(lead) - loudness(lead, fs).integrated, under: loudness(lead, fs).integrated - loudness(r.mix, fs).integrated, presence: 10 * Math.log10(mid / all) };
}

let audio: AudioContext | null = null;
const clips = new Map<string, Promise<AudioBuffer>>();
const clipFor = (p: Answer, w: Way): Promise<AudioBuffer> => {
  const key = `${p.id}/${w}`;
  let c = clips.get(key);
  if (!c) clips.set(key, (c = clip(p, w, (audio ??= new AudioContext({ sampleRate: 48000 })))));
  return c;
};
let playing: { src: AudioBufferSourceNode; which: Way } | null = null;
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
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: `vocal-v${VERSION}`, version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
}

const ALL = songs();
// (Best counts as rated.)
const complete = (a?: Answer) => !!a && !!a.best && WAYS.every((w) => a.ratings[w] || a.best === w);

function show(): void {
  stop();
  const next = ALL.find((p) => !complete(answers[p.id]));
  if (!next) return result();
  const p = (answers[next.id] ??= next);
  $('#status').textContent = `${FAMILIES[p.id]!.name} · song ${ALL.indexOf(next) + 1} of ${ALL.length}`;
  const card = document.createElement('div');
  card.className = 'pair';
  p.order.forEach((w, i) => {
    const letter = LETTERS[i]!;
    const row = document.createElement('div');
    row.className = 'way';
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'respond play';
    play.textContent = `▶ ${letter}`;
    play.addEventListener('click', () => void (async () => {
      const was = playing?.which;
      stop();
      for (const b of card.querySelectorAll<HTMLButtonElement>('.play')) b.textContent = b.textContent!.replace('■', '▶');
      if (was === w) return;
      play.textContent = 'Getting ready…';
      const buffer = await clipFor(p, w);
      if (!play.isConnected) return;
      await audio!.resume();
      const src = audio!.createBufferSource();
      src.buffer = buffer;
      src.connect(audio!.destination);
      src.start();
      playing = { src, which: w };
      play.textContent = `■ ${letter}`;
      src.addEventListener('ended', () => {
        if (playing?.src === src) playing = null;
        play.textContent = `▶ ${letter}`;
      });
    })());
    const rate = document.createElement('div');
    rate.className = 'row';
    for (const [r, label] of RATINGS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(p.ratings[w] === r));
      b.addEventListener('click', () => {
        p.ratings[w] = r;
        keep();
        for (const x of rate.querySelectorAll('button:not(.best)')) x.setAttribute('aria-pressed', String(x === b));
        ready();
      });
      rate.append(b);
    }
    const best = document.createElement('button');
    best.type = 'button';
    best.className = 'best';
    best.textContent = 'Best';
    best.setAttribute('aria-pressed', String(p.best === w));
    best.addEventListener('click', () => {
      p.best = w;
      keep();
      for (const x of card.querySelectorAll('.best')) x.setAttribute('aria-pressed', String(x === best));
      ready();
    });
    rate.append(best);
    row.append(play, rate);
    card.append(row);
  });
  const next2 = document.createElement('button');
  next2.type = 'button';
  next2.className = 'respond next';
  next2.textContent = 'Next song';
  next2.disabled = true;
  next2.addEventListener('click', show);
  const hint = document.createElement('p');
  hint.className = 'hint';
  const ready = () => {
    next2.disabled = !complete(p);
    const missing = p.order.map((w, i) => (p.ratings[w] || p.best === w ? '' : LETTERS[i])).filter(Boolean);
    hint.textContent = next2.disabled ? [missing.length ? `Still to rate: ${missing.join(', ')}.` : '', p.best ? '' : 'Mark one Best.'].filter(Boolean).join(' ') : '';
  };
  ready();
  card.append(next2, hint);
  $('#pair').replaceChildren(card);
  // Get the first ready while the page is read.
  void clipFor(p, p.order[0]!);
}

function result(): void {
  $('#pair').replaceChildren();
  $('#status').textContent = 'All done: thank you. Here is which was which.';
  const t = document.createElement('table');
  t.innerHTML = `<tr><th>Song</th>${WAYS.map((w) => `<th>${NAMES[w]}</th>`).join('')}</tr>`;
  for (const p of ALL) {
    const a = answers[p.id]!;
    t.insertAdjacentHTML('beforeend', `<tr><td>${FAMILIES[p.id]!.name}</td>${WAYS.map((w) => `<td>${a.ratings[w] ?? ''}${a.best === w ? ' ★' : ''}</td>`).join('')}</tr>`);
  }
  $('#result').replaceChildren(t);
}

// The check (?auto=1): the songs, every way of one rendered, levelled and different; the page answered through.
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('measure') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    for (const p of ALL) {
      const m = await Promise.all(WAYS.map((w) => measure(p, w)));
      results.push({ name: p.id, ok: true, detail: WAYS.map((w, i) => `${w}: PLR ${m[i]!.plr.toFixed(1)} dB, lead ${m[i]!.under.toFixed(1)} LU to the mix, presence ${m[i]!.presence.toFixed(1)} dB`).join(' | ') });
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
    try {
      const kept = localStorage.getItem(KEY);
      check('the songs, the same every time, each way hidden in its own order', ALL.length === STYLES.length && JSON.stringify(songs()) === JSON.stringify(ALL) && ALL.every((p) => new Set(p.order).size === 3), ALL.map((p) => `${p.id} ${p.order.map((w) => w[0]).join('')}`).join('; '));
      const off = new OfflineAudioContext(2, 1, 48000);
      const p = ALL[0]!;
      const got = await Promise.all(WAYS.map((w) => clip(p, w, off)));
      const l = got.map((x) => loudness([x.getChannelData(0), x.getChannelData(1)], 48000).integrated);
      let differ = true;
      for (let i = 1; i < got.length; i++) {
        const u = got[0]!.getChannelData(0), v = got[i]!.getChannelData(0);
        let d = 0;
        for (let k = 0; k < Math.min(u.length, v.length); k += 7) d += Math.abs(u[k]! - v[k]!);
        if (d < 1) differ = false;
      }
      check('every way rendered, levelled, between ten and seventy seconds, and different', Math.max(...l) - Math.min(...l) < 1 && got.every((x) => x.duration > 10 && x.duration < 70) && differ, `${l.map((x) => x.toFixed(1)).join('/')} LUFS, ${got.map((x) => x.duration.toFixed(1)).join('/')} s`);
      answers = {};
      show();
      for (const row of document.querySelectorAll('.way')) row.querySelector<HTMLButtonElement>('.row button')!.click();
      document.querySelector<HTMLButtonElement>('.best')!.click();
      check('rated and the best marked: the next song', /song 2 of/.test(($('.next') as HTMLButtonElement).disabled ? '' : (document.querySelector<HTMLButtonElement>('.next')!.click(), $('#status').textContent!)), $('#status').textContent);
      if (kept === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, kept);
      clearTimeout(saving);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else show();
