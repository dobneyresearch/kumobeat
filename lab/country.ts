// Country's rhythm section (16 Dec, the author: "very plodding and dull - lacks country's sort of sense of fun. It's all in the rhythm
// section"). The same songs with country's old drummer and bass (the pub band's: 8th hats, tambourine, brushed 16ths; oom-pah on every
// beat) and its new ones (a train beat or a two-step; a two-beat bass running into the chords). The guitar, the tune and the singer are
// the same in both. Five songs, from the first verse into the chorus, levelled to −16 LUFS, the two hidden behind A and B. Saved to
// docs/feasibility/listening/country-v1.json.
import { makeRng } from '../src/core/rng.ts';
import type { Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import type { Family } from '../src/families/types.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';

/** Five country songs. */
const STYLES = ['country-1', 'country-2', 'country-3', 'country-4', 'country-5'];
const COUNTRY = FAMILIES['country']!;
/** Country's old rhythm section: the pub band's drummer and the oom-pah bass. */
const BEFORE: Family = { ...COUNTRY, groove: 'folk', playing: { ...COUNTRY.playing, bass: 'oompah' } };
const RATINGS = [['like', 'Like it'], ['fine', 'Fine'], ['dislike', 'Don’t like']] as const;
type Rating = (typeof RATINGS)[number][0];
type Way = 'before' | 'now';
const WAYS: readonly Way[] = ['before', 'now'];
const NAMES: Record<Way, string> = { before: 'before: the pub drummer, oom-pah bass', now: 'now: train beat or two-step, two-beat bass' };
const LETTERS = 'AB';
interface Answer {
  id: string;
  seed: number;
  /** Which way is behind each letter. */
  order: Way[];
  ratings: Partial<Record<Way, Rating>>;
  best?: Way;
}
const VERSION = 1;
const KEY = `kumobeat.country-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

function songs(): Answer[] {
  const start = makeRng(20261216 + VERSION, 'country/first').int(0, 1);
  return STYLES.map((id, k) => {
    const order: Way[] = (k + start) % 2 ? ['now', 'before'] : ['before', 'now'];
    return { id, seed: makeRng(20261216 + VERSION, `country/${id}`).int(1, 99999), order, ratings: {} };
  });
}

/** From the start of the first verse to eight bars into the chorus after it (at most 28 bars). */
async function clip(p: Answer, way: Way, ctx: BaseAudioContext): Promise<AudioBuffer> {
  const r = await render(p, way, false);
  const gain = Math.min(10 ** ((-16 - loudness(r.mix, 48000).integrated) / 20), 10 ** ((-1 - truePeak(r.mix)) / 20));
  const out = ctx.createBuffer(2, r.mix[0].length, 48000);
  r.mix.forEach((x, c) => out.copyToChannel(x.map((v) => v * gain) as Float32Array<ArrayBuffer>, c));
  return out;
}

function render(p: Answer, way: Way, stems: boolean) {
  const family = way === 'before' ? BEFORE : COUNTRY;
  const steering: Steering = { energy: null, mood: family.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: true, hook: 'voice' };
  return renderPiece({
    piece: { family, seed: p.seed },
    steering,
    trims: {},
    tempoScale: 1,
    stems,
    seconds: 1,
    part: (all) => {
      const from = Math.max(0, all.findIndex((b) => b.section.kind !== 'drop' && /verse/.test(b.section.template)));
      const into = all.findIndex((b, i) => i > from && b.section.kind === 'drop');
      return [from, Math.min(all.length, from + 28, into < 0 ? from + 16 : into + 8)];
    },
  });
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
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: `country-v${VERSION}`, version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
}

const ALL = songs();
// (Best counts as rated.)
const complete = (a?: Answer) => !!a && !!a.best && WAYS.every((w) => a.ratings[w] || a.best === w);

function show(): void {
  stop();
  const next = ALL.find((p) => !complete(answers[p.id]));
  if (!next) return result();
  const p = (answers[next.id] ??= next);
  $('#status').textContent = `Country · song ${ALL.indexOf(next) + 1} of ${ALL.length}`;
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
    t.insertAdjacentHTML('beforeend', `<tr><td>${p.id.replace('country-', 'Song ')}</td>${WAYS.map((w) => `<td>${a.ratings[w] ?? ''}${a.best === w ? ' ★' : ''}</td>`).join('')}</tr>`);
  }
  $('#result').replaceChildren(t);
}

// The check (?auto=1): the songs, every way of one rendered, levelled and different; the page answered through.
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
    try {
      const kept = localStorage.getItem(KEY);
      check('the songs, the same every time, each way hidden in its own order', ALL.length === STYLES.length && JSON.stringify(songs()) === JSON.stringify(ALL) && ALL.every((p) => new Set(p.order).size === 2), ALL.map((p) => `${p.id} ${p.order.map((w) => w[0]).join('')}`).join('; '));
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
