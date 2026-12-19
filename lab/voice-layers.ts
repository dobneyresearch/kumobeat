// The voice, layer by layer (16 Dec, the author: "a mid-point closer to the old vocal style which was OK, but with an overlay of natural
// voice type sounds"; "we might actually need some lab work on this to find out what works and what doesn't. Both short and longer
// phrases and the kick of something from a chorus. Base is the old voice"). The old voice against the old voice with one layer
// (voiceLayers in voice.ts: inhale, tire, stops, release), for a high and a low singer, from the start of the first verse into the chorus,
// levelled to −16 LUFS. Heard in steps, as the author asked ("how it sounds without music - just the rhythm and sounds of the voice…
// then add music but no instruments (eg acapella…), then we can layer in musical background and call-and-respond… lead voice over a
// choir"): the voice alone, with the beat, the voices alone (the backing singers and the choir), the voices with the beat, the band;
// from the verse into the chorus or the last chorus (where the choir sings). Then the layers to turn on and off freely. Saved to
// docs/feasibility/listening/voice-layers-v1.json. Round two (17 Dec, voice-layers-v2): the old voice against it with the singer's
// formant (voiceTone.presence: the 2.5-3 kHz band the old voice lacks), in four songs; the layers with it or without in free play.
import { makeRng } from '../src/core/rng.ts';
import type { Steering } from '../src/engine/live.ts';
import { renderPiece } from '../src/export/render.ts';
import { FAMILIES } from '../src/families/index.ts';
import { loudness, truePeak } from '../src/sound/master/loudness.ts';
import { airTrial, BODIES, mouthBurst, slotTrial, Voice, voiceLayers, voiceSource, voiceTone } from '../src/sound/instruments/voice.ts';
import { lyricTone } from '../src/compose/words.ts';
import { neutralColour, type Note } from '../src/sound/instruments/types.ts';
import type { Inflection } from '../src/core/inflection.ts';
import SINGERS from '../docs/feasibility/voice/vocalset.json';
import { encodeWav } from '../src/export/wav.ts';
import { canSing, prepareSung, sungMade, sungNode } from '../src/sound/instruments/sung.ts';

type Tone = keyof typeof voiceTone;
type Layer = keyof typeof voiceLayers | Tone | 'next' | 'backing' | 'english';
const TONES: readonly Tone[] = ['presence', 'chest', 'breath', 'smooth', 'clean', 'open', 'air', 'home', 'onset', 'breathy', 'mouth'];
const isTone = (l: Layer): l is Tone => (TONES as readonly string[]).includes(l);
/** A layer on or off (the sung voice, LEADS 22, is a voice of its own: voiceSource.next). */
function setLayer(l: Layer, on: boolean): void {
  if (l === 'english') lyricTone.english = on;
  else if (l === 'next') voiceSource.next = on;
  else if (l === 'backing') voiceSource.backing = on;
  else if (isTone(l)) voiceTone[l] = on;
  else voiceLayers[l] = on;
}
const layerOn = (l: Layer): boolean => (l === 'english' ? lyricTone.english : l === 'next' ? voiceSource.next : l === 'backing' ? voiceSource.backing : isTone(l) ? voiceTone[l] : voiceLayers[l]);
const LAYERS: readonly Layer[] = ['next', 'backing', 'english', 'mouth', 'onset', 'breathy', 'air', 'home', 'open', 'presence', 'chest', 'breath', 'smooth', 'clean', 'inhale', 'tire', 'stops', 'release'];
/** Each layer as the app has it (since 18 Dec the sung voice and the band's grit kept off it are on): put back after every render. */
const DEFAULTS = new Map(LAYERS.map((l) => [l, layerOn(l)] as const));
const backToDefaults = (): void => {
  for (const l of LAYERS) setLayer(l, DEFAULTS.get(l)!);
};
/**
 * What the blind pairs try, over what (round ten, 19 Dec: the voice as the app has it against it with its consonants made in the mouth;
 * Voices and hands, the voice with no instruments, among the songs. Round nine, 19 Dec: the voice as the app has it, against it with a phrase begun as a singer
 * begins one (the "boop"), and with gentler air at the ends of the range. Round eight, 18 Dec: the voice as the app has it, against it with more breath at the ends of the
 * singers' ranges, with the singer's octave set by the tune, and with the backing singers and choir on the voice before. Round seven, 18 Dec: the sung voice as the app now has it, against it kept out of the short room,
 * after round six: "The new voice is better… I still get the 'singing into a bottle' sound with the Britpop". Round six, 17 Dec: the old voice against the sung voice made anew, LEADS 22, both kept clean of the
 * band's grit. Round five, 17 Dec: round three's voice against it with the band's grit kept off it, in the two
 * styles with grit: Britpop and Grunge. Round four, 17 Dec: round three's choice, the ring with the low end and breath matched, against it
 * with no tick in each pulse. Round three: the ring as chosen in round two, against it with the low singer's fundamental and the
 * breath through it matched to VocalSet's singers).
 */
// (As the app has it: since round nine the phrase's start and English words too.)
const PAIRED_BASE: readonly Layer[] = ['next', 'backing', 'clean', 'open', 'home', 'onset', 'english'];
const PAIRED_LAYERS: readonly Layer[] = ['mouth'];
/** A layer taken away rather than added: its pair is the voice as the app has it against it without the layer. */
const TAKEN: readonly Layer[] = ['backing'];
const ADDS: Record<string, Layer[]> = { 'chest+breath': ['chest', 'breath'] };
const adds = (l: Layer): Layer[] => ADDS[l] ?? [l];
const NAMES: Record<string, string> = {
  next: 'the sung voice made anew (pulses through narrow resonances; LEADS 22)',
  open: 'the singers kept out of the short room ("singing into a bottle")',
  backing: 'the backing singers and choir on the new voice too',
  air: 'more breath at the ends of the range (the trumpet low, the flute high)',
  mouth: 'the consonants made in the mouth (a t, k or p burst through the mouth\'s own shape, not beside the voice)',
  onset: 'a phrase begun as a singer begins one (under the note and rising into it, at once full; the "boop")',
  breathy: 'more breath at the ends of the range, gentler (no rougher cycles)',
  english: 'the words in English (common words, rhymed, the stresses on the beats) rather than Latin-like',
  home: 'the singer\'s octave set by where the tune sits',
  presence: 'the ring of a voice (2.5-3 kHz, the old voice lacks it)',
  chest: 'less boom in the low voice (its fundamental as real men\'s)',
  breath: 'the breath through the ring as real singers\'',
  smooth: 'no tick in each pulse (the buzz\'s top spread through it)',
  clean: 'the band\'s grit kept off the voice (Britpop, Grunge)',
  'chest+breath': 'the ring, with the low end and the breath matched to real singers (against the ring alone)',
  inhale: 'a breath taken before a phrase',
  tire: 'air and a waver as a long phrase runs out of breath',
  stops: 'breath-stops, not clicks (t, k, p softer)',
  release: 'a long note let go on a breath',
};
/** The songs: a high singer and a low one in the pairs; two more to try freely. */
const SONGS: { id: string; singer: 'high' | 'low' }[] = [
  { id: 'soul-ballad', singer: 'high' },
  { id: 'britpop', singer: 'low' },
  { id: 'motown', singer: 'high' },
  { id: 'country', singer: 'low' },
  { id: 'grunge', singer: 'low' },
  // (Voices and hands, 19 Dec: the voice with no instruments.)
  { id: 'voices', singer: 'low' },
];
/**
 * Round eight, the songs for each layer: the breath where the trumpet and the flute were heard (Britpop, Grunge, Soul ballad) and in
 * Country, heard as good; the octave where it moves (Soul ballad down, Britpop up; Grunge's moves up too); the backing singers where a choir
 * sings (Motown, Britpop).
 */
const PAIRED_BY: Record<string, string[]> = { mouth: ['voices', 'britpop', 'motown', 'country'], onset: ['britpop', 'grunge', 'country', 'motown'], breathy: ['britpop', 'soul-ballad', 'grunge', 'country'], english: ['britpop', 'motown', 'country', 'grunge'] };
const PAIRED = SONGS;
type Way = 'plain' | 'layered';
/** What is heard: the parts left in (the rest silenced, through the mix's trims). */
type Hear = 'alone' | 'beat' | 'voices' | 'voicesBeat' | 'band';
const HEARS: [Hear, string][] = [['alone', 'The voice alone'], ['beat', 'Voice and the beat'], ['voices', 'Voices only (a cappella)'], ['voicesBeat', 'Voices and the beat'], ['band', 'The whole band']];
const OFF = -80;
const TRIMS: Record<Hear, import('../src/sound/session.ts').Trims> = {
  alone: { rhythm: OFF, bass: OFF, drums: OFF, answers: OFF },
  beat: { rhythm: OFF, bass: OFF, answers: OFF },
  voices: { rhythm: OFF, bass: OFF, drums: OFF, accents: OFF },
  voicesBeat: { rhythm: OFF, bass: OFF, accents: OFF },
  band: {},
};
/** Where in the song: the first verse into the chorus, or the last chorus (the choir in its later choruses). */
type Passage = 'verse' | 'last';
const PASSAGES: [Passage, string][] = [['verse', 'Verse into the chorus'], ['last', 'The last chorus']];
type Choice = 'A' | 'B' | 'same';
interface Answer {
  key: string;
  song: string;
  singer: 'high' | 'low';
  layer: Layer;
  seed: number;
  /** Which way is behind A and B. */
  order: Way[];
  choice?: Choice;
  note?: string;
}
const VERSION = 10;
/** The songs' seeds as in round one: the same pieces. */
const SEEDS = 20261216 + 1;
const KEY = `kumobeat.voice-layers-${VERSION}`;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let answers: Record<string, Answer> = {};
try {
  answers = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Answer>;
} catch {
  // Nothing kept yet.
}

const seedOf = (id: string) => makeRng(SEEDS, `voice-layers/${id}`).int(1, 99999);

function pairs(): Answer[] {
  const out: Answer[] = [];
  for (const layer of PAIRED_LAYERS) {
    const songs = (PAIRED_BY[layer] ?? PAIRED.map((x) => x.id)).map((id) => PAIRED.find((x) => x.id === id)!);
    for (const s of songs) {
      if (!FAMILIES[s.id]) continue;
      // (A seeded coin for each layer; its songs alternately the other way round: half the pairs have the layer first.)
      const flip = makeRng(20261216 + VERSION, `voice-layers/order/${layer}`).chance(0.5) !== (songs.indexOf(s) % 2 === 1);
      const order: Way[] = flip ? ['layered', 'plain'] : ['plain', 'layered'];
      out.push({ key: `${s.id}/${layer}`, song: s.id, singer: s.singer, layer, seed: seedOf(s.id), order });
    }
  }
  return out;
}

/** Renders one at a time: the layers are set for the whole of a render. */
let queue: Promise<unknown> = Promise.resolve();
function render(song: string, singer: 'high' | 'low', on: readonly Layer[], hear: Hear, passage: Passage = 'verse', stems = false) {
  const run = async () => {
    const family = FAMILIES[song]!;
    const steering: Steering = { energy: null, mood: family.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: true, hook: 'voice', singer, produced: 0, ...(params.get('vowels') === '1' ? { singing: 'none' as const } : {}) };
    for (const l of LAYERS) setLayer(l, on.includes(l));
    try {
      return await renderPiece({
        piece: { family, seed: seedOf(song) },
        steering,
        trims: TRIMS[hear],
        tempoScale: 1,
        stems,
        seconds: 1,
        part: (all) => {
          if (passage === 'last') {
            // The last chorus: from two bars before it to its end (at most 16 bars).
            let end = all.length;
            while (end > 0 && all[end - 1]!.section.kind !== 'drop') end--;
            let from = end;
            while (from > 0 && all[from - 1]!.section.kind === 'drop' && all[from - 1]!.section.id === all[end - 1]!.section.id) from--;
            if (end === 0) return [Math.max(0, all.length - 16), all.length];
            return [Math.max(0, from - 2), Math.min(end, from + 16)];
          }
          const from = Math.max(0, all.findIndex((b) => b.section.kind !== 'drop' && /verse/.test(b.section.template)));
          const into = all.findIndex((b, i) => i > from && b.section.kind === 'drop');
          return [from, Math.min(all.length, from + 24, into < 0 ? from + 16 : into + 8)];
        },
      });
    } finally {
      backToDefaults();
    }
  };
  const p = queue.then(run, run);
  queue = p.catch(() => undefined);
  return p;
}

/** A clip, levelled to −16 LUFS. */
async function clip(song: string, singer: 'high' | 'low', on: readonly Layer[], hear: Hear, passage: Passage, ctx: BaseAudioContext): Promise<AudioBuffer> {
  const r = await render(song, singer, on, hear, passage);
  const x = r.mix;
  const target = -16;
  const gain = Math.min(10 ** ((target - loudness(x, 48000).integrated) / 20), 10 ** ((-1 - truePeak(x)) / 20));
  const out = ctx.createBuffer(2, x[0].length, 48000);
  x.forEach((c, i) => out.copyToChannel(c.map((v) => v * gain) as Float32Array<ArrayBuffer>, i));
  return out;
}

let audio: AudioContext | null = null;
const clips = new Map<string, Promise<AudioBuffer>>();
function clipFor(song: string, singer: 'high' | 'low', on: readonly Layer[], hear: Hear, passage: Passage): Promise<AudioBuffer> {
  const key = `${song}/${singer}/${[...on].sort().join('+')}/${hear}/${passage}`;
  let c = clips.get(key);
  if (!c) clips.set(key, (c = clip(song, singer, on, hear, passage, (audio ??= new AudioContext({ sampleRate: 48000 })))));
  return c;
}
let playing: { src: AudioBufferSourceNode; button: HTMLButtonElement; label: string } | null = null;
function stop(): void {
  if (!playing) return;
  try {
    playing.src.stop();
  } catch {
    // Already over.
  }
  playing.button.textContent = `▶ ${playing.label}`;
  playing = null;
}
/** A play button: plays what `get` gives, or stops it. */
function player(label: string, get: () => Promise<AudioBuffer>): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'respond play';
  b.textContent = `▶ ${label}`;
  b.addEventListener('click', () => void (async () => {
    const was = playing?.button === b;
    stop();
    if (was) return;
    b.textContent = 'Getting ready…';
    const buffer = await get();
    if (!b.isConnected) return;
    await audio!.resume();
    stop();
    const src = audio!.createBufferSource();
    src.buffer = buffer;
    src.connect(audio!.destination);
    src.start();
    playing = { src, button: b, label };
    b.textContent = `■ ${label}`;
    src.addEventListener('ended', () => {
      if (playing?.src === src) stop();
    });
  })());
  return b;
}

let saving = 0;
function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(answers));
  } catch {
    // For this visit.
  }
  clearTimeout(saving);
  saving = window.setTimeout(() => void fetch('/__lab/save', { method: 'POST', body: JSON.stringify({ name: `voice-layers-v${VERSION}`, version: VERSION, saved: new Date().toISOString(), answers }) }).catch(() => undefined), 400);
}

const ALL = pairs();
/** What is on in a pair's two ways: the base, and the base with what it tries. */
const setOf = (p: Answer, w: Way): Layer[] =>
  TAKEN.includes(p.layer) ? PAIRED_BASE.filter((l) => w === 'layered' || l !== p.layer) : [...PAIRED_BASE, ...(w === 'layered' ? adds(p.layer) : [])];
let hear: Hear = 'alone';
let passage: Passage = 'verse';
let lastLayer: Layer | null = null;

/** A row of choices, one pressed. */
function choices<T extends string>(options: [T, string][], now: () => T, set: (v: T) => void): HTMLDivElement {
  const row = document.createElement('div');
  row.className = 'row';
  for (const [v, label] of options) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(now() === v));
    b.addEventListener('click', () => {
      set(v);
      stop();
      for (const x of row.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
    });
    row.append(b);
  }
  return row;
}
const singerName = (s: 'high' | 'low') => (s === 'high' ? 'the high singer' : 'the low singer');

function show(): void {
  stop();
  const next = ALL.find((p) => !answers[p.key]?.choice);
  if (!next) return result();
  const p = (answers[next.key] ??= next);
  // (The backing singers' pairs start where they are heard most: the voices alone, the last chorus.)
  if (p.layer === 'backing' && lastLayer !== 'backing') [hear, passage] = ['voices', 'last'];
  lastLayer = p.layer;
  $('#status').textContent = `${FAMILIES[p.song]!.name}, ${singerName(p.singer)} · pair ${ALL.indexOf(next) + 1} of ${ALL.length}`;
  const card = document.createElement('div');
  card.className = 'pair';
  const first = () => void clipFor(p.song, p.singer, setOf(p, p.order[0]!), hear, passage);
  const how = choices(HEARS, () => hear, (v) => ((hear = v), first()));
  const where = choices(PASSAGES, () => passage, (v) => ((passage = v), first()));
  const plays = document.createElement('div');
  plays.className = 'plays';
  p.order.forEach((w, i) => plays.append(player('AB'[i]!, () => clipFor(p.song, p.singer, setOf(p, w), hear, passage))));
  const choose = document.createElement('div');
  choose.className = 'row choose';
  const nextButton = document.createElement('button');
  for (const [c, label] of [['A', 'A sounds more like a person'], ['B', 'B sounds more like a person'], ['same', 'No difference I can hear']] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(p.choice === c));
    b.addEventListener('click', () => {
      p.choice = c;
      keep();
      for (const x of choose.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      nextButton.disabled = false;
    });
    choose.append(b);
  }
  const note = document.createElement('input');
  note.className = 'note';
  note.placeholder = 'A word, if something stands out (optional): "clicky", "too breathy", "nice"…';
  note.value = p.note ?? '';
  note.addEventListener('change', () => {
    p.note = note.value.trim() || undefined;
    keep();
  });
  nextButton.type = 'button';
  nextButton.className = 'respond next';
  nextButton.textContent = 'Next pair';
  nextButton.disabled = !p.choice;
  nextButton.addEventListener('click', () => {
    p.note = note.value.trim() || undefined;
    keep();
    show();
  });
  card.append(how, where, plays, choose, note, nextButton);
  $('#pair').replaceChildren(card);
  // Get the first ready while the page is read.
  first();
}

function result(): void {
  $('#pair').replaceChildren();
  $('#status').textContent = 'All done: thank you. Here is which was which.';
  const t = document.createElement('table');
  t.innerHTML = '<tr><th>What was added</th><th>Song</th><th>Your choice</th><th>Note</th></tr>';
  for (const p of ALL) {
    const a = answers[p.key]!;
    const chosen = a.choice === 'same' ? 'no difference' : a.order['AB'.indexOf(a.choice!)] === 'layered' ? 'with it' : 'without it (the old voice)';
    t.insertAdjacentHTML('beforeend', `<tr><td>${NAMES[p.layer]}</td><td>${FAMILIES[p.song]!.name}, ${singerName(p.singer)}</td><td>${chosen}</td><td>${a.note ?? ''}</td></tr>`);
  }
  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'respond next';
  again.textContent = 'Start the pairs again';
  again.addEventListener('click', () => {
    answers = {};
    keep();
    show();
  });
  $('#result').replaceChildren(t, again);
}

/** Free play: a song, the layers on or off, with the band or alone. */
function free(): void {
  const box = $('#free');
  const on = new Set<Layer>(LAYERS.filter((l) => DEFAULTS.get(l)));
  let song = SONGS[0]!;
  let fHear: Hear = 'alone';
  let fPassage: Passage = 'verse';
  const songs = document.createElement('div');
  songs.className = 'row';
  for (const s of SONGS.filter((x) => FAMILIES[x.id])) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${FAMILIES[s.id]!.name}, ${singerName(s.singer)}`;
    b.setAttribute('aria-pressed', String(s === song));
    b.addEventListener('click', () => {
      song = s;
      stop();
      for (const x of songs.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
    });
    songs.append(b);
  }
  const layers = document.createElement('div');
  layers.className = 'row';
  for (const l of LAYERS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = NAMES[l]!;
    b.setAttribute('aria-pressed', String(on.has(l)));
    b.addEventListener('click', () => {
      if (on.has(l)) on.delete(l);
      else on.add(l);
      stop();
      b.setAttribute('aria-pressed', String(on.has(l)));
    });
    layers.append(b);
  }
  const how = choices(HEARS, () => fHear, (v) => (fHear = v));
  const where = choices(PASSAGES, () => fPassage, (v) => (fPassage = v));
  const hint = document.createElement('p');
  hint.className = 'muted';
  hint.textContent = 'It starts as the app has it (the new voice, kept clean of the grit). With "the sung voice made anew" off it is the old voice; the ring and the breath matching are for the old voice. Each new mix takes a few seconds to make the first time.';
  const plays = document.createElement('div');
  plays.className = 'plays';
  plays.append(player('Play', () => clipFor(song.id, song.singer, [...on], fHear, fPassage)));
  box.replaceChildren(songs, layers, how, where, plays, hint);
}

/**
 * What each layer adds, measured (?measure=1): the singer alone, the layer on against off, the difference. Its energy against the
 * voice's (dB), its loudest 50 ms against the voice's typical 50 ms (the median of those it sings in, dB), and how much of it falls
 * where the voice is silent (more than 30 dB under that typical level).
 */
async function measure(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = await measureTone();
  const mono = (x: [Float32Array, Float32Array]) => x[0].map((v, i) => (v + x[1][i]!) / 2);
  const W = 2400;
  for (const s of SONGS.filter((x) => FAMILIES[x.id])) {
    const plain = mono((await render(s.id, s.singer, [], 'alone', 'verse', true)).stems!.lead);
    const windows = (x: Float32Array) => {
      const w: number[] = [];
      for (let i = 0; i + W <= x.length; i += W) {
        let e = 0;
        for (let k = i; k < i + W; k++) e += x[k]! ** 2;
        w.push(e / W);
      }
      return w;
    };
    const pw = windows(plain);
    const sung = pw.filter((e) => e > 1e-9).sort((a, b) => a - b);
    const typical = sung[Math.floor(sung.length / 2)] ?? 1e-9;
    const total = pw.reduce((a, b) => a + b, 0);
    for (const l of LAYERS) {
      const on = mono((await render(s.id, s.singer, [l], 'alone', 'verse', true)).stems!.lead);
      const n = Math.min(on.length, plain.length);
      const d = new Float32Array(n);
      for (let i = 0; i < n; i++) d[i] = on[i]! - plain[i]!;
      const dw = windows(d);
      const added = dw.reduce((a, b) => a + b, 0);
      const loudest = Math.max(...dw);
      let gaps = 0;
      dw.forEach((e, i) => {
        if (pw[i]! < typical / 1000) gaps += e;
      });
      // (An inhale is an event in a gap: counted as runs of windows in the gaps with something added.)
      let events = 0;
      let inRun = false;
      dw.forEach((e, i) => {
        const hit = pw[i]! < typical / 1000 && e > typical / 1e4;
        if (hit && !inRun) events++;
        inRun = hit;
      });
      out.push({
        name: `${s.id} (${s.singer}): ${l}`,
        ok: true,
        detail: `added ${(10 * Math.log10(added / total)).toFixed(1)} dB of the voice's energy; loudest 50 ms ${(10 * Math.log10(loudest / typical)).toFixed(1)} dB against the voice's typical; ${((100 * gaps) / Math.max(added, 1e-20)).toFixed(0)}% of it in the gaps; ${events} events in the gaps`,
      });
    }
  }
  return out;
}

/** A power spectrum (radix-2 FFT, Hann window). */
function spectrum(x: Float32Array): Float64Array {
  const n = x.length;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = x[i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const [c, sn] = [Math.cos(a * k), Math.sin(a * k)];
        const [ur, ui] = [re[i + k]!, im[i + k]!];
        const vr = re[i + k + len / 2]! * c - im[i + k + len / 2]! * sn;
        const vi = re[i + k + len / 2]! * sn + im[i + k + len / 2]! * c;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
      }
  }
  const p = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) p[i] = re[i]! ** 2 + im[i]! ** 2;
  return p;
}

/**
 * The voice's tone as rendered against VocalSet's singers (?measure=1): a held vowel (ah, ee, oo) at two middle pitches for each
 * singer, the old voice and with the singer's formant; each harmonic's power into the singers' measuring bands, as tools/learn-voice.py
 * measures a recording; the mean difference by region and the weighted error, as tools/fit-voice.py has it. And how much louder it is.
 */
async function measureTone(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const data = SINGERS as unknown as { bands_hz: number[]; envelopes: Record<string, { db: (number | null)[] }> };
  const centres = data.bands_hz;
  const edges = [centres[0]! / 2 ** (1 / 12), ...centres.slice(1).map((c, i) => Math.sqrt(c * centres[i]!)), centres[centres.length - 1]! * 2 ** (1 / 12)];
  const regions: [number, number][] = [[100, 300], [300, 600], [600, 1200], [1200, 2400], [2400, 3600], [3600, 5000], [5000, 6500]];
  const N = 32768;
  type Way = 'old' | 'presence' | 'matched' | 'smooth';
  const WAYS: Way[] = ['old', 'presence', 'matched', 'smooth'];
  const WAY_NAMES: Record<Way, string> = { old: 'the old voice', presence: 'with the ring (round two)', matched: 'the ring, low end and breath matched', smooth: 'matched, and no tick in each pulse' };
  const take = async (body: typeof BODIES.high, pitch: number, vowel: 'ah' | 'eh' | 'ee' | 'oh' | 'oo', way: Way) => {
    const ctx = new OfflineAudioContext(1, 48000 * 1.4, 48000);
    voiceTone.presence = way !== 'old';
    voiceTone.chest = voiceTone.breath = way === 'matched' || way === 'smooth';
    voiceTone.smooth = way === 'smooth';
    try {
      const v = new Voice(ctx, { ...neutralColour(), grit: Number(params.get('grit') ?? 0) }, true, body);
      v.output.connect(ctx.destination);
      v.play({ time: 0.05, pitch, duration: 1.2, velocity: 0.8, sing: { vowel } });
      return (await ctx.startRendering()).getChannelData(0);
    } finally {
      voiceTone.presence = voiceTone.chest = voiceTone.breath = voiceTone.smooth = false;
    }
  };
  const bandsOf = (x: Float32Array, f0: number) => {
    const p = spectrum(x.slice(Math.round(0.4 * 48000), Math.round(0.4 * 48000) + N));
    const bin = 48000 / N;
    const hp: number[] = [];
    for (let k = 1; k * f0 <= 8000; k++) {
      let e = 0;
      for (let i = Math.round(((k - 0.5) * f0) / bin); i < Math.round(((k + 0.5) * f0) / bin); i++) e += p[i]!;
      hp.push(e);
    }
    const total = hp.reduce((a, b) => a + b, 0);
    return centres.map((_, b) => {
      const inBand = hp.filter((_, k) => (k + 1) * f0 >= edges[b]! && (k + 1) * f0 < edges[b + 1]!);
      return inBand.length ? 10 * Math.log10(inBand.reduce((a, c) => a + c, 0) / inBand.length / total) : NaN;
    });
  };
  /** VocalSet's harmonics-to-noise (tools/learn-voice.py): 1-5 kHz, the bins near a harmonic against those between, median of frames. */
  const hnrOf = (x: Float32Array, f0: number) => {
    const n = 4096, bin = 48000 / n;
    const got: number[] = [];
    for (let a = Math.round(0.35 * 48000); a + n <= Math.round(1.15 * 48000); a += 2400) {
      const p = spectrum(x.slice(a, a + n));
      const near: number[] = [], between: number[] = [];
      for (let i = Math.ceil(1000 / bin); i < 5000 / bin; i++) {
        const ph = ((i * bin) / f0) % 1;
        if (ph < 0.08 || ph > 0.92) near.push(p[i]!);
        else if (ph > 0.35 && ph < 0.65) between.push(p[i]!);
      }
      between.sort((u, v) => u - v);
      got.push(10 * Math.log10(near.reduce((u, v) => u + v, 0) / near.length / (between[between.length >> 1]! + 1e-30)));
    }
    got.sort((u, v) => u - v);
    return got[got.length >> 1]!;
  };
  const out: { name: string; ok: boolean; detail: string }[] = [];
  // (Where in the range, ?range=low|mid|high: the singers' own, as VocalSet's envelopes are kept; the low singer sounds an octave down.)
  const range = (params.get('range') ?? 'mid') as 'low' | 'mid' | 'high';
  const AT = { low: [[56, 58], [56, 59]], mid: [[64, 69], [60, 65]], high: [[74, 77], [74, 79]] }[range];
  for (const [sex, body, pitches] of [['f', BODIES.high, AT[0]!], ['m', BODIES.low, AT[1]!]] as const) {
    const sums = Object.fromEntries(WAYS.map((w) => [w, regions.map(() => [0, 0])])) as Record<Way, number[][]>;
    const errs = Object.fromEntries(WAYS.map((w) => [w, [] as number[]])) as Record<Way, number[]>;
    const louder: number[] = [];
    const lufs: string[] = [];
    /** The fundamental's share of the whole, dB: [ours old, ours with the ring, the singers'] for each note. */
    const fundamental: number[][] = [];
    const hnr: number[][] = [];
    const byVowel: Record<string, number[]> = {};
    for (const vowel of (params.get('vowelset') ?? 'ah,ee,oo').split(',') as ('ah' | 'eh' | 'ee' | 'oh' | 'oo')[]) {
      const target = data.envelopes[`${sex}/${vowel}/all/${range}`]!.db.map((v) => (v === null ? NaN : v));
      for (const pitch of pitches) {
        // (The low singer sounds an octave under the note written for him.)
        const f0 = 440 * 2 ** ((pitch + body.shift - 69) / 12);
        const xs = { old: await take(body, pitch, vowel, 'old'), presence: await take(body, pitch, vowel, 'presence'), matched: await take(body, pitch, vowel, 'matched'), smooth: await take(body, pitch, vowel, 'smooth') };
        const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
        louder.push(loudness([xs.smooth, xs.smooth], 48000).integrated - loudness([xs.matched, xs.matched], 48000).integrated);
        lufs.push(`${loudness([xs.matched, xs.matched], 48000).integrated.toFixed(1)}/${loudness([xs.smooth, xs.smooth], 48000).integrated.toFixed(1)}`);
        void rms;
        const at = centres.findIndex((_, i) => f0 >= edges[i]! && f0 < edges[i + 1]!);
        hnr.push(WAYS.map((w) => hnrOf(xs[w], f0)));
        fundamental.push([...WAYS.map((w) => bandsOf(xs[w], f0)[at]!), target[at]!]);
        for (const way of WAYS) {
          const m = bandsOf(xs[way], f0);
          regions.forEach(([a, b], r) => {
            centres.forEach((c, i) => {
              if (c >= a && c < b && Number.isFinite(m[i]!) && Number.isFinite(target[i]!)) {
                sums[way][r]![0]! += m[i]! - target[i]!;
                sums[way][r]![1]!++;
              }
            });
          });
          const use = centres.map((c, i) => c >= 100 && c <= 6500 && Number.isFinite(m[i]!) && Number.isFinite(target[i]!));
          const top = Math.max(...target.filter((_, i) => use[i]));
          let sw = 0, se = 0;
          use.forEach((u, i) => {
            if (!u) return;
            const w = Math.max(0.2, Math.min(1, 1 - (top - target[i]! - 30) / 20));
            sw += w;
            se += w * Math.abs(m[i]! - target[i]!);
          });
          errs[way].push(se / sw);
          (byVowel[`${vowel}/${way}`] ??= []).push(se / sw);
        }
      }
    }
    const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
    for (const way of WAYS)
      out.push({ name: `tone, ${sex === 'f' ? 'the high singer' : 'the low singer'}, ${WAY_NAMES[way]}`, ok: true, detail: `error against the singers ${mean(errs[way]).toFixed(1)} dB; by region (Hz, dB against them) ${regions.map(([a, b], r) => `${a}-${b} ${(sums[way][r]![0]! / Math.max(1, sums[way][r]![1]!)).toFixed(1)}`).join(', ')}` });
    out.push({ name: `tone, ${sex === 'f' ? 'the high singer' : 'the low singer'}, error by vowel`, ok: true, detail: [...new Set(Object.keys(byVowel).map((k) => k.split('/')[0]!))].map((v) => `${v} ${WAYS.map((w) => mean(byVowel[`${v}/${w}`]!).toFixed(1)).join('/')}`).join('; ') + ` dB (${WAYS.join('/')})` });
    const singersHnr = (SINGERS as unknown as { breath: Record<string, { hnr_db: number }> }).breath[`${sex}/mf`]!.hnr_db;
    out.push({ name: `tone, ${sex === 'f' ? 'the high singer' : 'the low singer'}: harmonics over the noise between them (1-5 kHz)`, ok: true, detail: `${WAYS.map((w, k) => `${w} ${mean(hnr.map((x) => x[k]!)).toFixed(1)}`).join(', ')} dB; the singers ${singersHnr.toFixed(1)}` });
    const f = (k: number) => mean(fundamental.map((x) => x[k]!).filter(Number.isFinite));
    out.push({ name: `tone, ${sex === 'f' ? 'the high singer' : 'the low singer'}: the fundamental's share`, ok: true, detail: `${WAYS.map((w, k) => `${w} ${f(k).toFixed(1)}`).join(', ')} dB; the singers ${f(WAYS.length).toFixed(1)} (of the whole; at ${pitches.map((p) => (440 * 2 ** ((p + body.shift - 69) / 12)).toFixed(0)).join(' and ')} Hz)` });
    out.push({ name: `tone, ${sex === 'f' ? 'the high singer' : 'the low singer'}: louder, smooth against matched`, ok: true, detail: `${mean(louder).toFixed(1)} LU; LUFS matched/smooth ${lufs.join(' ')} (the lab's clips are levelled)` });
  }
  return out;
}

/**
 * The wobble in loudness at the vibrato's rate (?measure=1&only=wobble): a held note sung with vibrato, its level in 10 ms frames, the
 * part of it at 3.5-8 Hz (dB rms), as measured in VocalSet's singers (their vibrato: women 1.06 dB, men 0.86; straight about 0.5).
 */
async function measureWobble(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = [];
  const wobble = (x: Float32Array) => {
    const db: number[] = [];
    for (let i = Math.round(0.9 * 48000); i + 480 <= Math.round(2.18 * 48000); i += 480) {
      let e = 0;
      for (let k = i; k < i + 480; k++) e += x[k]! ** 2;
      db.push(10 * Math.log10(e / 480 + 1e-18));
    }
    const W = db.length;
    const m = db.reduce((a, b) => a + b, 0) / W;
    let band = 0;
    for (let k = 1; k < W / 2; k++) {
      const f = k / (W * 0.01);
      if (f < 3.5 || f > 8) continue;
      let re = 0, im = 0;
      db.forEach((v, n) => {
        re += (v - m) * Math.cos((2 * Math.PI * k * n) / W);
        im -= (v - m) * Math.sin((2 * Math.PI * k * n) / W);
      });
      band += re * re + im * im;
    }
    return Math.sqrt(2 * band) / W;
  };
  const ways: [string, Partial<typeof voiceTone>][] = [['old', {}], ['ring', { presence: true }], ['matched', { presence: true, chest: true, breath: true }]];
  for (const [who, body, pitches] of [['high', BODIES.high, [57, 64, 72]], ['low', BODIES.low, [55, 62, 70]]] as const) {
    for (const vib of [0.5, 1]) {
      const row: string[] = [];
      for (const [name, tone] of ways) {
        const got: string[] = [];
        for (const pitch of pitches) {
          const per: number[] = [];
          for (const vowel of ['ah', 'ee', 'oo'] as const) {
            Object.assign(voiceTone, { presence: false, chest: false, breath: false }, tone);
            try {
              const ctx = new OfflineAudioContext(1, 48000 * 2.6, 48000);
              const v = new Voice(ctx, neutralColour(), true, body);
              v.output.connect(ctx.destination);
              v.play({ time: 0.05, pitch, duration: 2.3, velocity: 0.8, sing: { vowel, vibrato: vib } });
              per.push(wobble((await ctx.startRendering()).getChannelData(0)));
            } finally {
              Object.assign(voiceTone, { presence: false, chest: false, breath: false });
            }
          }
          got.push((per.reduce((a, b) => a + b, 0) / per.length).toFixed(2));
        }
        row.push(`${name} ${got.join('/')}`);
      }
      out.push({ name: `wobble, the ${who} singer, vibrato ${vib}`, ok: true, detail: `${row.join('; ')} dB rms (low/middle/high note, ${pitches.map((p) => (440 * 2 ** ((p + body.shift - 69) / 12)).toFixed(0)).join('/')} Hz)` });
    }
  }
  return out;
}

/**
 * Clicks in the lead (?measure=1&only=clicks): the singer alone, the verse into the chorus; above 2 kHz in 2 ms frames, a click a frame
 * 12 dB or more over the median of the 60 ms around it and gone again within 6 ms. Counted per minute, for each way.
 */
async function measureClicks(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = [];
  const count = async (x: Float32Array) => {
    const ctx = new OfflineAudioContext(1, x.length, 48000);
    const b = ctx.createBuffer(1, x.length, 48000);
    b.copyToChannel(x as Float32Array<ArrayBuffer>, 0);
    const src = ctx.createBufferSource();
    src.buffer = b;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2000;
    const hp2 = ctx.createBiquadFilter();
    hp2.type = 'highpass';
    hp2.frequency.value = 2000;
    src.connect(hp).connect(hp2).connect(ctx.destination);
    src.start();
    const y = (await ctx.startRendering()).getChannelData(0);
    const F = 96;
    const e: number[] = [];
    for (let i = 0; i + F <= y.length; i += F) {
      let s2 = 0;
      for (let k = i; k < i + F; k++) s2 += y[k]! ** 2;
      e.push(10 * Math.log10(s2 / F + 1e-20));
    }
    let clicks = 0;
    for (let i = 15; i < e.length - 15; i++) {
      const around = [...e.slice(i - 15, i - 1), ...e.slice(i + 4, i + 16)].sort((a, b) => a - b);
      const med = around[around.length >> 1]!;
      if (e[i]! > med + 12 && e[i]! >= e[i - 1]! && e[i]! > e[i + 1]! && e[i + 3]! < e[i]! - 6) clicks++;
    }
    // (And how peaky the top is: the loudest 2 ms in each 10 ms over the quietest, median; VocalSet's men 3.1 dB, women 1.0.)
    const peaky: number[] = [];
    for (let a = 0; a + 5 <= e.length; a += 5) peaky.push(Math.max(...e.slice(a, a + 5)) - Math.min(...e.slice(a, a + 5)));
    peaky.sort((u, v) => u - v);
    lastPeaky = peaky[peaky.length >> 1]!;
    return (clicks / (x.length / 48000)) * 60;
  };
  let lastPeaky = 0;
  const ways: [string, Layer[]][] = [['old', []], ['ring', ['presence']], ['ring+chest', ['presence', 'chest']], ['ring+breath', ['presence', 'breath']], ['matched', ['presence', 'chest', 'breath']], ['matched+smooth', ['presence', 'chest', 'breath', 'smooth']]];
  // (A held note first: a click there is the buzz's own, not a note's start or end.)
  for (const [pitch, vowel] of [[57, 'ah'], [62, 'oo']] as const) {
    const row: string[] = [];
    for (const [name, on] of ways) {
      Object.assign(voiceTone, { presence: on.includes('presence'), chest: on.includes('chest'), breath: on.includes('breath'), smooth: on.includes('smooth') });
      try {
        const ctx = new OfflineAudioContext(1, 48000 * 3, 48000);
        const v = new Voice(ctx, neutralColour(), true, BODIES.low);
        v.output.connect(ctx.destination);
        v.play({ time: 0.2, pitch, duration: 2.4, velocity: 0.8, sing: { vowel } });
        const x = (await ctx.startRendering()).getChannelData(0).slice(Math.round(0.5 * 48000), Math.round(2.4 * 48000));
        row.push(`${name} ${(await count(x)).toFixed(0)} (${lastPeaky.toFixed(1)} dB)`);
      } finally {
        Object.assign(voiceTone, { presence: false, chest: false, breath: false, smooth: false });
      }
    }
    out.push({ name: `clicks a minute, a held ${vowel}, the low singer at ${(440 * 2 ** ((pitch - 12 - 69) / 12)).toFixed(0)} Hz`, ok: true, detail: row.join(', ') });
  }
  for (const s of SONGS.filter((x) => FAMILIES[x.id])) {
    const row: string[] = [];
    for (const [name, on] of ways) {
      const lead = (await render(s.id, s.singer, on, 'alone', 'verse', true)).stems!.lead;
      row.push(`${name} ${(await count(lead[0].map((v, i) => (v + lead[1][i]!) / 2))).toFixed(0)}`);
    }
    out.push({ name: `clicks a minute, ${s.id} (${s.singer})`, ok: true, detail: row.join(', ') });
  }
  return out;
}

/**
 * The voice alone as WAV files, for tools/compare-voices.py (?measure=1&only=export, the check's folder for posted files): each song's
 * singer, the old voice and the best of the rounds (the ring, the low end and the breath matched, the band's grit kept off), verse into
 * chorus, the singer's stem with the backing singers silent; and on vowels alone.
 */
/**
 * The singer's slots (Voice.slots, 18 Dec) against a node a note, as before: notes alone, with a consonant, overlapping and reused, held
 * with vibrato, a swell and a scoop, and a pushed note through the rasp; the largest difference against each render's loudest (dB).
 */
async function slotsAgainstOwn(): Promise<string[]> {
  const cases: [string, number, Note[]][] = [
    ['plain', 0, [{ time: 0.1, pitch: 52, duration: 0.5, velocity: 0.7, sing: { vowel: 'ah' } }]],
    ['overlapping and reused', 0, [{ time: 0.1, pitch: 52, duration: 0.5, velocity: 0.7, sing: { vowel: 'ah' } }, { time: 0.4, pitch: 55, duration: 0.5, velocity: 0.7, sing: { vowel: 'oh', consonant: 'd' } }, { time: 2.0, pitch: 57, duration: 0.5, velocity: 0.7, sing: { vowel: 'ee', consonant: 'l' } }]],
    ['held', 0, [{ time: 0.1, pitch: 52, duration: 1.5, velocity: 0.7, sing: { vowel: 'ah', vibrato: 1, swell: 0.5, scoop: 40 } }]],
    ['rasped', 0.3, [{ time: 0.1, pitch: 52, duration: 0.8, velocity: 0.95, sing: { vowel: 'ah' } }]],
  ];
  const rows: string[] = [];
  for (const [name, rough, notes] of cases) {
    const got: Float32Array[] = [];
    for (const own of [true, false]) {
      const ctx = new OfflineAudioContext(1, 48000 * 3, 48000);
      await prepareSung(ctx);
      slotTrial.own = own;
      try {
        const v = new Voice(ctx, neutralColour(), true, BODIES.low, rough, true);
        v.output.connect(ctx.destination);
        for (const n of notes) v.play(n);
        got.push((await ctx.startRendering()).getChannelData(0));
      } finally {
        slotTrial.own = false;
      }
    }
    let d = 0;
    let peak = 0;
    for (let k = 0; k < got[0]!.length; k++) {
      d = Math.max(d, Math.abs(got[0]![k]! - got[1]![k]!));
      peak = Math.max(peak, Math.abs(got[0]![k]!));
    }
    rows.push(`${name} ${(20 * Math.log10(Math.max(1e-12, d) / peak)).toFixed(0)}`);
  }
  return rows;
}

/**
 * Consonants made in the mouth (voiceTone.mouth, LEADS 23): each burst alone (a note with it, less the same note with the burst silenced),
 * into the mouth against beside the voice, dB; the low singer, an "ah" on A3, at mouthBurst.into as it is.
 */
export async function burstsInMouth(): Promise<{ name: string; db: number }[]> {
  const cases: [string, Inflection][] = [
    ['t', { vowel: 'ah', consonant: 't' }], ['k', { vowel: 'ah', consonant: 'k' }], ['p', { vowel: 'ah', consonant: 'p' }],
    ['d', { vowel: 'ah', consonant: 'd' }], ['b', { vowel: 'ah', consonant: 'b' }], ['g', { vowel: 'ah', consonant: 'g' }],
    ['s', { vowel: 'ah', consonant: 's' }], ['st', { vowel: 'ah', consonant: 't', lead: 's' }],
    ['-t', { vowel: 'ah', stop: 't' }], ['-k', { vowel: 'ah', stop: 'k' }], ['-p', { vowel: 'ah', stop: 'p' }], ['-s', { vowel: 'ah', stop: 's' }],
  ];
  const into = mouthBurst.into;
  const render1 = async (sing: Inflection, mouth: boolean, burst: boolean): Promise<Float32Array> => {
    const ctx = new OfflineAudioContext(1, 48000 * 1.5, 48000);
    await prepareSung(ctx);
    voiceTone.mouth = mouth;
    mouthBurst.into = burst ? into : 0;
    mouthBurst.beside = burst ? 1 : 0;
    try {
      const v = new Voice(ctx, neutralColour(), true, BODIES.low, 0, true);
      v.output.connect(ctx.destination);
      v.play({ time: 0.3, pitch: 57, duration: 0.5, velocity: 0.75, sing });
      return (await ctx.startRendering()).getChannelData(0);
    } finally {
      voiceTone.mouth = false;
      mouthBurst.into = into;
      mouthBurst.beside = 1;
    }
  };
  const alone = async (sing: Inflection, mouth: boolean) => {
    const [a, b] = [await render1(sing, mouth, true), await render1(sing, mouth, false)];
    let e = 0;
    for (let k = 0; k < a.length; k++) e += (a[k]! - b[k]!) ** 2;
    return e;
  };
  const out: { name: string; db: number }[] = [];
  for (const [name, sing] of cases) out.push({ name, db: 10 * Math.log10((await alone(sing, true)) / Math.max(1e-20, await alone(sing, false))) });
  return out;
}

/**
 * How a phrase begins (?measure=1&only=onset; round eight: "a big 'boop' sound right at the start of the phrase… like a trumpet burp"):
 * four like notes after a silence (an "ah", 0.3 s each, joined; plain, and each on an "l"), each singer, the voice as the app has it, with
 * voiceTone.onset, and the old one, posted as WAV files (onset-{singer}-{plain|l}-{new|onset|old}.wav) for tools/onsets.py; and each note's level (dB, its middle).
 */
async function measureOnset(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = [];
  for (const who of ['low', 'high'] as const)
    for (const cons of ['plain', 'l'] as const)
      for (const way of ['new', 'onset', 'old'] as const) {
        const next = way !== 'old';
        const ctx = new OfflineAudioContext(1, 48000 * 6, 48000);
        await prepareSung(ctx);
        voiceSource.next = next;
        voiceTone.onset = way === 'onset';
        let mono: Float32Array;
        try {
          const v = new Voice(ctx, neutralColour(), true, BODIES[who], 0, true);
          v.output.connect(ctx.destination);
          for (const start of [0.5, 3]) for (let k = 0; k < 4; k++) v.play({ time: start + 0.3 * k, pitch: who === 'low' ? 52 : 64, duration: 0.29, velocity: 0.8, sing: { vowel: 'ah', ...(cons === 'l' ? { consonant: 'l' as const } : {}) } });
          mono = (await ctx.startRendering()).getChannelData(0);
        } finally {
          backToDefaults();
        }
        const level = (a: number, b: number) => {
          let e = 0;
          for (let i = Math.round(a * 48000); i < Math.round(b * 48000); i++) e += mono[i]! ** 2;
          return 10 * Math.log10(e / ((b - a) * 48000) + 1e-20);
        };
        const notes = [0, 1, 2, 3].map((k) => level(0.5 + 0.3 * k + 0.05, 0.5 + 0.3 * k + 0.25));
        const name = `onset-${who}-${cons}-${way}.wav`;
        await fetch(`http://127.0.0.1:${port}/file/${name}`, { method: 'POST', body: encodeWav([mono], 48000, 24) as BlobPart, mode: 'no-cors' });
        out.push({ name, ok: true, detail: `notes against the fourth: ${notes.map((x) => (x - notes[3]!).toFixed(1)).join(', ')} dB` });
      }
  return out;
}


async function exportVoices(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = [];
  const ways: [string, Layer[]][] = (params.get('ways') ?? 'old,best,next').split(',').map((w) => [w, w === 'best' ? ['presence', 'chest', 'breath', 'clean'] : w === 'next' ? ['next', 'clean'] : w === 'air' ? ['next', 'clean', 'air'] : w === 'home' ? ['next', 'clean', 'home'] : w === 'both' ? ['next', 'clean', 'air', 'home'] : w === 'onset' ? ['next', 'clean', 'home', 'onset'] : w === 'now' ? ['next', 'clean', 'home'] : []]);
  for (const s of SONGS.filter((x) => FAMILIES[x.id])) {
    for (const [name, on] of ways) {
      // (Dry, as the real singers were recorded: the lead singer's notes caught as the song plays them, then sung again with no room.)
      const caught: { voice: Voice; note: Note }[] = [];
      const play = Voice.prototype.play;
      Voice.prototype.play = function (this: Voice, note: Note) {
        if ((this as unknown as { lead: boolean }).lead) caught.push({ voice: this, note: { ...note, ...(note.sing ? { sing: { ...note.sing } } : {}) } });
        return play.call(this, note);
      };
      let length = 0;
      try {
        length = (await render(s.id, s.singer, on, 'alone', 'verse', true)).stems!.lead[0].length;
      } finally {
        Voice.prototype.play = play;
      }
      const ctx = new OfflineAudioContext(1, length, 48000);
      await prepareSung(ctx);
      for (const l of LAYERS) setLayer(l, on.includes(l));
      let mono: Float32Array;
      try {
        const was = caught[0]?.voice as unknown as { body: typeof BODIES.high; colour: ReturnType<typeof neutralColour>; rough: number } | undefined;
        const v = new Voice(ctx, was?.colour ?? neutralColour(), true, was?.body ?? BODIES[s.singer], was?.rough ?? 0, true);
        v.output.connect(ctx.destination);
        for (const c of caught) v.play(c.note);
        mono = (await ctx.startRendering()).getChannelData(0);
      } finally {
        backToDefaults();
      }
      const file = `ours-${s.singer}-${s.id}-${name}.wav`;
      await fetch(`http://127.0.0.1:${port}/file/${file}`, { method: 'POST', body: encodeWav([mono], 48000, 24) as BlobPart, mode: 'no-cors' });
      out.push({ name: file, ok: true, detail: `${(mono.length / 48000).toFixed(1)} s` });
    }
  }
  return out;
}

/**
 * What the sung voice costs to render (?measure=1&only=cost): a whole Britpop and a whole Soul ballad offline, the new voice and the old,
 * seconds of the computer's time for each (the same piece, the band in).
 */
async function measureCost(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = [];
  for (const song of (params.get('songs') ?? 'britpop,soul-ballad').split(',')) {
    const family = FAMILIES[song]!;
    const times: string[] = [];
    for (const next of [true, false]) {
      const steering: Steering = { energy: null, mood: family.intent.mood ?? 0.5, variation: 0.7, evolve: 0.5, richness: 0.5, element: 0.5, words: true, hook: 'voice', singer: 'low', produced: 0 };
      voiceSource.next = next;
      sungMade.slots = sungMade.own = 0;
      const t = performance.now();
      try {
        const r = await renderPiece({ piece: { family, seed: seedOf(song) }, steering, trims: {}, stems: false, tempoScale: 1, seconds: 1 });
        times.push(`${next ? 'new' : 'old'} ${((performance.now() - t) / 1000).toFixed(1)} s for ${(r.mix[0].length / 48000).toFixed(0)} s${next ? ` (${sungMade.slots} slots, ${sungMade.own} notes on their own)` : ''}`);
      } finally {
        backToDefaults();
      }
    }
    out.push({ name: `cost: ${song}`, ok: true, detail: times.join('; ') });
  }
  return out;
}

/**
 * The voice's own cost (?measure=1&only=bench): 40 notes of 2 s, the new voice and the old, in an 11-second render: sounding at the start
 * (eight at a time), or all made at the start and waiting silent until 9 s (how a whole piece rendered offline makes its notes).
 */
async function measureBench(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const rows: string[] = [];
  for (const wait of [false, true])
    for (const next of [true, false]) {
      const ctx = new OfflineAudioContext(1, 48000 * 11, 48000);
      await prepareSung(ctx);
      voiceSource.next = next;
      try {
        const v = Array.from({ length: 8 }, () => new Voice(ctx, neutralColour(), true, BODIES.low, 0, true));
        v.forEach((x) => x.output.connect(ctx.destination));
        for (let k = 0; k < 40; k++) v[k % 8]!.play({ time: wait ? 9 : 0.05 + 2 * Math.floor(k / 8), pitch: 52 + (k % 8), duration: 1.9, velocity: 0.75, sing: { vowel: 'ah', consonant: 'l' } });
        const t1 = performance.now();
        await ctx.startRendering();
        rows.push(`${next ? 'new' : 'old'}${wait ? ', waiting till 9 s' : ', at once'}: ${(performance.now() - t1).toFixed(0)} ms`);
      } finally {
        backToDefaults();
      }
    }
  // The worklet alone: 40 of its nodes, 2 s each, eight at a time, straight to the output; and with their processing skipped (stop 0).
  for (const live of [true, false]) {
    const ctx = new OfflineAudioContext(1, 48000 * 11, 48000);
    await prepareSung(ctx);
    for (let k = 0; k < 40; k++) {
      const at = 0.05 + 2 * Math.floor(k / 8);
      const s = sungNode(ctx, k + 1, live ? at : 0, live ? at + 2 : 0);
      s.p('frequency').value = 130;
      s.node.connect(ctx.destination);
    }
    const t1 = performance.now();
    await ctx.startRendering();
    rows.push(`the worklet alone${live ? '' : ', stopped at once'}: ${(performance.now() - t1).toFixed(0)} ms`);
  }
  return [{ name: 'the voice alone: 80 note-seconds', ok: true, detail: rows.join('; ') }];
}

/**
 * Held notes for fitting the breath by height (?measure=1&only=air, voiceTone.air): each singer across their range, an "ah" and an
 * "oh" held 1.6 s, at the edge 0, a third, two thirds and all the way (airTrial), posted as WAV files (air-{singer}-{note}-{vowel}-{edge %}.wav) for
 * tools/compare-voices.py's measure of harmonics over noise, the one the real singers were measured by.
 */
async function measureAir(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = [];
  const grid: [('high' | 'low'), number[]][] = [['low', [43, 46, 49, 52, 55, 58, 61, 64]], ['high', [55, 58, 61, 64, 67, 70, 73, 76, 79]]];
  let n = 0;
  for (const [who, pitches] of grid)
    for (const pitch of pitches)
      for (const vowel of ['ah', 'oh'] as const)
        for (const edge of [0, 0.33, 0.67, 1]) {
          const ctx = new OfflineAudioContext(1, 48000 * 1.8, 48000);
          await prepareSung(ctx);
          airTrial.edge = edge;
          let mono: Float32Array;
          try {
            const v = new Voice(ctx, neutralColour(), true, { ...BODIES[who], shift: 0 }, 0, true);
            v.output.connect(ctx.destination);
            v.play({ time: 0.05, pitch, duration: 1.6, velocity: 0.75, sing: { vowel } });
            mono = (await ctx.startRendering()).getChannelData(0);
          } finally {
            airTrial.edge = -1;
          }
          await fetch(`http://127.0.0.1:${port}/file/air-${who}-${pitch}-${vowel}-${Math.round(edge * 100)}.wav`, { method: 'POST', body: encodeWav([mono], 48000, 24) as BlobPart, mode: 'no-cors' });
          n++;
        }
  out.push({ name: 'held notes for the breath by height', ok: n > 0, detail: `${n} files` });
  return out;
}

/**
 * The sung voice's level against the old voice's, note by note (?measure=1&only=levels): every vowel, across each singer's range, a
 * held note's loudness (LUFS over its middle) with the old voice and the new; and the spread of the difference.
 */
async function measureLevels(): Promise<{ name: string; ok: boolean; detail: string }[]> {
  const out: { name: string; ok: boolean; detail: string }[] = [];
  const take = async (body: typeof BODIES.high, pitch: number, vowel: 'ah' | 'eh' | 'ee' | 'oh' | 'oo', next: boolean, velocity: number) => {
    const ctx = new OfflineAudioContext(2, 48000 * 1.4, 48000);
    await prepareSung(ctx);
    voiceSource.next = next;
    try {
      const v = new Voice(ctx, neutralColour(), true, body);
      v.output.connect(ctx.destination);
      v.play({ time: 0.05, pitch, duration: 1.2, velocity, sing: { vowel } });
      const r = await ctx.startRendering();
      const a = r.getChannelData(0).slice(0.3 * 48000, 1.1 * 48000);
      return loudness([a, a], 48000).integrated;
    } finally {
      backToDefaults();
    }
  };
  for (const [who, body, pitches] of [['high', BODIES.high, [60, 64, 67, 72, 76, 79]], ['low', BODIES.low, [55, 60, 64, 67, 72]]] as const) {
    const diffs: number[] = [];
    const rows: string[] = [];
    for (const vowel of ['ah', 'eh', 'ee', 'oh', 'oo'] as const) {
      const row: string[] = [];
      for (const pitch of pitches) {
        const d = (await take(body, pitch, vowel, true, 0.8)) - (await take(body, pitch, vowel, false, 0.8));
        diffs.push(d);
        row.push(d.toFixed(1));
      }
      rows.push(`${vowel} ${row.join(' ')}`);
    }
    const soft = (await take(body, 64, 'ah', true, 0.4)) - (await take(body, 64, 'ah', false, 0.4));
    // Brighter as it is sung harder (real singers +16 to +23 Hz of centroid a dB, compare-voices.py): a held ah at five strengths.
    const pts: [number, number][] = [];
    for (const vel of [0.45, 0.6, 0.75, 0.9, 1]) {
      const ctx = new OfflineAudioContext(1, 48000 * 1.4, 48000);
      await prepareSung(ctx);
      voiceSource.next = true;
      try {
        const v = new Voice(ctx, neutralColour(), true, body);
        v.output.connect(ctx.destination);
        v.play({ time: 0.05, pitch: who === 'high' ? 69 : 64, duration: 1.2, velocity: vel, sing: { vowel: 'ah' } });
        const x = (await ctx.startRendering()).getChannelData(0).slice(0.35 * 48000, 0.35 * 48000 + 32768);
        const p = spectrum(x);
        let num = 0;
        let den = 0;
        for (let i = 1; i < p.length; i++) {
          num += i * (48000 / 32768) * p[i]!;
          den += p[i]!;
        }
        pts.push([loudness([x, x], 48000).integrated, num / den]);
      } finally {
        backToDefaults();
      }
    }
    const mx = pts.reduce((a, q) => a + q[0], 0) / pts.length;
    const my = pts.reduce((a, q) => a + q[1], 0) / pts.length;
    const slope = pts.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / Math.max(1e-9, pts.reduce((a, q) => a + (q[0] - mx) ** 2, 0));
    const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
    out.push({ name: `${who}: new minus old, LU (vowels by rows; pitches ${pitches.join(' ')})`, ok: true, detail: `bloom ${slope.toFixed(1)} Hz/dB over ${(pts[4]![0] - pts[0]![0]).toFixed(1)} dB; mean ${mean.toFixed(1)}, from ${Math.min(...diffs).toFixed(1)} to ${Math.max(...diffs).toFixed(1)}; soft ah ${soft.toFixed(1)} | ${rows.join(' | ')}` });
  }
  return out;
}

// The check (?auto=1): the pairs fixed and alternating, a pair rendered and levelled and different, alone and with the band; the page
// answered through. (?measure=1: what each layer adds.)
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('measure') === '1' && port) {
  void (async () => {
    let results: { name: string; ok: boolean; detail: string }[];
    try {
      results = params.get('only') === 'tone' ? await measureTone() : params.get('only') === 'wobble' ? await measureWobble() : params.get('only') === 'clicks' ? await measureClicks() : params.get('only') === 'onset' ? await measureOnset() : params.get('only') === 'mouth' ? (await burstsInMouth()).map((r) => ({ name: `burst ${r.name}`, ok: true, detail: `${r.db >= 0 ? '+' : ''}${r.db.toFixed(1)} dB into against beside` })) : params.get('only') === 'export' ? await exportVoices() : params.get('only') === 'levels' ? await measureLevels() : params.get('only') === 'air' ? await measureAir() : params.get('only') === 'bench' ? await measureBench() : params.get('only') === 'cost' ? await measureCost() : await measure();
    } catch (e) {
      results = [{ name: 'measured', ok: false, detail: String((e as Error).stack ?? e) }];
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
    try {
      const kept = localStorage.getItem(KEY);
      check('the pairs: every layer for both singers, the same every time, which comes first varied', ALL.length === PAIRED_LAYERS.reduce((n, l) => n + (PAIRED_BY[l]?.length ?? PAIRED.length), 0) && JSON.stringify(pairs()) === JSON.stringify(ALL) && ALL.filter((p) => p.order[0] === 'layered').length === ALL.length / 2, ALL.map((p) => `${p.key} ${p.order[0]![0]}`).join('; '));
      const off = new OfflineAudioContext(2, 1, 48000);
      for (const [h, where] of [['alone', 'verse'], ['band', 'verse'], ['voices', 'last']] as [Hear, Passage][]) {
        const p = ALL[0]!;
        const got = await Promise.all([clip(p.song, p.singer, setOf(p, 'plain'), h, where, off), clip(p.song, p.singer, setOf(p, 'layered'), h, where, off)]);
        const l = got.map((x) => loudness([x.getChannelData(0), x.getChannelData(1)], 48000).integrated);
        const u = got[0]!.getChannelData(0), v = got[1]!.getChannelData(0);
        let d = 0;
        for (let k = 0; k < Math.min(u.length, v.length); k += 7) d += Math.abs(u[k]! - v[k]!);
        check(`${HEARS.find(([x]) => x === h)![1]}, ${where}: both rendered, levelled, ten to seventy seconds, and different`, Math.abs(l[0]! - l[1]!) < 1 && got.every((x) => x.duration > 10 && x.duration < 70) && d > 1, `${l.map((x) => x.toFixed(1)).join('/')} LUFS, ${got.map((x) => x.duration.toFixed(1)).join('/')} s, difference ${d.toFixed(1)}`);
      }
      check('the layers as the app has them again after a render', LAYERS.every((l) => layerOn(l) === DEFAULTS.get(l)));
      {
        // Each layer's first pair different where it is first heard (the backing singers in the voices alone, the last chorus).
        const rows: string[] = [];
        let all = true;
        for (const layer of PAIRED_LAYERS) {
          const p = ALL.find((x) => x.layer === layer)!;
          const [h, where]: [Hear, Passage] = layer === 'backing' ? ['voices', 'last'] : ['alone', 'verse'];
          const [u, v] = [(await render(p.song, p.singer, setOf(p, 'plain'), h, where)).mix[0], (await render(p.song, p.singer, setOf(p, 'layered'), h, where)).mix[0]];
          let d = 0;
          let e = 0;
          for (let k = 0; k < Math.min(u.length, v.length); k++) {
            d += (u[k]! - v[k]!) ** 2;
            e += u[k]! ** 2;
          }
          const db = 10 * Math.log10(d / e);
          all &&= db > -40;
          rows.push(`${p.key} ${db.toFixed(1)} dB`);
        }
        check('each layer changes its pairs (the difference against the whole)', all, rows.join('; '));
      }
      {
        // The short room's share of the voice heard alone (voiceTone.open, round seven): the mix with it less the mix without, unlevelled.
        const rows: string[] = [];
        let some = true;
        for (const id of ['britpop', 'country']) {
          const sg = SONGS.find((x) => x.id === id)!;
          const [w, wo] = [(await render(id, sg.singer, ['next', 'clean'], 'alone')).mix, (await render(id, sg.singer, ['next', 'clean', 'open'], 'alone')).mix];
          let all = 0;
          let diff = 0;
          for (let c = 0; c < 2; c++) for (let k = 0; k < Math.min(w[c]!.length, wo[c]!.length); k++) {
            all += w[c]![k]! ** 2;
            diff += (w[c]![k]! - wo[c]![k]!) ** 2;
          }
          const db = 10 * Math.log10(diff / all);
          some &&= db > -40;
          rows.push(`${id} ${db.toFixed(1)} dB of the voice alone; loudness ${loudness(w, 48000).integrated.toFixed(1)} with, ${loudness(wo, 48000).integrated.toFixed(1)} without LUFS`);
        }
        check('the short room: its share of the voice heard alone (with it less without)', some, rows.join('; '));
      }
      {
        // The sung voice (LEADS 22): the same every time it renders (its pulses' unevenness seeded), and its worklet loaded.
        const p = ALL[0]!;
        const [a, b] = [await render(p.song, p.singer, ['next', 'clean'], 'alone', 'verse', true), await render(p.song, p.singer, ['next', 'clean'], 'alone', 'verse', true)];
        const x = a.stems!.lead[0], y = b.stems!.lead[0];
        let d = 0;
        let e = 0;
        for (let k = 0; k < Math.min(x.length, y.length); k++) {
          d = Math.max(d, Math.abs(x[k]! - y[k]!));
          e += x[k]! * x[k]!;
        }
        const ctx = new OfflineAudioContext(1, 1, 48000);
        await prepareSung(ctx);
        check('the sung voice: its worklet loads, it sings, the same every time', canSing(ctx) && e > 1 && d < 1e-6, `largest difference between two renders ${d.toExponential(1)}; energy ${e.toFixed(0)}`);
      }
      {
        // The singer's few nodes, reused note after note (18 Dec: the cost), sound as a node a note did: the same to rounding, the rasp's
        // curve a shade apart at its very top (-40 dB at worst in a song).
        const rows = await slotsAgainstOwn();
        const db = rows.map((r) => Number(r.split(' ').pop()));
        check('the sung voice on a few nodes a singer: as on one a note (largest difference, dB under the peak)', db.slice(0, -1).every((x) => x < -100) && db[db.length - 1]! < -50, rows.join('; '));
      }
      {
        // Consonants made in the mouth (voiceTone.mouth, LEADS 23): each burst comes out of the mouth about as loud as beside the voice
        // (the first try, through the note's own rise and fall, 27-91 dB under; measured -1.5 to +1.4): every one within 4 dB, on the whole within 1.
        const rows = await burstsInMouth();
        const mean = rows.reduce((a, r) => a + r.db, 0) / rows.length;
        check('consonants in the mouth: each burst about as loud as beside the voice (dB, into against beside)', rows.every((r) => Math.abs(r.db) <= 4) && Math.abs(mean) <= 1, `${rows.map((r) => `${r.name} ${r.db >= 0 ? '+' : ''}${r.db.toFixed(1)}`).join(', ')}; on the whole ${mean >= 0 ? '+' : ''}${mean.toFixed(1)}`);
      }
      {
        // (The voices alone in the last chorus carry more than the lead: the backing singers, and the choir where the style has one.)
        const p = ALL[0]!;
        const [lead, all] = await Promise.all([render(p.song, p.singer, [], 'alone', 'last', true), render(p.song, p.singer, [], 'voices', 'last', true)]);
        const e = (x: Float32Array) => x.reduce((a, v) => a + v * v, 0);
        // (What the voices add to the lead alone: their difference; the band's parts against the voices.)
        const x = all.stems!.lead[0], y = lead.stems!.lead[0];
        const added = 10 * Math.log10(x.reduce((a, v, i) => a + (v - (y[i] ?? 0)) ** 2, 0) / e(y));
        const band = 10 * Math.log10((e(all.stems!.drums[0]) + e(all.stems!.bass[0]) + e(all.stems!.rhythm[0]) + 1e-12) / e(x));
        check('voices only: the backing singers and choir with the lead, no instruments', added > -10 && band < -60, `the singers' difference ${added.toFixed(1)} dB against the lead alone; the band ${band.toFixed(0)} dB under them`);
      }
      answers = {};
      show();
      document.querySelector<HTMLButtonElement>('.pair .choose button')!.click();
      document.querySelector<HTMLButtonElement>('.pair .next')!.click();
      check('chosen: the next pair', /pair 2 of/.test($('#status').textContent!), $('#status').textContent);
      if (kept === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, kept);
      clearTimeout(saving);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
} else {
  show();
  free();
}
