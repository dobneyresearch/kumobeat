// A blind test of the verse (26 Nov, the author: "bands will write a hook or theme and then construct the song around that
// idea… they might run a verse as something mournful in a slightly different mode"). The same piece twice: as it was, and with
// the verse's own tune (in its other view in some), or its last chorus with the verse back under the hook. Which is which is
// hidden. Saved to docs/feasibility/listening/verse-listen.json.
import { compose } from '../src/compose/compose.ts';
import { fullHook } from '../src/compose/players.ts';
import { makeRng } from '../src/core/rng.ts';
import { writeOut, type Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import type { Family } from '../src/families/types.ts';
import { hookFor } from '../src/app/route.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';

const STYLES = ['motown', 'euro-pop', 'british-beat'];
const WORDS = ['Love', 'Catchy', 'Dull', 'Cheesy', 'Ugh'] as const;
const CHOICES = [['a2', 'A, clearly'], ['a1', 'A, slightly'], ['same', 'No difference'], ['b1', 'B, slightly'], ['b2', 'B, clearly']] as const;
type Choice = (typeof CHOICES)[number][0];
interface Answer {
  id: string;
  style: string;
  seed: number;
  /** The verse into the chorus, or the last chorus. */
  part: 'verse' | 'last';
  /** The verse's other mode, if this piece has one. */
  view: string | null;
  /** Which is new. */
  fresh: 'A' | 'B';
  choice?: Choice;
  words: { a: string[]; b: string[] };
  seconds?: number;
}
const VERSION = 1;
const KEY = `kumobeat.verse-listen-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

/** The fifteen pairs, the same every time: in each style two pieces with the darker verse and two without, and a last chorus. */
export function pairs(): Answer[] {
  const out: Answer[] = [];
  for (const style of STYLES) {
    const family = trial(FAMILIES[style]!);
    const rng = makeRng(20261126 + VERSION, `verse-listen/${style}`);
    const viewed: number[] = [];
    const plain: number[] = [];
    for (let k = 0; k < 60 && (viewed.length < 3 || plain.length < 2); k++) {
      const seed = rng.int(1, 99999);
      const c = compose(family, seed, { mood: family.intent.mood ?? 0.5 });
      if (!c.sketch.sections.some((s) => s.template === 'verse')) continue;
      (c.sketch.verseMode ? viewed : plain).push(seed);
    }
    const one = (seed: number, part: Answer['part']): Answer => {
      const view = compose(family, seed, { mood: family.intent.mood ?? 0.5 }).sketch.verseMode ?? null;
      return { id: `${style}/${seed}/${part}`, style, seed, part, view, fresh: rng.chance(0.5) ? 'A' : 'B', words: { a: [], b: [] } };
    };
    out.push(one(viewed[0]!, 'verse'), one(plain[0]!, 'verse'), one(viewed[1]!, 'verse'), one(plain[1]!, 'verse'), one(viewed[2]!, 'last'));
  }
  // (Interleaved, so one style doesn't come in a run.)
  return out.map((p, i) => ({ p, k: (i % 5) * 3 + Math.floor(i / 5) })).sort((x, y) => x.k - y.k).map((x) => x.p);
}

/** As it was: the style without its verse's own tune. */
const before = (f: Family): Family => ({ ...f, ownVerse: undefined });
/** As first tried (26 Nov): every verse its own tune, half in another mode; the pairs as they were heard. */
const trial = (f: Family): Family => ({ ...f, ownVerse: { tune: 1, view: 0.5 } });

/** The verse and four bars into what follows it; or two bars before the last chorus to its end. At −16 LUFS. */
async function clip(p: Answer, fresh: boolean, ctx: BaseAudioContext): Promise<AudioBuffer> {
  const own = FAMILIES[p.style]!;
  const family = fresh ? trial(own) : before(own);
  const steering: Steering = { energy: null, mood: own.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: false, hook: hookFor(own, p.seed) };
  const r = await renderPiece({
    piece: { family, seed: p.seed },
    steering,
    trims: {},
    tempoScale: 1,
    stems: false,
    seconds: 1,
    part: (bars) => {
      if (p.part === 'verse') {
        const at = Math.max(0, bars.findIndex((b) => b.section.template === 'verse'));
        const chorus = bars.findIndex((b, i) => i > at && fullHook(b.section));
        return [at, Math.min(bars.length, chorus > at ? chorus + 4 : at + 12)];
      }
      let last = -1;
      bars.forEach((b, i) => {
        if (fullHook(b.section) && b.section.kind !== 'break' && (last < 0 || bars[last]!.section.id !== b.section.id)) last = i;
      });
      const from = Math.max(0, last - 2);
      const end = bars.findIndex((b, i) => i > last && b.section.id !== bars[last]!.section.id);
      return [from, end > 0 ? end : bars.length];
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
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: 'verse-listen', version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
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
  $('#status').textContent = `${FAMILIES[p.style]!.name}, ${p.part === 'verse' ? 'a verse into its chorus' : 'the last chorus'} · pair ${done() + 1} of ${ALL.length}`;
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
  h.textContent = `You chose the new one in ${decided.filter(freshWon).length} of ${decided.length}${list.length > decided.length ? ` (no difference in ${list.length - decided.length})` : ''}.`;
  const ul = document.createElement('ul');
  for (const p of ALL) {
    const a = answers[p.id]!;
    const li = document.createElement('li');
    const what = a.part === 'last' ? 'last chorus' : a.view ? `verse in ${a.view}` : 'verse, same mode';
    li.textContent = `${FAMILIES[a.style]!.name} (${what}): ${a.choice === 'same' ? 'no difference' : freshWon(a) ? 'the new one' : 'as it was'}${[...a.words.a.map((w) => `A ${w.toLowerCase()}`), ...a.words.b.map((w) => `B ${w.toLowerCase()}`)].map((w) => ` · ${w}`).join('')}`;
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
      check('fifteen pairs, the same every time, the new one first about half the time', ALL.length === 15 && new Set(ALL.map((p) => p.id)).size === 15 && JSON.stringify(pairs()) === JSON.stringify(ALL) && Math.abs(ALL.filter((p) => p.fresh === 'A').length - 7.5) <= 4, `new first in ${ALL.filter((p) => p.fresh === 'A').length}; views ${ALL.map((p) => p.view ?? '-').join(' ')}`);
      check('the old is the old: no verse tune', !compose(before(FAMILIES.motown!), ALL[0]!.seed).motif.verse && !!compose(trial(FAMILIES[ALL[0]!.style]!), ALL[0]!.seed).motif.verse);
      const levels: string[] = [];
      let level = true;
      let differ = true;
      const off = new OfflineAudioContext(2, 1, 48000);
      for (const p of [ALL[0]!, ALL[1]!, ALL.find((x) => x.part === 'last')!]) {
        const [a, b] = [await clip(p, true, off), await clip(p, false, off)];
        const l = [a, b].map((x) => loudness([x.getChannelData(0), x.getChannelData(1)], 48000).integrated);
        if (Math.abs(l[0]! - l[1]!) > 1 || Math.min(a.duration, b.duration) < 8) level = false;
        const x = a.getChannelData(0), y = b.getChannelData(0);
        let d = 0;
        for (let i = 0; i < Math.min(x.length, y.length); i += 7) d += Math.abs(x[i]! - y[i]!);
        if (d < 1) differ = false;
        levels.push(`${p.id} ${l.map((v) => v.toFixed(1)).join('/')} LUFS ${a.duration.toFixed(0)}/${b.duration.toFixed(0)} s`);
      }
      check('the two the same loudness, long enough to hear, and different', level && differ, levels.join('; '));
      check('every pair can be written', ALL.every((p) => writeOut({ family: FAMILIES[p.style]!, seed: p.seed }, { energy: null, mood: 0.5, variation: 0.7 }, 1).bars.length > 4));
      answers = Object.fromEntries(ALL.slice(0, 14).map((p) => [p.id, { ...p, choice: 'a1' as const }]));
      show();
      document.querySelector<HTMLButtonElement>('[data-choice="b2"]')!.click();
      check('the last answered, the result shown', /chose the new one in \d+ of 15/.test($('#result').textContent!), $('#result h2').textContent);
      if (kept === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, kept);
      clearTimeout(saving);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else show();
