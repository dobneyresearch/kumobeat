// Guitar lab: the plucked-string guitar through each amp, strummed in each playing style, and the lead with a
// singer's bends. ?auto=1 checks it is in tune, sweeps its strums, chokes its dead strokes, darkens its palm mutes,
// growls with grit, and sits at the loudness of the piano (chords) and the soft pluck (lead).

import type { Inflection, Stroke } from '../src/core/inflection.ts';
import { STRUMS } from '../src/compose/players.ts';
import { encodeWav } from '../src/export/wav.ts';
import { Guitar, LEAD_TONE, metalTone, preparePlucks, plucksLoaded, type GuitarLead, strumDelay, type Amp } from '../src/sound/instruments/guitar.ts';
import { loadSampleSet, Sampler } from '../src/sound/instruments/sampler.ts';
import { Bass, Pluck } from '../src/sound/instruments/synths.ts';
import { neutralColour, type Colour, type Instrument } from '../src/sound/instruments/types.ts';
import { loudness } from '../src/sound/master/loudness.ts';
import { leadAmp } from '../src/sound/session.ts';
import { chordOn } from '../src/theory/chords.ts';
import { guitarVoicing, powerChord } from '../src/theory/guitar.ts';
import { Scale } from '../src/theory/scales.ts';
import { HANDS, rhythmHand } from '../src/compose/hand.ts';
import { compose } from '../src/compose/compose.ts';
import { PPQ } from '../src/core/time.ts';
import { FAMILIES } from '../src/families/index.ts';
import { RHYTHMS, rhythmFor } from '../src/families/rhythm.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const FS = 48000;
const S16 = 60 / 120 / 4;
type Ev = { at: number; pitch: number; length: number; velocity: number; stroke?: Stroke; sing?: Inflection };

/** Two bars of a pattern on G – C (or E5 – G5 power chords). */
function strum(pattern: string, power: boolean): Ev[] {
  const key = new Scale(7, 'ionian');
  const chords = [chordOn(key, 0, 3), chordOn(key, 3, 3)];
  const out: Ev[] = [];
  chords.forEach((c, bar) => {
    const v = power ? powerChord(c) : guitarVoicing(c);
    for (let step = 0; step < 16; step++) {
      const ch = pattern[step]!;
      if (ch === '-' || ch === '.') continue;
      let next = step + 1;
      while (next < 16 && pattern[next] === '-') next++;
      const at = (bar * 16 + step) * S16;
      const length = (next - step) * S16 * 0.95;
      const strings = ch === 'U' ? v.slice(-4).reverse() : ch === 'p' ? v.slice(0, 2) : v;
      strings.forEach((pitch, order) => {
        const stroke: Stroke = { dir: ch === 'U' ? 'up' : 'down', order, ...(ch === 'x' ? { mute: 'dead' as const } : ch === 'p' ? { mute: 'palm' as const } : {}) };
        out.push({ at: at + strumDelay(stroke), pitch, length: ch === 'x' ? S16 : length, velocity: 0.75, stroke });
      });
    }
  });
  return out;
}

/** A lead phrase: a bend up into a note, a slide, a held note with wide vibrato, a fall. */
const LEAD: Ev[] = [
  { at: 0, pitch: 67, length: 0.25, velocity: 0.8 },
  { at: 0.3, pitch: 69, length: 0.6, velocity: 0.85, sing: { scoop: 200 } },
  { at: 0.95, pitch: 71, length: 0.25, velocity: 0.8, sing: { slideFrom: -2 } },
  { at: 1.25, pitch: 74, length: 1.2, velocity: 0.85, sing: { vibrato: 1, scoop: 100 } },
  { at: 2.6, pitch: 72, length: 0.6, velocity: 0.8, sing: { fall: 250 } },
];

/**
 * A tune as the composer marks it (no bends written): small slurs (hammer-ons and pull-offs), long notes (to bend up
 * into), a chord tone below each (for double stops). Each lead guitarist plays it with their own habits.
 */
const TUNE: Ev[] = [
  { at: 0, pitch: 67, length: 0.3, velocity: 0.8, sing: { below: 4 } },
  { at: 0.32, pitch: 69, length: 0.28, velocity: 0.8, sing: { slideFrom: -2, below: 3 } },
  { at: 0.62, pitch: 71, length: 0.8, velocity: 0.85, sing: { below: 4 } },
  { at: 1.5, pitch: 74, length: 0.3, velocity: 0.8, sing: { below: 3 } },
  { at: 1.82, pitch: 72, length: 0.3, velocity: 0.8, sing: { slideFrom: 2, below: 4 } },
  { at: 2.14, pitch: 71, length: 1.1, velocity: 0.85, sing: { below: 4 } },
];

async function render(make: (c: BaseAudioContext, k: Colour) => Instrument, evs: Ev[], colour: Colour = neutralColour(), seconds = 4.5, withPlucks = true): Promise<Float32Array[]> {
  const off = new OfflineAudioContext(2, Math.round(seconds * FS), FS);
  if (withPlucks) await preparePlucks(off, '/');
  const inst = make(off, colour);
  inst.output.connect(off.destination);
  for (const e of evs) inst.play({ time: 0.1 + e.at, pitch: e.pitch, velocity: e.velocity, duration: e.length, ...(e.stroke ? { stroke: e.stroke } : {}), ...(e.sing ? { sing: e.sing } : {}) });
  const b = await off.startRendering();
  return [b.getChannelData(0), b.getChannelData(1)];
}

/**
 * Four bars of a style's guitar part as the composer writes it for a rhythm guitarist (families/rhythm.ts): the first
 * seed whose piece has that guitarist, from its first verse, at 120 bpm (`own`: the style's own playing).
 */
function rhythmPart(style: string, playing: string | null, amp?: Amp): { evs: Ev[]; amp: Amp } {
  const f = FAMILIES[style]!;
  let seed = 1;
  const wanted = (r: ReturnType<typeof rhythmFor>) => r.playing === (playing ?? f.playing.chords) && (r.amp ?? 'clean') === (amp ?? f.palette.amp ?? 'clean');
  while (seed < 400 && !wanted(rhythmFor(f, seed))) seed++;
  const c = compose(f, seed);
  // (A section the guitar plays in from its first bar: not an intro the voice sings alone, 18 Dec.)
  const s = c.sketch.sections.find((x) => x.roles.includes('chords') && x.kind !== 'break' && x.kind !== 'build' && c.bar(x.startBar).some((e) => e.role === 'chords'))!;
  const evs: Ev[] = [];
  const tick = 60 / 120 / PPQ;
  for (let bar = s.startBar; bar < s.startBar + 4; bar++)
    for (const e of c.bar(bar)) if (e.role === 'chords') evs.push({ at: (e.tick - s.startBar * 4 * PPQ) * tick + (e.stroke ? strumDelay(e.stroke) : 0), pitch: e.pitch, length: e.length * tick, velocity: e.velocity, ...(e.stroke ? { stroke: e.stroke } : {}) });
  return { evs, amp: rhythmFor(f, seed).amp ?? 'clean' };
}

/** A style's guitar part over the whole of a verse and a chorus, with the rhythm hand or as it was strummed before it. */
function handPart(style: string, playing: string, on: boolean): { evs: Ev[]; amp: Amp; seconds: number } {
  rhythmHand.on = on;
  const f = FAMILIES[style]!;
  let seed = 1;
  while (seed < 400 && rhythmFor(f, seed).playing !== playing) seed++;
  const c = compose(f, seed);
  const tick = 60 / (c.sketch.meter ? c.sketch.bpm : 120) / PPQ;
  const evs: Ev[] = [];
  let at = 0;
  const seen = new Set<boolean>();
  for (const s of c.sketch.sections) {
    const chorus = s.kind === 'drop' || s.template === 'hook';
    if (s.kind === 'intro' || s.kind === 'break' || s.kind === 'build' || !s.roles.includes('chords') || seen.has(chorus)) continue;
    seen.add(chorus);
    for (let bar = s.startBar; bar < s.startBar + s.bars; bar++)
      for (const e of c.bar(bar)) if (e.role === 'chords') evs.push({ at: at + (e.tick - s.startBar * 4 * PPQ) * tick + (e.stroke ? strumDelay(e.stroke) : 0), pitch: e.pitch, length: e.length * tick, velocity: e.velocity, ...(e.stroke ? { stroke: e.stroke } : {}) });
    at += s.bars * 4 * PPQ * tick;
  }
  rhythmHand.on = true;
  return { evs, amp: rhythmFor(f, seed).amp ?? 'clean', seconds: at + 1 };
}

/** Each style's other rhythm guitarists. */
const RHYTHM_TAKES = Object.entries(RHYTHMS).flatMap(([style, list]) => list.map((r) => ({ style, playing: r.playing, amp: r.amp })));

const TAKES: { title: string; amp: Amp; evs: () => Ev[]; lead?: boolean; style?: GuitarLead }[] = [
  { title: 'Jangle strum (British beat)', amp: 'jangle', evs: () => strum(STRUMS.strum.loud[0]!, false) },
  { title: 'Clean strum, quiet', amp: 'clean', evs: () => strum(STRUMS.strum.quiet[0]!, false) },
  { title: 'Acoustic strum', amp: 'acoustic', evs: () => strum(STRUMS.strum.loud[1]!, false) },
  { title: 'Grunge verse (palm muted)', amp: 'crunch', evs: () => strum(STRUMS.power.quiet[0]!, true) },
  { title: 'Grunge chorus (open)', amp: 'drive', evs: () => strum(STRUMS.power.loud[1]!, true) },
  { title: 'Metal chugs', amp: 'drive', evs: () => strum(STRUMS.chug.loud[1]!, true) },
  { title: 'Lead guitar (crunch)', amp: 'crunch', evs: () => LEAD, lead: true },
  { title: 'Lead guitar (drive)', amp: 'drive', evs: () => LEAD, lead: true },
  // The guitar plan (22 Nov): more rhythm tones, and each lead guitarist on the same tune.
  { title: 'Nylon strum (Spanish guitar)', amp: 'nylon', evs: () => strum(STRUMS.strum.quiet[0]!, false) },
  { title: 'Ukulele strum', amp: 'ukulele', evs: () => strum(STRUMS.strum.loud[0]!, false) },
  { title: 'Twang strum (Telecaster)', amp: 'twang', evs: () => strum(STRUMS.strum.loud[0]!, false) },
  { title: 'Jazz box comping', amp: 'jazz', evs: () => strum(STRUMS.strum.quiet[0]!, false) },
  ...(['blues', 'metal', 'country', 'slide', 'jazz', 'nylon', 'acoustic'] as GuitarLead[]).map((style) => ({ title: `Lead: ${style}`, amp: LEAD_TONE[style], evs: () => TUNE, lead: true, style })),
  // The rhythm guitarists (step 2): four bars of each as the composer writes them.
  ...RHYTHM_TAKES.map(({ style, playing, amp }) => ({ title: `Rhythm: ${style}, ${playing} (${amp})`, amp, evs: () => rhythmPart(style, playing, amp).evs })),
];

const colourNow = (): Colour => ({ ...neutralColour(), bright: Number($<HTMLInputElement>('#bright').value), grit: Number($<HTMLInputElement>('#grit').value) });

async function play(i: number): Promise<void> {
  const t = TAKES[i]!;
  const ctx = new AudioContext();
  const g = new Guitar(ctx, t.amp, colourNow(), t.lead ? 1.3 : 0, 1, t.style);
  g.output.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.05;
  for (const e of t.evs()) g.play({ time: t0 + e.at, pitch: e.pitch, velocity: e.velocity, duration: e.length, ...(e.stroke ? { stroke: e.stroke } : {}), ...(e.sing ? { sing: e.sing } : {}) });
}

function pitchAt(x: Float32Array, from: number, seconds = 0.08): number {
  const a = Math.round(from * FS);
  const seg = x.subarray(a, a + Math.round(seconds * FS));
  const minLag = Math.floor(FS / 1500);
  const maxLag = Math.floor(FS / 38);
  const values: number[] = [];
  let top = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i + lag < seg.length; i++) s += seg[i]! * seg[i + lag]!;
    values[lag] = s / (seg.length - lag);
    top = Math.max(top, values[lag]!);
  }
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    const v = values[lag]!;
    if (v > values[lag - 1]! && v >= values[lag + 1]! && v >= 0.9 * top) {
      const l = values[lag - 1]!;
      const r = values[lag + 1]!;
      return FS / (lag + (l - r) / (2 * (l - 2 * v + r) || 1));
    }
  }
  return 0;
}
const cents = (hz: number, pitch: number) => 1200 * Math.log2(hz / (440 * 2 ** ((pitch - 69) / 12)));
const energy = (x: Float32Array, from: number, to: number) => {
  let e = 0;
  for (let i = Math.round(from * FS); i < Math.round(to * FS) && i < x.length; i++) e += x[i]! ** 2;
  return e;
};
/** Energy share above a frequency (one-pole high-pass). */
const above = (x: Float32Array, hz: number, from = 0, to = x.length / FS) => {
  const a = 1 / (1 + (2 * Math.PI * hz) / FS);
  let y = 0;
  let p = 0;
  let e = 0;
  let all = 0;
  for (let i = Math.round(from * FS); i < Math.round(to * FS); i++) {
    y = a * (y + x[i]! - p);
    p = x[i]!;
    e += y * y;
    all += x[i]! ** 2;
  }
  return e / Math.max(1e-12, all);
};

/**
 * Metal's guitars (19 Dec, metalTone): the chugs on the drive amp and on the metal amp at Metal's grit, how much of each is in the
 * low mids (the "grunge") and the bite, at what loudness; the lead's held note with the scream and without (its level a second in
 * against its first tenth); a quick run's hammered notes against picked ones.
 */
async function metal(add: (name: string, ok: boolean, detail: string) => void, save: (name: string, ch: Float32Array[]) => unknown): Promise<void> {
  const grit = { ...neutralColour(), grit: 0.7 };
  const crest = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) / Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
  const band = (x: Float32Array, lo: number, hi: number) => above(x, lo) - above(x, hi);
  const chugs = strum(STRUMS.chug.loud[1]!, true);
  const [drive, tight] = [await render((c, k) => new Guitar(c, 'drive', k), chugs, grit), await render((c, k) => new Guitar(c, 'metal', k), chugs, grit)];
  save('metal-chugs-drive', drive);
  save('metal-chugs-metal', tight);
  const say = (x: Float32Array[]) => `low mids (200-800 Hz) ${(100 * band(x[0]!, 200, 800)).toFixed(0)}%, bite (2-5 kHz) ${(100 * band(x[0]!, 2000, 5000)).toFixed(0)}%, under 150 Hz ${(100 * (1 - above(x[0]!, 150))).toFixed(0)}%, crest ${crest(x[0]!).toFixed(1)}, ${loudness(x, FS).integrated.toFixed(1)} LUFS`;
  add('Metal chugs: the drive amp and the metal amp (low mids, bite, lows, crest, loudness)', band(tight[0]!, 200, 800) < band(drive[0]!, 200, 800) && Math.abs(loudness(tight, FS).integrated - loudness(drive, FS).integrated) <= 3, `drive: ${say(drive)}; metal: ${say(tight)}`);
  const held: Ev[] = [{ at: 0, pitch: 69, length: 2.2, velocity: 0.85, sing: {} }];
  const lead = async (on: boolean) => {
    metalTone.scream = on;
    try {
      return await render((c, k) => new Guitar(c, 'drive', k, 1.3, 1, 'metal'), held, grit, 2.8);
    } finally {
      metalTone.scream = true;
    }
  };
  const [plain, scream] = [await lead(false), await lead(true)];
  save('metal-lead-plain', plain);
  save('metal-lead-scream', scream);
  const kept = (x: Float32Array) => 10 * Math.log10(energy(x, 1.2, 1.4) / energy(x, 0.15, 0.35));
  add('Metal lead: a held note sustains with the scream (its level a second in against its start, dB)', kept(scream[0]!) > kept(plain[0]!) + 3, `without ${kept(plain[0]!).toFixed(1)} dB, with ${kept(scream[0]!).toFixed(1)} dB; mids 800-1600 Hz ${(100 * band(plain[0]!, 800, 1600)).toFixed(0)}% → ${(100 * band(scream[0]!, 800, 1600)).toFixed(0)}%`);
  const taut = async (on: boolean) => {
    metalTone.taut = on;
    try {
      return (await render((c, k) => new Guitar(c, 'drive', k, 1.3, 1, 'metal'), held, grit, 2.8))[0]!;
    } finally {
      metalTone.taut = true;
    }
  };
  const [open, near] = [await taut(false), await taut(true)];
  save('metal-lead-open', [open]);
  save('metal-lead-taut', [near]);
  // (Before the amp's drive evens it: the pick's first tenth of a second, its share over 2 kHz and under 400 Hz.)
  add('Metal lead: picked by the bridge and heard by the bridge pickup, thinner and tighter (the start: over 2 kHz, under 400 Hz)', above(near, 2000, 0.1, 0.25) > above(open, 2000, 0.1, 0.25), `over 2 kHz ${(100 * above(open, 2000, 0.1, 0.25)).toFixed(0)}% → ${(100 * above(near, 2000, 0.1, 0.25)).toFixed(0)}%, under 400 Hz ${(100 * (1 - above(open, 400, 0.1, 0.25))).toFixed(0)}% → ${(100 * (1 - above(near, 400, 0.1, 0.25))).toFixed(0)}%, ${(loudness([near], FS).integrated - loudness([open], FS).integrated).toFixed(1)} LU`);
  const run: Ev[] = [64, 66, 67, 69, 67, 66, 64, 62].map((p, i) => ({ at: 0.12 * i, pitch: p, length: 0.12, velocity: 0.8, sing: {} }));
  const legato = async (on: boolean) => {
    metalTone.legato = on;
    try {
      return (await render((c, k) => new Guitar(c, 'drive', k, 1.3, 1, 'metal'), run, grit, 1.5))[0]!;
    } finally {
      metalTone.legato = true;
    }
  };
  const [picked, hammered] = [await legato(false), await legato(true)];
  // (The notes after the first: their level against the first's, each 0.12 s.)
  const after = (x: Float32Array) => 10 * Math.log10(energy(x, 0.1 + 0.12, 0.1 + 0.96) / 7 / energy(x, 0.1, 0.1 + 0.12));
  add('Metal lead: a quick run hammered on and pulled off, about as loud as picked (dB, the later notes against the first)', Math.abs(after(hammered) - after(picked)) < 4, `picked ${after(picked).toFixed(1)}, hammered ${after(hammered).toFixed(1)}`);
}

async function check(port: string): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });
  const save = (name: string, ch: Float32Array[]) =>
    fetch(`http://127.0.0.1:${port}/file/guitar-${name}.wav`, { method: 'POST', body: encodeWav(ch, FS, 24) as BlobPart, mode: 'no-cors' });
  try {
    // In tune, string by string, from the low E to the top of the neck.
    const worst: string[] = [];
    let max = 0;
    for (const p of [40, 45, 50, 55, 59, 64, 69, 76, 84]) {
      const x = (await render((c, k) => new Guitar(c, 'acoustic', k), [{ at: 0, pitch: p, length: 1, velocity: 0.7 }], neutralColour(), 1.2))[0]!;
      const off = cents(pitchAt(x, 0.35, 0.1), p);
      max = Math.max(max, Math.abs(off));
      if (Math.abs(off) > 8) worst.push(`${p}: ${off.toFixed(0)}`);
    }
    add('In tune from the low E to the 20th fret', max <= 8, worst.length ? worst.join(', ') : `within ${max.toFixed(1)} cents`);

    // The real plucks (the nail's click, tools/make-plucks.py): loaded, and a nylon note's first 15 ms brighter with
    // them (energy above 6 kHz), its ring after 0.2 s the same.
    const probe = new OfflineAudioContext(1, 4800, FS);
    await preparePlucks(probe, '/');
    const one: Ev[] = [{ at: 0, pitch: 64, length: 1, velocity: 0.8 }];
    const [withP, without] = [await render((c, k) => new Guitar(c, 'nylon', k), one, neutralColour(), 1.2), await render((c, k) => new Guitar(c, 'nylon', k), one, neutralColour(), 1.2, false)];
    const click = above(withP[0]!, 6000, 0.1, 0.115) * energy(withP[0]!, 0.1, 0.115) / (above(without[0]!, 6000, 0.1, 0.115) * energy(without[0]!, 0.1, 0.115));
    const ringSame = energy(withP[0]!, 0.35, 0.8) / energy(without[0]!, 0.35, 0.8);
    add('The real plucks load, and give a nylon note its nail click (more top in its first 15 ms, the same ring)', plucksLoaded(probe) >= 10 && click > 1.3 && Math.abs(ringSame - 1) < 0.05, `${plucksLoaded(probe)} plucks; top of the attack ×${click.toFixed(2)}, ring ×${ringSame.toFixed(3)}`);

    // Every take renders, without clipping; saved to listen to.
    for (const [i, t] of TAKES.entries()) {
      const ch = await render((c, k) => new Guitar(c, t.amp, k, t.lead ? 1.3 : 0, 1, t.style), t.evs());
      await save(`${i}-${t.amp}${t.lead ? '-lead' : ''}`, ch);
      const peak = Math.max(...ch[0]!.map(Math.abs));
      add(`${t.title}: sounds without clipping`, peak > 0.02 && peak < 1 && ch[0]!.every(Number.isFinite), `peak ${peak.toFixed(2)}`);
    }

    // Loudness: each amp's rhythm within 1.5 LU of the piano playing the same chords; the lead of the soft pluck.
    const piano = await loadSampleSet('/sounds/piano');
    const plain = strum('D---D---D---D---', false).map((e) => ({ ...e, stroke: undefined, at: Math.floor(e.at / S16) * S16 }));
    const pianoLu = loudness(await render((c) => new Sampler(c, piano), plain), FS).integrated;
    for (const amp of ['acoustic', 'clean', 'jangle', 'crunch', 'drive', 'banjo', 'nylon', 'ukulele', 'twang', 'jazz'] as Amp[]) {
      const lu = loudness(await render((c, k) => new Guitar(c, amp, k), strum('D---D---D---D---', false)), FS).integrated - pianoLu;
      // (The banjo's level is set by what it plays, its rolls and reels, 23 Nov: a chord left to ring is a little under.)
      add(`Rhythm guitar (${amp}): as loud as the piano`, Math.abs(lu) <= (amp === 'banjo' ? 2.5 : 1.5), `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
    }
    // Each rhythm guitarist about as loud as the style's own guitar part (a picked part has fewer strings sounding
    // at once than a strum, so is played harder): within 3 LU.
    for (const { style, playing, amp } of RHYTHM_TAKES) {
      const a = rhythmPart(style, playing, amp);
      const b = rhythmPart(style, null);
      const lu = loudness(await render((c, k) => new Guitar(c, a.amp, k), a.evs, neutralColour(), 8.5), FS).integrated - loudness(await render((c, k) => new Guitar(c, b.amp, k), b.evs, neutralColour(), 8.5), FS).integrated;
      // (An acoustic reel under a banjo's: the banjo's bright 16ths are the louder by nature; half a dB more allowed.)
      const allow = amp === 'acoustic' && b.amp === 'banjo' ? 3.5 : 3;
      add(`Rhythm, ${style}: ${playing} (${amp}) about as loud as its own ${FAMILIES[style]!.playing.chords}`, Math.abs(lu) <= allow, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
    }
    // The rhythm hand about as loud as the strum it took over from, through the same guitar.
    for (const key of Object.keys(HANDS)) {
      const [style, playing] = key.split('/') as [string, string];
      if (playing === 'three') continue;
      const lus: number[] = [];
      const peaks: number[] = [];
      for (const on of [false, true]) {
        const p = handPart(style, playing, on);
        const ch = await render((c, k) => new Guitar(c, p.amp, k), p.evs.sort((x, y) => x.at - y.at), neutralColour(), p.seconds);
        lus.push(loudness(ch, FS).integrated);
        peaks.push(ch[0]!.reduce((m, x) => Math.max(m, Math.abs(x)), 0));
      }
      const lu = lus[1]! - lus[0]!;
      add(`Rhythm hand, ${key}: about as loud as before, and no spikier`, Math.abs(lu) <= 1.5 && peaks[1]! < Math.max(1.1, 1.15 * peaks[0]!), `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU, peak ${peaks[1]!.toFixed(2)}, was ${peaks[0]!.toFixed(2)}`);
    }
    const pluckLu = loudness(await render((c) => new Pluck(c), LEAD), FS).integrated;
    // Each lead guitarist, on the composer's tune, through their own tone.
    const tunePluck = loudness(await render((c) => new Pluck(c), TUNE), FS).integrated;
    for (const style of ['blues', 'metal', 'country', 'slide', 'jazz', 'nylon', 'acoustic'] as GuitarLead[]) {
      const lu = loudness(await render((c, k) => new Guitar(c, LEAD_TONE[style], k, 1.3, 1, style), TUNE), FS).integrated - tunePluck;
      add(`Lead guitar, ${style}: as loud as the soft pluck`, Math.abs(lu) <= 1.5, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
    }
    // Their habits: country plays double stops (two notes at once on a held note); slide glides into notes; a
    // hammer-on is not picked again (no new burst at its start).
    const pitchesAt = (x: Float32Array, at: number) => {
      const n = 8192;
      const a = Math.round(at * FS);
      const mags: number[] = [];
      for (const p of [64, 67, 68, 71]) {
        const f = 440 * 2 ** ((p - 69) / 12);
        let re = 0;
        let im = 0;
        for (let i = 0; i < n; i++) {
          const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
          re += (x[a + i] ?? 0) * w * Math.cos((2 * Math.PI * f * i) / FS);
          im += (x[a + i] ?? 0) * w * Math.sin((2 * Math.PI * f * i) / FS);
        }
        mags.push(Math.hypot(re, im));
      }
      return mags;
    };
    // Country: eight held Bs, each with the G below marked; some (about four in ten) played as double stops.
    const eight: Ev[] = Array.from({ length: 8 }, (_, i) => ({ at: i * 0.6, pitch: 71, length: 0.5, velocity: 0.8, sing: { below: 4 } }));
    const country = (await render((c, k) => new Guitar(c, 'twang', k, 1.3, 1, 'country'), eight, neutralColour(), 5.4))[0]!;
    let doubled = 0;
    const ratios: string[] = [];
    for (let i = 0; i < 8; i++) {
      const m = pitchesAt(country, 0.1 + i * 0.6 + 0.05);
      ratios.push((m[1]! / m[3]!).toFixed(2));
      if (m[1]! > 0.1 * m[3]!) doubled++;
    }
    add('Lead, country: double stops (a held note with the chord tone below), some of the time', doubled >= 2 && doubled <= 6, `${doubled} of 8 held notes doubled (G against B: ${ratios.join(' ')})`);
    // Slide: from an E into a B, the pitch on its way up just after the B starts, there 0.3 s later.
    const slide = (await render((c, k) => new Guitar(c, 'twang', k, 1.3, 1, 'slide'), [{ at: 0, pitch: 64, length: 0.4, velocity: 0.8, sing: {} }, { at: 0.4, pitch: 71, length: 0.8, velocity: 0.8, sing: {} }], neutralColour(), 1.6))[0]!;
    const [sEarly, sLate] = [cents(pitchAt(slide, 0.1 + 0.4 + 0.02, 0.06), 71), cents(pitchAt(slide, 0.1 + 0.4 + 0.3, 0.06), 71)];
    add('Lead, slide: glides up into the next note (not there at once)', Number.isFinite(sEarly) && sEarly < -100 && Math.abs(sLate) < 25, `${sEarly.toFixed(0)} cents over its first 80 ms, ${sLate.toFixed(0)} later`);
    // Picking (24 Nov, "mechanical at the level of basic plucks"): the same note eight times over is never the same
    // pluck; the pick stops the note before; a hard pluck starts sharp and settles; a hammer-on isn't picked.
    for (const [tone, style] of [['crunch', 'blues'], ['acoustic', 'acoustic']] as const) {
      const make = (c: BaseAudioContext, k: Colour) => new Guitar(c, tone, k, 1.3, 1, style, false, { kind: 'picked' });
      const makePlayed = (c: BaseAudioContext, k: Colour) => new Guitar(c, tone, k, 1.3, 1, style);
      const same = (await render(make, Array.from({ length: 8 }, (_, i) => ({ at: i * 0.3, pitch: 64, length: 0.3, velocity: 0.8, sing: {} }))))[0]!;
      const top = (from: number, to: number) => {
        // The share of a stretch's energy above about 2 kHz (a first difference, twice).
        let hi = 0;
        let all = 1e-12;
        for (let i = Math.round(from * FS); i < Math.round(to * FS); i++) {
          const d = same[i]! - 2 * same[i - 1]! + same[i - 2]!;
          hi += d * d;
          all += same[i]! ** 2;
        }
        return 10 * Math.log10(hi / all);
      };
      const tops = Array.from({ length: 8 }, (_, i) => top(0.1 + 0.3 * i, 0.13 + 0.3 * i));
      const levels = Array.from({ length: 8 }, (_, i) => 10 * Math.log10(energy(same, 0.1 + 0.3 * i, 0.2 + 0.3 * i)));
      const spread = (a: number[]) => Math.sqrt(a.reduce((x, y) => x + (y - a.reduce((p, q) => p + q, 0) / a.length) ** 2, 0) / a.length);
      add(`Lead, ${style}: the same note picked eight times is never quite the same pluck`, spread(tops) > 0.8 && spread(levels) > 0.4 && spread(levels) < 3, `attack brightness varies ${spread(tops).toFixed(1)} dB, level ${spread(levels).toFixed(1)} dB`);
      const dip = 10 * Math.log10(energy(same, 0.393, 0.398) / energy(same, 0.36, 0.365));
      add(`Lead, ${style}: the pick stops the note before`, dip < -3, `${dip.toFixed(1)} dB just before the next pick`);
      // What the app plays (chosen blind, 24 Nov, for being "more connected"): a line isn't cut up by the pick.
      const line = (await render(makePlayed, [64, 66, 67, 69, 67, 66].map((pitch, i) => ({ at: 0.3 * i, pitch, length: 0.3, velocity: 0.8, sing: { consonant: 'b' as const, vowel: 'ah' as const } }))))[0]!;
      const dips = [1, 2, 3, 4].map((i) => 10 * Math.log10(energy(line, 0.1 + 0.3 * i - 0.008, 0.1 + 0.3 * i - 0.001) / energy(line, 0.1 + 0.3 * i - 0.05, 0.1 + 0.3 * i - 0.043)));
      add(`Lead, ${style}, as played: the line is connected`, Math.min(...dips) > -4, `${dips.map((d) => d.toFixed(1)).join(', ')} dB just before each note`);
      // (Two held notes of the same pitch, hard and soft: the hard one starts sharper than it settles.)
      const hard = (await render(make, [{ at: 0, pitch: 52, length: 1.2, velocity: 1, sing: { vibrato: 0.01 } }]))[0]!;
      const start = cents(pitchAt(hard, 0.105, 0.06), 52);
      const settled = cents(pitchAt(hard, 0.45, 0.12), 52);
      add(`Lead, ${style}: a hard pluck starts sharp and settles`, start - settled > 2 && start - settled < 25, `${start.toFixed(1)} cents at first, ${settled.toFixed(1)} settled`);
      const two = async (sing: Ev['sing']) => {
        const x = (await render(make, [{ at: 0, pitch: 64, length: 0.4, velocity: 0.8, sing: {} }, { at: 0.4, pitch: 66, length: 0.4, velocity: 0.8, sing }]))[0]!;
        let hi = 0;
        for (let i = Math.round(0.5 * FS); i < Math.round(0.52 * FS); i++) hi += (x[i]! - 2 * x[i - 1]! + x[i - 2]!) ** 2;
        return hi;
      };
      const quiet = 10 * Math.log10((await two({ slideFrom: -2 })) / (await two({})));
      // (An electric's bar from the measured guitars, 16 Dec: NSynth's 47 electrics' pick lifts their upper harmonics 4-9 dB over the
      // first 40 ms, about 3 dB of top over this window; the 4 dB had been set by the old string, whose fast-dying top, taken back to the
      // pick, started up to 20 dB bright.)
      add(`Lead, ${style}: a hammer-on isn't picked`, quiet < (style === 'acoustic' ? -4 : -2), `${quiet.toFixed(1)} dB of top at its start against a picked note`);
    }
    for (const amp of ['clean', 'jangle', 'crunch', 'drive'] as Amp[]) {
      const lu = loudness(await render((c, k) => new Guitar(c, leadAmp(amp), k, 1.3), LEAD), FS).integrated - pluckLu;
      add(`Lead guitar (with a ${amp} rhythm): as loud as the soft pluck`, Math.abs(lu) <= 1.5, `${lu >= 0 ? '+' : ''}${lu.toFixed(1)} LU`);
    }

    // The bass guitar: as loud as the synth bass playing the same line.
    const line: Ev[] = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75].map((t, i) => ({ at: t, pitch: [36, 36, 43, 48, 41, 41, 36, 43][i % 8]!, length: 0.22, velocity: 0.85 }));
    const synthBass = loudness(await render((c) => new Bass(c), line), FS).integrated;
    const bassGuitar = await render((c, k) => new Guitar(c, 'bass', k), line);
    await save('bass', bassGuitar);
    const bl = loudness(bassGuitar, FS).integrated - synthBass;
    add('Bass guitar: as loud as the synth bass', Math.abs(bl) <= 1.5, `${bl >= 0 ? '+' : ''}${bl.toFixed(1)} LU`);
    const picked = await render((c, k) => new Guitar(c, 'bass', k, 0, 0.35), line);
    await save('bass-picked', picked);
    const pl = loudness(picked, FS).integrated - synthBass;
    add('Bass guitar, picked (disco): as loud as the synth bass', Math.abs(pl) <= 1.5, `${pl >= 0 ? '+' : ''}${pl.toFixed(1)} LU`);
    const upright = await render((c, k) => new Guitar(c, 'upright', k), line);
    await save('upright', upright);
    const ul = loudness(upright, FS).integrated - synthBass;
    add('Upright bass: as loud as the synth bass', Math.abs(ul) <= 1.5, `${ul >= 0 ? '+' : ''}${ul.toFixed(1)} LU`);
    // The basses keep their low end: the energy below 80 Hz of a low A as a share of all of it.
    const lowA = (await render((c, k) => new Guitar(c, 'bass', k), [{ at: 0, pitch: 33, length: 1, velocity: 0.8 }], neutralColour(), 1.3))[0]!;
    const below = 1 - above(lowA, 80);
    const synthA = (await render((c) => new Bass(c), [{ at: 0, pitch: 33, length: 1, velocity: 0.8 }], neutralColour(), 1.3))[0]!;
    const synthBelow = 1 - above(synthA, 80);
    add('Bass guitar: as much low end as the synth bass (a low A, 55 Hz)', below > 0.7 * synthBelow, `${(100 * below).toFixed(0)}% of the energy below 80 Hz; the synth bass ${(100 * synthBelow).toFixed(0)}%`);
    const lowE = (await render((c, k) => new Guitar(c, 'bass', k), [{ at: 0, pitch: 28, length: 1, velocity: 0.8 }], neutralColour(), 1.3))[0]!;
    const lowOff = cents(pitchAt(lowE, 0.4, 0.2), 28);
    add('Bass guitar: in tune down to the low E', Math.abs(lowOff) <= 10, `${lowOff.toFixed(1)} cents (E1)`);

    // A down stroke sweeps low to high: on a C chord (C3 at the bottom, E4 on top, which isn't one of C3's
    // harmonics), the top string's own frequency arrives after the bottom one's.
    // The bottom, middle and top strings of a C shape (C3, G3, E4): none a harmonic of another.
    const sweepEvs: Ev[] = ([[48, 0], [55, 2], [64, 4]] as const).map(([pitch, order]) => ({ at: strumDelay({ dir: 'down', order }), pitch, length: 0.8, velocity: 0.75, stroke: { dir: 'down', order } }));
    // (On the clean electric: the learned acoustic's compressor, settling after the pluck, blurred the low string's
    // arrival; the stroke's timing is the same on every guitar.)
    const sweep = (await render((c, k) => new Guitar(c, 'clean', k), sweepEvs, neutralColour(), 1))[0]!;
    const arrives = (hz: number) => {
      const env: number[] = [];
      const win = 1536;
      for (let i = Math.round(0.09 * FS); i < Math.round(0.3 * FS); i += 48) {
        let re = 0;
        let im = 0;
        for (let k = 0; k < win; k++) {
          const w = (2 * Math.PI * hz * k) / FS;
          re += sweep[i + k]! * Math.cos(w);
          im += sweep[i + k]! * Math.sin(w);
        }
        env.push(Math.hypot(re, im));
      }
      const peak = Math.max(...env);
      return (env.findIndex((v) => v > 0.5 * peak) * 48) / FS;
    };
    const [lowOn, highOn] = [arrives(130.8), arrives(329.6)];
    add('A down stroke sweeps from the low strings to the high', highOn > lowOn + 0.02, `low C at ${(lowOn * 1000).toFixed(0)} ms, top E at ${(highOn * 1000).toFixed(0)} ms`);

    // A dead stroke chokes; a palm mute is darker than the open strings.
    const dead = (await render((c, k) => new Guitar(c, 'clean', k), strum('x---------------', false).slice(0, 6), neutralColour(), 1))[0]!;
    add('A dead stroke is a short "chk"', energy(dead, 0.25, 0.6) < 0.02 * energy(dead, 0.08, 0.2), `energy after 150 ms ×${(energy(dead, 0.25, 0.6) / energy(dead, 0.08, 0.2)).toFixed(3)}`);
    const palm = (await render((c, k) => new Guitar(c, 'clean', k), strum('p---------------', true).slice(0, 2), neutralColour(), 1))[0]!;
    const open = (await render((c, k) => new Guitar(c, 'clean', k), strum('D---------------', true).slice(0, 2), neutralColour(), 1))[0]!;
    add('A palm mute is darker and shorter than the open strings', above(palm, 1000, 0.1, 0.3) < 0.6 * above(open, 1000, 0.1, 0.3) && energy(palm, 0.5, 0.9) < 0.3 * energy(open, 0.5, 0.9), `top ×${(above(palm, 1000, 0.1, 0.3) / above(open, 1000, 0.1, 0.3)).toFixed(2)}, tail ×${(energy(palm, 0.5, 0.9) / energy(open, 0.5, 0.9)).toFixed(2)}`);

    // Grit (the earth) drives the amp harder: more harmonics.
    // Measured as the crest factor (peak over RMS): a driven amp squashes the peaks. And not much louder.
    const crest = (x: Float32Array) => Math.max(...x.map(Math.abs)) / Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
    const gritted = async (grit: number) => (await render((c, k) => new Guitar(c, 'clean', k), strum('D-------D-------', true), { ...neutralColour(), grit }, 2.5));
    const [q0, q1] = [await gritted(0), await gritted(1)];
    const lift = loudness(q1, FS).integrated - loudness(q0, FS).integrated;
    add('Grit drives the amp harder, at about the same loudness', crest(q1[0]!) < 0.8 * crest(q0[0]!) && Math.abs(lift) <= 3, `crest ${crest(q0[0]!).toFixed(1)} → ${crest(q1[0]!).toFixed(1)}, ${lift >= 0 ? '+' : ''}${lift.toFixed(1)} LU`);

    // The lead bends: the scooped note starts low and arrives.
    const lead = (await render((c, k) => new Guitar(c, 'crunch', k, 1.3), [{ at: 0, pitch: 69, length: 0.8, velocity: 0.8, sing: { scoop: 200 } }], neutralColour(), 1.4))[0]!;
    const [start, settled] = [cents(pitchAt(lead, 0.11, 0.03), 69), cents(pitchAt(lead, 0.5, 0.08), 69)];
    add('The lead bends up into a note', start < -60 && Math.abs(settled) < 15, `${start.toFixed(0)} cents at the start, ${settled.toFixed(0)} later`);
    await metal(add, save);
  } catch (e) {
    add('guitar check completed', false, String(e));
  }
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) void check(port);
else
  TAKES.forEach((t, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `▶ ${t.title}`;
    b.addEventListener('click', () => void play(i));
    $('#takes').append(b);
  });
