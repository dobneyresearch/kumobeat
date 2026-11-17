// Blind A/B listening test: each question changes one thing. The listener just picks; the page records which
// change they preferred, and the last question combines every change they chose.

import { LOOP_SECONDS } from './proof-loop.ts';
import { LEAD_IN, renderVariant, SAMPLE_RATE, type Variant } from './render.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

interface Question {
  id: string;
  /** Shown after the choice. */
  change: string;
  variant: Variant;
}

const QUESTIONS: Question[] = [
  { id: 'warmth', change: 'warmth: tape saturation, slight pitch drift, a room on the percussion, softer keys', variant: { sound: { warm: true }, loop: { drift: 6 } } },
  { id: 'harmony', change: 'chords: Am9–Dm9–Fmaj9–E7♭9 instead of Am–F–C–G', variant: { loop: { harmony: 'rich' } } },
  { id: 'keys', change: 'keys: a syncopated piano riff instead of block chords', variant: { loop: { keys: 'riff' } } },
  { id: 'groove', change: 'groove: the order map loosens timing and dynamics; keys sit behind the beat', variant: { loop: { groove: 1 } } },
  { id: 'darker', change: 'a darker top end', variant: { sound: { air: -10, hatTop: 7000 } } },
];

const BASE: Variant = {};

interface Answer {
  id: string;
  change: string;
  /** true: preferred the change; false: preferred the original; null: couldn't tell. */
  preferredChange: boolean | null;
  secondsOnA: number;
  secondsOnB: number;
}

let ctx: AudioContext;
let index = 0;
const answers: Answer[] = [];
let current: { a: Variant; b: Variant; changeIsA: boolean; question: Question } | null = null;
let playing: { stop: () => void; select: (side: 'A' | 'B') => void; times: () => [number, number] } | null = null;

function merge(...vs: Variant[]): Variant {
  return vs.reduce<Variant>((acc, v) => ({ loop: { ...acc.loop, ...v.loop }, sound: { ...acc.sound, ...v.sound } }), {});
}

async function toBuffer(variant: Variant): Promise<AudioBuffer> {
  const { channels } = await renderVariant(variant, 2);
  const buffer = ctx.createBuffer(2, channels[0]!.length, SAMPLE_RATE);
  channels.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  return buffer;
}

/** Play two buffers in sync, looping the second pass of the loop (so reverb tails carry over), one audible. */
function playPair(a: AudioBuffer, b: AudioBuffer) {
  const start = ctx.currentTime + 0.1;
  const gains = [a, b].map((buffer, i) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = LEAD_IN + LOOP_SECONDS;
    src.loopEnd = LEAD_IN + 2 * LOOP_SECONDS;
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
  const total = QUESTIONS.length + 1;
  let question: Question;
  if (index < QUESTIONS.length) {
    question = QUESTIONS[index]!;
  } else {
    // The final question: everything the listener preferred, against the original.
    const chosen = answers.filter((a) => a.preferredChange).map((a) => QUESTIONS.find((q) => q.id === a.id)!);
    const parts = chosen.length ? chosen : QUESTIONS;
    question = {
      id: 'combined',
      change: chosen.length
        ? `everything you preferred together: ${chosen.map((q) => q.id).join(', ')}`
        : 'every change together (you preferred none of them alone)',
      variant: merge(...parts.map((q) => q.variant)),
    };
  }
  $('#progress').textContent = `Question ${index + 1} of ${total} · preparing both versions…`;
  $('#reveal').textContent = '';
  setChoicesEnabled(false);
  const changeIsA = ((index * 7 + 3) % 5) % 2 === 0;
  const a = changeIsA ? question.variant : BASE;
  const b = changeIsA ? BASE : question.variant;
  const [bufA, bufB] = await Promise.all([toBuffer(a), toBuffer(b)]);
  current = { a, b, changeIsA, question };
  playing = playPair(bufA, bufB);
  playing.select('A');
  $('#progress').textContent = `Question ${index + 1} of ${total} · listen to both, then pick`;
  setChoicesEnabled(true);
}

async function pick(side: 'A' | 'B' | null): Promise<void> {
  if (!current || !playing) return;
  const [secondsOnA, secondsOnB] = playing.times();
  playing.stop();
  playing = null;
  const preferredChange = side === null ? null : (side === 'A') === current.changeIsA;
  answers.push({ id: current.question.id, change: current.question.change, preferredChange, secondsOnA, secondsOnB });
  const changedSide = current.changeIsA ? 'A' : 'B';
  $('#reveal').textContent = `${changedSide} had the change: ${current.question.change}.`;
  current = null;
  index += 1;
  if (index <= QUESTIONS.length) {
    setTimeout(() => void ask(), 1800);
  } else {
    await finish();
  }
}

async function finish(): Promise<void> {
  $('#question').hidden = true;
  $('#done').hidden = false;
  $('#progress').textContent = 'Finished. Thank you.';
  $('#summary').innerHTML =
    '<thead><tr><th>Change</th><th>You preferred</th></tr></thead><tbody>' +
    answers
      .map((a) => `<tr><td>${a.change}</td><td>${a.preferredChange === null ? "Couldn't tell" : a.preferredChange ? 'The change' : 'The original'}</td></tr>`)
      .join('') +
    '</tbody>';
  const name = `listen-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  try {
    const res = await fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name, answers }) });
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
