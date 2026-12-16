// The verse, phrased (16 Dec, the author: "I want to continue with the phrasing… Yes. Keep building"). The verse's line as written, and
// as a singer places it: some beat notes pushed ahead of the beat and held over it, some lines led into from the bar before (lines.ts).
// Six sung styles, each from the start of its first verse into the chorus, the voice leading, levelled to −16 LUFS, the two hidden
// behind A and B. Saved to docs/feasibility/listening/lines-v1.json. Round two (lines-v2): the verse now also made words first (its lines
// scanned from a hidden stress pattern) and the chorus's lines breathing; as written against all of it.
import { compose } from '../src/compose/compose.ts';
import { makeRng } from '../src/core/rng.ts';
import type { Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';

/** The songs: pop and song styles where a singer usually leads. */
const STYLES = ['britpop', 'motown', 'euro-pop', 'pop-funk', 'country', 'soul'];
const RATINGS = [['like', 'Like it'], ['fine', 'Fine'], ['dislike', 'Don’t like']] as const;
type Rating = (typeof RATINGS)[number][0];
type Way = 'written' | 'phrased';
const WAYS: readonly Way[] = ['written', 'phrased'];
const NAMES: Record<Way, string> = { written: 'as written (before)', phrased: 'phrased: pushes and pickups' };
const LETTERS = 'AB';
interface Answer {
  id: string;
  seed: number;
  /** Which way is behind each letter. */
  order: Way[];
  ratings: Partial<Record<Way, Rating>>;
  best?: Way;
}
const VERSION = 2;
const KEY = `kumobeat.lines-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

/** The verse's line, as composed, for a seed: as written or phrased. */
function verseLine(id: string, seed: number, plain: boolean): string {
  const c = compose(FAMILIES[id]!, seed, plain ? { plainLines: true } : {});
  const out = [];
  for (let b = 0; b < c.sketch.totalBars; b++) out.push(...c.bar(b).filter((e) => e.role === 'hook'));
  return JSON.stringify(out);
}

function songs(): Answer[] {
  const start = makeRng(20261216 + VERSION, 'lines/first').int(0, 1);
  return STYLES.filter((id) => FAMILIES[id]).map((id, k) => {
    const rng = makeRng(20261216 + VERSION, `lines/${id}`);
    // (Which comes first alternates, from a seeded start.)
    const order: Way[] = (k + start) % 2 ? ['phrased', 'written'] : ['written', 'phrased'];
    // A seed whose verse the phrasing changes (some pieces it leaves as written).
    let seed = rng.int(1, 99999);
    for (let tries = 0; tries < 20 && verseLine(id, seed, true) === verseLine(id, seed, false); tries++) seed = rng.int(1, 99999);
    return { id, seed, order, ratings: {} };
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
  const family = FAMILIES[p.id]!;
  const steering: Steering = { energy: null, mood: family.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: true, hook: 'voice', ...(way === 'written' ? { plainLines: true } : {}) };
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
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: `lines-v${VERSION}`, version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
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
