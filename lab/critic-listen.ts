// A blind test of the critic (step 12: "agree with blind preferences more often than chance", untested since 18 Nov). In
// each of twenty styles six pieces are composed, as Play does; the critic's best is set against its worst, the same lead
// and the same loudness, in a hidden order. (Best against worst: if an ear can't tell those apart, the critic is no use.)
// What is chosen, how surely, and any word given to either is saved with the critic's every measure, so a better critic
// can be fitted to it. Saved to docs/feasibility/listening/critic-listen.json.
import { compose } from '../src/compose/compose.ts';
import { critique } from '../src/compose/critic.ts';
import { fullHook } from '../src/compose/players.ts';
import { makeRng } from '../src/core/rng.ts';
import { writeOut, type Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import { hookFor } from '../src/app/route.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';

const STYLES = ['nocturne', 'funk', 'euro-house', 'motown', 'bossa-nova', 'metal', 'lo-fi', 'reggae', 'minimal', 'disco-funk', 'trap', 'cafe-jazz', 'britpop', 'afro-house', 'soul', 'country', 'uk-garage', 'classic-chanson', 'dance-anthem', 'boom-bap'];
const WORDS = ['Love', 'Catchy', 'Dull', 'Cheesy', 'Ugh'] as const;
const CHOICES = [['a2', 'A, clearly'], ['a1', 'A, slightly'], ['same', 'No difference'], ['b1', 'B, slightly'], ['b2', 'B, clearly']] as const;
type Choice = (typeof CHOICES)[number][0];
interface Answer {
  style: string;
  /** Which was the critic's best. */
  best: 'A' | 'B';
  a: number;
  b: number;
  scores: { a: number; b: number };
  measures: { a: Record<string, number>; b: Record<string, number> };
  choice?: Choice;
  words: { a: string[]; b: string[] };
  seconds?: number;
}
const VERSION = 1;
const KEY = `kumobeat.critic-listen-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

/** A style's pair: the same every time the page is opened. */
export function pairOf(style: string): Answer {
  const family = FAMILIES[style]!;
  const rng = makeRng(20261125 + VERSION, `critic-listen/${style}`);
  const mood = family.intent.mood ?? 0.5;
  const six = Array.from({ length: 6 }, () => {
    const seed = rng.int(1, 99999);
    const c = critique(compose(family, seed, { mood }));
    return { seed, score: c.score, measures: Object.fromEntries(c.measures.map((m) => [m.name, Math.round(1000 * m.value) / 1000])) };
  }).sort((x, y) => y.score - x.score);
  const [best, worst] = [six[0]!, six[5]!];
  const first = rng.chance(0.5);
  const [a, b] = first ? [best, worst] : [worst, best];
  return { style, best: first ? 'A' : 'B', a: a.seed, b: b.seed, scores: { a: a.score, b: b.score }, measures: { a: a.measures, b: b.measures }, words: { a: [], b: [] } };
}

/** The first full chorus and two bars into it, ten bars, at −16 LUFS. */
async function clip(p: Answer, which: 'a' | 'b', ctx: BaseAudioContext): Promise<AudioBuffer> {
  const family = FAMILIES[p.style]!;
  const steering: Steering = { energy: null, mood: family.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: false, hook: hookFor(family, p.a) };
  const r = await renderPiece({
    piece: { family, seed: p[which] },
    steering,
    trims: {},
    tempoScale: 1,
    stems: false,
    seconds: 1,
    part: (bars) => {
      const at = Math.max(0, bars.findIndex((b) => fullHook(b.section)));
      const from = Math.max(0, at - 2);
      return [from, Math.min(bars.length, from + 10)];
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
  const key = `${p.style}/${w}`;
  let c = clips.get(key);
  if (!c) clips.set(key, (c = clip(p, w, (audio ??= new AudioContext({ sampleRate: 48000 })))));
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
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: 'critic-listen', version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
}

const done = () => STYLES.filter((s) => answers[s]?.choice).length;
let now = 0;

function show(): void {
  stop();
  const style = STYLES.find((s) => !answers[s]?.choice);
  if (!style) return result();
  const p = (answers[style] ??= pairOf(style));
  now = performance.now();
  $('#status').textContent = `${FAMILIES[style]!.name} · pair ${done() + 1} of ${STYLES.length}`;
  const box = $('#pair');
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
  box.replaceChildren(pair);
  // The next pair made while this one is heard.
  void clipFor(p, 'a').then(() => clipFor(p, 'b')).then(() => {
    const next = STYLES.find((s) => s !== style && !answers[s]?.choice);
    if (next) void clipFor((answers[next] ??= pairOf(next)), 'a').then(() => clipFor(answers[next]!, 'b'));
  });
}

/** How likely a split this uneven, or more, is by chance alone (two-sided). */
export function chance(wins: number, n: number): number {
  let c = 1;
  let tail = 0;
  const far = Math.max(wins, n - wins);
  for (let k = 0; k <= n; k++) {
    if (k) c = (c * (n - k + 1)) / k;
    if (k >= far || k <= n - far) tail += c;
  }
  return Math.min(1, tail / 2 ** n);
}
export function tally(list: Answer[]): { agreed: number; decided: number; same: number; p: number } {
  const decided = list.filter((a) => a.choice && a.choice !== 'same');
  const agreed = decided.filter((a) => a.choice![0]!.toUpperCase() === a.best).length;
  return { agreed, decided: decided.length, same: list.filter((a) => a.choice === 'same').length, p: chance(agreed, decided.length) };
}

function result(): void {
  stop();
  $('#status').textContent = 'All twenty done. Thank you.';
  $('#pair').replaceChildren();
  const t = tally(Object.values(answers));
  const says = t.decided === 0 ? 'No preferences either way.' : t.p < 0.05 ? (t.agreed > t.decided / 2 ? 'More than chance would give: the critic hears something of what you do.' : 'Against the critic, more than chance would give: it has it backwards.') : 'No more than chance could give: so far the critic’s choice is no better than a toss.';
  const box = document.createElement('div');
  box.className = 'pair';
  const h = document.createElement('h2');
  h.textContent = `You preferred the critic’s best in ${t.agreed} of ${t.decided}${t.same ? ` (no difference in ${t.same})` : ''}.`;
  const q = document.createElement('p');
  q.textContent = `${says} (A split this uneven comes by chance ${t.p > 0.995 ? 'always' : `${(100 * t.p).toFixed(t.p < 0.1 ? 1 : 0)}% of the time`}.)`;
  const list = document.createElement('ul');
  for (const s of STYLES) {
    const a = answers[s]!;
    const li = document.createElement('li');
    li.textContent = `${FAMILIES[s]!.name}: ${a.choice === 'same' ? 'no difference' : a.choice![0]!.toUpperCase() === a.best ? 'with the critic' : 'against the critic'}${[...a.words.a.map((w) => `A ${w.toLowerCase()}`), ...a.words.b.map((w) => `B ${w.toLowerCase()}`)].map((w) => ` · ${w}`).join('')}`;
    list.append(li);
  }
  box.append(h, q, list);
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
      const pairs = STYLES.map(pairOf);
      check('twenty pairs, the critic’s best and worst, its best first about half the time', pairs.length === 20 && pairs.every((p) => p.a !== p.b && (p.best === 'A') === p.scores.a >= p.scores.b) && Math.abs(pairs.filter((p) => p.best === 'A').length - 10) <= 5, `best first in ${pairs.filter((p) => p.best === 'A').length}; gaps ${pairs.map((p) => Math.abs(p.scores.a - p.scores.b).toFixed(2)).join(' ')}`);
      check('the same pairs every time', JSON.stringify(pairOf('funk')) === JSON.stringify(pairOf('funk')));
      const levels: string[] = [];
      let level = true;
      const off = new OfflineAudioContext(2, 1, 48000);
      for (const p of [pairs[0]!, pairs[1]!, pairs[5]!]) {
        const [a, b] = [await clip(p, 'a', off), await clip(p, 'b', off)];
        const l = [a, b].map((x) => loudness([x.getChannelData(0), x.getChannelData(1)], 48000).integrated);
        if (Math.abs(l[0]! - l[1]!) > 1 || Math.min(a.duration, b.duration) < 8) level = false;
        levels.push(`${p.style} ${l.map((x) => x.toFixed(1)).join('/')} LUFS ${a.duration.toFixed(0)}/${b.duration.toFixed(0)} s`);
      }
      check('two clips the same loudness', level, levels.join('; '));
      check('every style’s clip can be written', STYLES.every((s) => writeOut({ family: FAMILIES[s]!, seed: 1 }, { energy: null, mood: 0.5, variation: 0.7 }, 1).bars.length > 4));
      check('chance is counted right', Math.abs(chance(15, 20) - 0.0414) < 0.0005 && chance(10, 20) === 1 && Math.abs(chance(0, 5) - 0.0625) < 1e-9);
      answers = Object.fromEntries(pairs.slice(0, 19).map((p) => [p.style, { ...p, choice: 'a1' as const }]));
      show();
      document.querySelector<HTMLButtonElement>('[data-choice="b2"]')!.click();
      check('the last answered, the result is shown, and nothing before gave it away', /preferred the critic’s best in \d+ of 20/.test($('#result').textContent!), $('#result h2').textContent);
      if (kept === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, kept);
      clearTimeout(saving);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else show();
