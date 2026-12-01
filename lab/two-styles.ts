// Two styles in one song: how one band hands over to the other (1 Dec, the author: "the transition to verse/between styles isn't working -
// too big a change in tempo and sound… mid song it snatches at the ear too much… just focusing on the music with the transitions to start
// with - see if we can get the transition/two part music to work"). Each pair from the author's photos, played four ways across the change
// from a verse (the guest's) into the chorus (the host's) and, where it is near, back into the next verse: the whole band at once, handed
// over in turn, the guest's groove on the host's instruments, the guest's drums alone (guest.ts). Which is which is hidden, levelled to
// −16 LUFS. Saved to docs/feasibility/listening/two-styles-v1.json.
// Round two (two-styles-v2, 1 Dec): the groove won round one ("generally it is smoother"), so the groove against the groove with some of the
// guest's own sound: its kit, its drums and bass, its instruments arriving in turn (the author: "We can try it").
import { canInterleave, guestSection, type GuestMode } from '../src/compose/guest.ts';
import { makeRng } from '../src/core/rng.ts';
import type { Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import { hookFor } from '../src/app/route.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';

/** The pairs the author's photos gave (host, guest), and a seed each. */
const PAIRS: [string, string][] = [
  ['britpop', 'minimal'],
  ['deep-house', 'euro-pop'],
  ['reggae', 'boom-bap'],
  ['bossa-nova', 'euro-pop'],
  ['wall-of-sound', 'deep-house'],
  ['bossa-nova', 'deep-house'],
];
const RATINGS = [['smooth', 'Smooth'], ['noticeable', 'Noticeable'], ['snatches', 'Snatches']] as const;
type Rating = (typeof RATINGS)[number][0];
const NAMES: Record<GuestMode, string> = { band: 'the whole band at once', handover: 'handed over in turn', groove: 'its groove on the first style’s instruments', drums: 'its drums alone', kit: 'the groove, on its own drum kit', rhythm: 'the groove, its own drums and bass', arrive: 'the groove, its instruments arriving in turn' };
/** The ways heard in this round. */
const WAYS: readonly GuestMode[] = ['groove', 'kit', 'rhythm', 'arrive'];
interface Answer {
  id: string;
  host: string;
  guest: string;
  seed: number;
  /** Which way is behind each letter. */
  order: GuestMode[];
  ratings: Partial<Record<GuestMode, Rating>>;
  best?: GuestMode;
}
const VERSION = 2;
const KEY = `kumobeat.two-styles-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

function pairs(): Answer[] {
  return PAIRS.filter(([h, g]) => canInterleave(FAMILIES[h]!, FAMILIES[g]!)).map(([host, guest]) => {
    const rng = makeRng(20261201 + VERSION, `two-styles/${host}/${guest}`);
    const order = [...WAYS];
    for (let i = order.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return { id: `${host}+${guest}`, host, guest, seed: rng.int(1, 99999), order, ratings: {} };
  });
}

/** The change from the guest's verse into the host's chorus, and back into the next verse where it is near: about 16 to 28 bars. */
async function clip(p: Answer, mode: GuestMode, ctx: BaseAudioContext): Promise<AudioBuffer> {
  const host = FAMILIES[p.host]!;
  const steering: Steering = { energy: null, mood: host.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: false, hook: hookFor(host, p.seed), guest: p.guest, guestMode: mode, tempoAt: 0.5 };
  const r = await renderPiece({
    piece: { family: host, seed: p.seed },
    steering,
    trims: {},
    tempoScale: 1,
    stems: false,
    seconds: 1,
    part: (all) => {
      const g = (i: number) => guestSection(host, all[i]!.section);
      const into = all.findIndex((_, i) => i > 0 && g(i - 1) && !g(i));
      if (into < 0) return [0, Math.min(all.length, 16)];
      const back = all.findIndex((_, i) => i > into && !g(i - 1) && g(i));
      const end = back > 0 && back - into <= 12 ? back + 6 : into + 8;
      return [Math.max(0, into - 6), Math.min(all.length, end, into + 22)];
    },
  });
  const gain = Math.min(10 ** ((-16 - loudness(r.mix, 48000).integrated) / 20), 10 ** ((-1 - truePeak(r.mix)) / 20));
  const out = ctx.createBuffer(2, r.mix[0].length, 48000);
  r.mix.forEach((x, c) => out.copyToChannel(x.map((v) => v * gain) as Float32Array<ArrayBuffer>, c));
  return out;
}

let audio: AudioContext | null = null;
const clips = new Map<string, Promise<AudioBuffer>>();
const clipFor = (p: Answer, m: GuestMode): Promise<AudioBuffer> => {
  const key = `${p.id}/${m}`;
  let c = clips.get(key);
  if (!c) clips.set(key, (c = clip(p, m, (audio ??= new AudioContext({ sampleRate: 48000 })))));
  return c;
};
let playing: { src: AudioBufferSourceNode; which: GuestMode } | null = null;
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
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: `two-styles-v${VERSION}`, version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
}

const ALL = pairs();
// (Best counts as rated: the author marked one Best and was held at the pair, 1 Dec.)
const complete = (a?: Answer) => !!a && !!a.best && WAYS.every((m) => a.ratings[m] || a.best === m);

function show(): void {
  stop();
  const next = ALL.find((p) => !complete(answers[p.id]));
  if (!next) return result();
  const p = (answers[next.id] ??= next);
  $('#status').textContent = `${FAMILIES[p.host]!.name}, with ${FAMILIES[p.guest]!.name} taking the verses · pair ${ALL.indexOf(next) + 1} of ${ALL.length}`;
  const card = document.createElement('div');
  card.className = 'pair';
  p.order.forEach((m, i) => {
    const letter = 'ABCD'[i]!;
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
      if (was === m) return;
      play.textContent = 'Getting ready…';
      const buffer = await clipFor(p, m);
      if (!play.isConnected) return;
      await audio!.resume();
      const src = audio!.createBufferSource();
      src.buffer = buffer;
      src.connect(audio!.destination);
      src.start();
      playing = { src, which: m };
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
      b.setAttribute('aria-pressed', String(p.ratings[m] === r));
      b.addEventListener('click', () => {
        p.ratings[m] = r;
        keep();
        for (const x of rate.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
        ready();
      });
      rate.append(b);
    }
    const best = document.createElement('button');
    best.type = 'button';
    best.className = 'best';
    best.textContent = 'Best';
    best.setAttribute('aria-pressed', String(p.best === m));
    best.addEventListener('click', () => {
      p.best = m;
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
  next2.textContent = 'Next pair';
  next2.disabled = true;
  next2.addEventListener('click', show);
  const hint = document.createElement('p');
  hint.className = 'hint';
  const ready = () => {
    next2.disabled = !complete(p);
    const missing = p.order.map((m, i) => (p.ratings[m] || p.best === m ? '' : 'ABCD'[i])).filter(Boolean);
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
  t.innerHTML = `<tr><th>Pair</th>${WAYS.map((m) => `<th>${NAMES[m]}</th>`).join('')}</tr>`;
  for (const p of ALL) {
    const a = answers[p.id]!;
    t.insertAdjacentHTML('beforeend', `<tr><td>${FAMILIES[p.host]!.name} + ${FAMILIES[p.guest]!.name}</td>${WAYS.map((m) => `<td>${a.ratings[m] ?? ''}${a.best === m ? ' ★' : ''}</td>`).join('')}</tr>`);
  }
  $('#result').replaceChildren(t);
}

// The check (?auto=1): the pairs, every way of one rendered, levelled and different; the page answered through.
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
    try {
      const kept = localStorage.getItem(KEY);
      check('the pairs, the same every time, each way hidden in its own order', ALL.length === PAIRS.length && JSON.stringify(pairs()) === JSON.stringify(ALL) && ALL.every((p) => new Set(p.order).size === 4), ALL.map((p) => `${p.id} ${p.order.map((m) => m[0]).join('')}`).join('; '));
      const off = new OfflineAudioContext(2, 1, 48000);
      const p = ALL[0]!;
      const got = await Promise.all(WAYS.map((m) => clip(p, m, off)));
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
      check('rated and the best marked: the next pair', /pair 2 of/.test(($('.next') as HTMLButtonElement).disabled ? '' : (document.querySelector<HTMLButtonElement>('.next')!.click(), $('#status').textContent!)), $('#status').textContent);
      if (kept === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, kept);
      clearTimeout(saving);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else show();
