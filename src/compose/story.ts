// The song as a story (20 Nov, the author: "I sometimes get too much of a style or it becomes one dimensional (the
// feeling after 180 seconds – particularly in the rhythm section)… If we were hit-makers or producers what other
// angles would be being built in? I have a feel that there is more of a 'story' in the music so it switches modes").
//
// A producer dresses each section for its part in the song, so the rhythm section changes character, not just how
// much it plays:
//
// - the first verse is close: the drums pared back (no crash, the hats closed and softer, the kick on the beats), the
//   bass simpler, no pad; later verses are fuller;
// - a chorus is open: the hats opening on the off-beats, a crash to start it, the chords and bass leaning in;
// - the middle eight turns: half-time drums, the bass holding long notes, the chords held — another world;
// - the last chorus is the biggest: the group joins the tune an octave below.
//
// And moments that happen once or come back as a signature (ear candy): a swell into a chorus, a stab on its first
// beat, an impact. Each piece has its own signature, chosen by its seed.
//
// A measure of sameness (`sameness`) checks the result: how long the texture stays unchanged.

import { makeRng } from '../core/rng.ts';
import { PPQ } from '../core/time.ts';
import type { Family } from '../families/types.ts';
import { shareAt } from '../families/verse.ts';
import { AS_WRITTEN, fullHook } from './players.ts';
import { halfTime } from './scenery.ts';
import type { NoteEvent, PlannedSection, Sketch } from './types.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;

export type Dress = 'close' | 'fuller' | 'open' | 'full' | 'turn' | 'plain';

/** A signature moment for the piece: what marks the way into each chorus. */
export type Candy = 'swell' | 'stab' | 'riser' | 'impact' | 'drop';

export interface Story {
  /** Each section's dress, by section id. */
  dress: Record<string, Dress>;
  /** The piece's signature moment into a chorus (none for a few pieces: not every song needs one). */
  signature: Candy | null;
  /** Moments that happen once, by bar. */
  once: Record<number, Candy>;
  /**
   * Complex into simple (20 Nov, the author on Bach: "that mix of complex into simple and back again"): a middle
   * chorus where the backing singers imitate the tune in canon (the weave), and an ending where the whole band plays
   * the tune's line together in octaves for the last two bars (the unison). Section ids, or none.
   */
  weave: string | null;
  unison: string | null;
  /** The voice's persona (Family.persona). */
  persona: NonNullable<Family['persona']>;
  /**
   * A spoken verse (18 Dec, the author: "just the rhythm and sounds of the voice - like reading a poem or some of the unsung music
   * styles… almost pure voice and rhythm"): in some pieces the first verse is said over the beat, the drums and the bass alone under
   * it. Its section id, or none.
   */
  speaks?: string | null;
}

/** The share of pieces with a spoken verse, at the usual adventure (shareAt). */
export const SPOKEN_VERSE = 0.12;

const middleLike = (s: PlannedSection) => s.harmony === 'bridge' || /middle|bridge/.test(s.template);

/** Each section's dress by its part in the song, and the piece's moments. */
export function planStory(sketch: Sketch, family: Family): Story {
  const rng = makeRng(sketch.seed, `story/${family.id}`);
  const dress: Record<string, Dress> = {};
  const choruses = sketch.sections.filter((s) => fullHook(s) && s.kind !== 'break');
  const last = choruses[choruses.length - 1];
  let verses = 0;
  for (const s of sketch.sections) {
    if (s.kind === 'intro' || s.kind === 'build' || s.template === 'outro' || /drumbreak/.test(s.template)) dress[s.id] = 'plain';
    else if (middleLike(s)) dress[s.id] = 'turn';
    else if (fullHook(s) && s.kind !== 'break') dress[s.id] = choruses.length > 1 && s === last ? 'full' : 'open';
    // A verse: any other section with the band in it (a rap verse has no tune, but its band still dresses down).
    else if (s.roles.includes('drums') || s.roles.includes('hook')) dress[s.id] = verses++ === 0 ? 'close' : 'fuller';
    else dress[s.id] = 'plain';
  }
  // Every song goes somewhere else once: with no middle eight, the last verse-like section after the first chorus
  // (a strip-down, a break, a second verse) takes the turn.
  if (!Object.values(dress).includes('turn') && choruses.length > 1) {
    const first = sketch.sections.indexOf(choruses[0]!);
    const candidates = sketch.sections.filter((s, i) => i > first && (dress[s.id] === 'fuller' || (dress[s.id] === 'plain' && s.kind === 'break' && s.roles.includes('drums'))));
    const pick = candidates[candidates.length - 1];
    if (pick) dress[pick.id] = 'turn';
  }
  // The signature: most pieces have one; it marks every way into a chorus.
  const kinds: Candy[] = ['swell', 'stab', 'riser', 'impact'];
  // (Drawn the same everywhere, so nothing else a seed plays moves; none where there are only people, hands and feet: a producer's
  // sweep or orchestra stab isn't theirs, Voices and hands, 19 Dec.)
  const drawn = rng.chance(0.8) ? rng.pick(kinds) : null;
  const signature = family.groove === 'stomp' ? null : drawn;
  // Once in the piece: the beat drops out for the last bar before a later chorus (the band holds its breath).
  const once: Record<number, Candy> = {};
  const later = choruses.slice(1);
  if (later.length && rng.chance(0.5)) {
    const c = rng.pick(later);
    if (c.startBar > 0) once[c.startBar - 1] = 'drop';
  }
  // The weave in a middle chorus, the unison at the end of the last, by the style's adventure.
  const adventure = family.adventure ?? ({ Mellow: 0.45, 'Soul & funk': 0.4, 'Pop & global': 0.35, 'Guitar bands': 0.3 } as Record<string, number>)[family.group] ?? 0.15;
  const middle = choruses.slice(1, -1).filter((c) => c.roles.includes('hook'));
  const weave = middle.length && rng.chance(Math.min(0.8, 0.3 + adventure)) ? rng.pick(middle).id : null;
  const unison = choruses.length > 1 && last && last.roles.includes('hook') && last.roles.includes('drums') && last.roles.includes('bass') && last.bars >= 4 && rng.chance(0.2 + 0.5 * adventure) ? last.id : null;
  // A spoken verse, in some pieces (its own stream, so nothing else a seed plays moves): the first verse with the tune in it, not where
  // the verse is half-spoken already (the persona), nor in three-four, nor in the classical styles or those whose tune is as written.
  const firstVerse = sketch.sections.find((s) => dress[s.id] === 'close' && s.roles.includes('hook') && s.bars >= 4);
  const speaks =
    firstVerse && !family.persona?.spoken && !sketch.meter && !sketch.chapter && family.group !== 'Classical' && !AS_WRITTEN.has(family.id) && makeRng(sketch.seed, `story/${family.id}/speaks`).chance(shareAt(SPOKEN_VERSE, sketch.adventure))
      ? firstVerse.id
      : null;
  return { dress, signature, once, weave, unison, persona: family.persona ?? {}, speaks };
}

const isKick = (e: NoteEvent) => e.voice === 'kick';
const isHat = (e: NoteEvent) => e.voice === 'hat' || e.voice === 'openhat';
const stepOf = (e: NoteEvent, bar: number) => Math.round((e.tick - bar * BAR) / STEP);

/** A bar dressed for its section (four-four bars of sixteen steps). */
export function dressBar(events: NoteEvent[], story: Story, section: PlannedSection, bar: number, seed: number): NoteEvent[] {
  const dress = story.dress[section.id] ?? 'plain';
  const inSection = bar - section.startBar;
  let out = applyDress(events, dress, bar, inSection, section.bars, seed);
  // (Not the tune laid bare, the strip: it is the hook itself, quiet, and must stay where the hook is.)
  if ((dress === 'close' || dress === 'fuller') && section.template !== 'strip') out = verseVoice(out, story.persona);
  if (story.speaks === section.id) out = spokenBar(out, bar);
  if (story.persona.twin) out = twinVoice(out);
  if (story.weave === section.id) out = weaveBar(out, bar);
  if (story.unison === section.id && inSection >= section.bars - 2) out = unisonBar(out, bar, inSection === section.bars - 2);
  return out.sort((a, b) => a.tick - b.tick);
}

/** The verse's voice: an octave lower (where that stays in range), and half-spoken, by the persona. */
function verseVoice(events: NoteEvent[], persona: Story['persona']): NoteEvent[] {
  const tune = events.filter((e) => e.role === 'hook');
  const low = persona.lowVerse && tune.length > 0 && tune.every((e) => e.pitch - 12 >= 60);
  if (!low && !persona.spoken) return events;
  return events.map((e) => {
    if (e.role !== 'hook') return e;
    let out = low ? { ...e, pitch: e.pitch - 12 } : e;
    if (persona.spoken && out.sing) {
      const { slideFrom: _slide, scoop: _scoop, vibrato: _vibrato, ...rest } = out.sing;
      out = { ...out, length: Math.min(out.length, 1.5 * STEP), velocity: out.velocity * 0.92, sing: rest };
    } else if (persona.spoken) out = { ...out, length: Math.min(out.length, 1.5 * STEP) };
    return out;
  });
}

/**
 * A bar of the spoken verse: the band down to the drums and the bass; the tune said rather than sung, each syllable short, its pitch
 * pulled in towards the bar's middle (a third of its leaps) and falling through the bar as a spoken line does (from two semitones over
 * to one under), onto the nearest note the bar's tune sings (on a beat, one it sang on a beat), each syllable falling a little at its end and more where a breath follows; no slides, scoops, swells or vibrato.
 */
function spokenBar(events: NoteEvent[], bar: number): NoteEvent[] {
  const kept = events.filter((e) => e.role === 'drums' || e.role === 'bass' || e.role === 'hook');
  const tune = kept.filter((e) => e.role === 'hook').sort((a, b) => a.tick - b.tick);
  if (!tune.length) return kept;
  const sorted = tune.map((e) => e.pitch).sort((a, b) => a - b);
  const middle = sorted[Math.floor(sorted.length / 2)]!;
  const pcOf = (p: number) => ((p % 12) + 12) % 12;
  const onBeat = (e: NoteEvent) => (e.tick - bar * BAR) % (4 * STEP) === 0;
  const notes = (from: NoteEvent[]) => {
    const classes = new Set(from.map((e) => pcOf(e.pitch)));
    return Array.from({ length: 25 }, (_, i) => middle - 12 + i).filter((p) => classes.has(pcOf(p)));
  };
  // (Any note the bar's tune sings; on a beat, one it sang on a beat: a chord tone, as the bass under it.)
  const near = notes(tune);
  const beats = tune.filter(onBeat);
  const nearBeat = beats.length ? notes(beats) : near;
  return kept.map((e) => {
    if (e.role !== 'hook') return e;
    const k = Math.max(0, Math.min(1, (e.tick - bar * BAR) / BAR));
    const said = middle + (e.pitch - middle) / 3 + 2 - 3 * k;
    // (Onto the nearest note the bar's tune sings, so it stays in the mode and with the bass.)
    const pitch = [...(onBeat(e) ? nearBeat : near)].sort((x, y) => Math.abs(x - said) - Math.abs(y - said) || x - y)[0]!;
    const i = tune.indexOf(e);
    const after = tune[i + 1];
    const breath = !after || after.tick - (e.tick + e.length) >= 2 * STEP;
    const { slideFrom: _slide, scoop: _scoop, vibrato: _vibrato, swell: _swell, ...rest } = e.sing ?? {};
    return { ...e, pitch, length: Math.min(e.length, 1.5 * STEP), velocity: e.velocity * 0.9, sing: { ...rest, fall: breath ? 150 : 50 } };
  });
}

/** A second voice on the tune, in unison (as the backing singers, softer). */
function twinVoice(events: NoteEvent[]): NoteEvent[] {
  const twin = events.filter((e) => e.role === 'hook' && !e.sing?.ghost).map((e) => ({ ...e, velocity: e.velocity * 0.6, role: 'backing' as const, voice: 'twin' }));
  return [...events, ...twin];
}

/** The weave: the backing singers answer each note of the tune a beat later, an octave down (rubs are cleared later). */
function weaveBar(events: NoteEvent[], bar: number): NoteEvent[] {
  const end = (bar + 1) * BAR;
  const canon = events
    .filter((e) => e.role === 'hook' && !e.sing?.ghost && e.tick + PPQ < end)
    .map((e) => ({ ...e, tick: e.tick + PPQ, length: Math.min(e.length, end - e.tick - PPQ), pitch: e.pitch - 12, velocity: e.velocity * 0.5, role: 'backing' as const, voice: 'canon' }))
    .filter((e) => e.pitch >= 52);
  return [...events, ...canon];
}

/**
 * The unison: everyone on the tune's line. The bass takes it in its own range, the chords an octave under the tune
 * (one note each), the drums hit with each note (the kick and snare together, a crash to open), and the hats fall
 * silent: complex to simple, a band as one voice.
 */
function unisonBar(events: NoteEvent[], bar: number, first: boolean): NoteEvent[] {
  const tune = events.filter((e) => e.role === 'hook' && !e.sing?.ghost);
  if (!tune.length) return events;
  const kick = events.find((e) => e.voice === 'kick');
  const snare = events.find((e) => e.voice === 'snare' || e.voice === 'clap');
  const inBass = (p: number) => {
    let q = p;
    while (q > 50) q -= 12;
    while (q < 36) q += 12;
    return q;
  };
  // (On the one the bass keeps its own note, the chord's: the tune's line from there.)
  const bassOnOne = events.find((e) => e.role === 'bass' && e.tick === bar * BAR);
  const out = events.filter((e) => e.role !== 'bass' && e.role !== 'chords' && e.role !== 'drums' && e.role !== 'texture');
  if (bassOnOne) out.push(bassOnOne);
  for (const n of tune) {
    if (!(bassOnOne && n.tick === bar * BAR)) out.push({ ...n, role: 'bass', pitch: inBass(n.pitch), velocity: Math.min(1, n.velocity * 1.05), voice: undefined, sing: undefined });
    out.push({ ...n, role: 'chords', pitch: n.pitch - 12, velocity: Math.min(1, n.velocity * 0.9), voice: undefined, sing: undefined });
    if (kick) out.push({ ...kick, tick: n.tick, length: STEP, velocity: 0.9 });
    if (snare) out.push({ ...snare, tick: n.tick, length: STEP, velocity: 0.7 });
  }
  if (first && (kick || snare)) out.push({ tick: bar * BAR, length: 4 * BAR, pitch: 49, velocity: 0.8, role: 'drums', voice: 'crash' });
  return out;
}

function applyDress(events: NoteEvent[], dress: Dress, bar: number, inSection: number, bars: number, seed: number): NoteEvent[] {
  // (The seed gives each bar's own small choices.)
  const drums = events.filter((e) => e.role === 'drums');
  const rest = events.filter((e) => e.role !== 'drums');
  switch (dress) {
    case 'close': {
      // The first verse, close: for its first half the drums pared back (no crash, the hats closed and softer, the kick
      // on the beats) and the bass on the 8ths; no pad. In the second half the band comes back: something changes.
      // (The kick and the bass stay as the style locks them together: the top end is what's pared back.)
      const firstHalf = inSection < Math.max(2, Math.floor(bars / 2));
      const d = firstHalf
        ? drums
            .filter((e) => e.voice !== 'crash')
            // (The ghost 16ths stay, much softer: they are where a drummer's variety lives.)
            .map((e) => (isHat(e) ? { ...e, voice: 'hat', length: Math.min(e.length, STEP), velocity: e.velocity * (stepOf(e, bar) % 2 === 0 ? 0.7 : 0.45) } : e.voice === 'snare' || e.voice === 'clap' ? { ...e, velocity: e.velocity * 0.85 } : e))
        : drums;
      const r = rest.map((e) => (e.role === 'chords' ? { ...e, velocity: e.velocity * 0.88 } : e.role === 'texture' && firstHalf ? { ...e, velocity: e.velocity * 0.75 } : e));
      return [...d, ...r];
    }
    case 'fuller':
      // A later verse: the band all there, the chords a little back so the voice leads.
      return [...drums, ...rest.map((e) => (e.role === 'chords' ? { ...e, velocity: e.velocity * 0.94 } : e))];
    case 'open':
    case 'full': {
      // A chorus: the hats open on the off-beat 8ths, a crash to start it, the chords and bass leaning in.
      const hats = drums.filter((e) => e.voice === 'hat');
      const opened = drums.map((e) => (e.voice === 'hat' && stepOf(e, bar) % 4 === 2 ? { ...e, voice: 'openhat', length: 2 * STEP, velocity: Math.min(1, e.velocity * 1.05) } : e));
      const crash = inSection === 0 && !drums.some((e) => e.voice === 'crash') && (hats.length > 0 || drums.some(isKick))
        ? [{ tick: bar * BAR, length: 8 * BAR, pitch: 49, velocity: 0.85, role: 'drums' as const, voice: 'crash' }]
        : [];
      let r = rest.map((e) => (e.role === 'chords' || e.role === 'bass' ? { ...e, velocity: Math.min(1, e.velocity * 1.06) } : e));
      if (dress === 'full') {
        // The last chorus, biggest (each doubled note left out where it would rub).
        const hook = r.filter((e) => e.role === 'hook' && !e.sing?.ghost);
        const rubs = (p: number, e: NoteEvent) => r.some((x) => x.role !== 'hook' && x.tick < e.tick + e.length && e.tick < x.tick + x.length && Math.abs(x.pitch - p) % 12 === 1);
        // The group joins the tune an octave down, where that's still in a singer's range.
        r = [...r, ...hook.filter((e) => e.pitch - 12 >= 52).map((e) => ({ ...e, pitch: e.pitch - 12, velocity: e.velocity * 0.55, role: 'backing' as const, voice: 'double' })).filter((e) => !rubs(e.pitch, e))];
      }
      void seed;
      return [...opened, ...crash, ...r];
    }
    case 'turn': {
      // The middle eight, another world: half-time drums, the bass holding the bar's first note, the chords held.
      const d = halfTime(drums, bar).filter((e) => e.voice !== 'openhat');
      // A drummer in half time still plays: a ghost snare somewhere in most bars, and a fill out of the last.
      const rng = makeRng(seed, `story/turn/${bar}`);
      const snare = drums.find((e) => e.voice === 'snare' || e.voice === 'clap');
      if (snare) {
        if (rng.chance(0.7)) d.push({ ...snare, voice: 'snare', tick: bar * BAR + rng.pick([7, 11, 13, 15]) * STEP, length: STEP, velocity: 0.3 + 0.1 * rng.next() });
        if (inSection === bars - 1) for (const st of [12, 13, 14, 15]) d.push({ ...snare, voice: 'snare', tick: bar * BAR + st * STEP, length: STEP, velocity: 0.45 + 0.1 * (st - 12) });
      }
      const bassFirst = rest.filter((e) => e.role === 'bass').sort((a, b) => a.tick - b.tick)[0];
      const chordHits = rest.filter((e) => e.role === 'chords');
      const firstChordTick = chordHits.length ? Math.min(...chordHits.map((e) => e.tick)) : null;
      const r = rest
        .filter((e) => e.role !== 'bass' || e === bassFirst)
        .map((e) => (e === bassFirst ? { ...e, length: Math.max(e.length, BAR - (e.tick - bar * BAR) - STEP) } : e))
        .filter((e) => e.role !== 'chords' || e.tick === firstChordTick || e.voice === 'answer')
        .map((e) => (e.role === 'chords' && e.tick === firstChordTick && e.voice !== 'answer' ? { ...e, length: Math.max(e.length, 2 * PPQ) } : e));
      return [...d, ...r];
    }
    case 'plain':
      return events;
  }
}

/** The piece's moments in a bar: the signature on the way into each chorus, and the moments that happen once. */
export function candyBar(story: Story, sketch: Sketch, bar: number, events: NoteEvent[]): NoteEvent[] {
  const next = sketch.sections.find((s) => s.startBar === bar + 1);
  const here = sketch.sections.find((s) => s.startBar === bar);
  // Only where the drums play (a moment is the band's, not an extra player), and never in a build.
  const inBar = sketch.sections.find((s) => bar >= s.startBar && bar < s.startBar + s.bars);
  if (!inBar || !inBar.roles.includes('drums') || inBar.kind === 'build') return events;
  const intoChorus = !!next && (story.dress[next.id] === 'open' || story.dress[next.id] === 'full');
  const chorusStart = !!here && (story.dress[here.id] === 'open' || story.dress[here.id] === 'full');
  const out: NoteEvent[] = [];
  const perc = (step: number, pitch: number, velocity: number, length = STEP): NoteEvent => ({ tick: bar * BAR + step * STEP, length, pitch, velocity, role: 'drums', voice: 'perc' });
  if (story.once[bar] === 'drop') {
    // The beat drops out for the bar: the band holds its breath before the chorus.
    return events.filter((e) => e.role !== 'drums' || e.tick - bar * BAR < STEP);
  }
  switch (story.signature) {
    case 'swell':
      // A reversed cymbal swelling into the chorus's first beat.
      if (intoChorus) out.push(perc(12, 113, 0.8, 4 * STEP));
      break;
    case 'riser':
      // A rising sweep over the bar before the chorus.
      if (intoChorus) out.push(perc(0, 115, 0.7, 16 * STEP));
      break;
    case 'stab':
      // A stab on the chorus's first beat: the chord hit hard and short with a burst on top, like an orchestra hit.
      if (chorusStart) {
        out.push(perc(0, 114, 0.9));
        const chord = events.filter((e) => e.role === 'chords' && e.tick - bar * BAR < STEP);
        for (const c of chord) out.push({ ...c, length: STEP, velocity: 1, voice: undefined });
      }
      break;
    case 'impact':
      // A deep impact under the chorus's first beat.
      if (chorusStart) out.push(perc(0, 116, 0.9, 8 * STEP));
      break;
    default:
      break;
  }
  return [...events, ...out];
}

/**
 * How the rhythm section's character changes: a signature per bar of what a listener feels rather than every hit, and
 * the longest stretch, in seconds, over which it stays the same. Used by the checks: a track shouldn't
 * stand still (the author, 20 Nov: "it becomes one dimensional… particularly in the rhythm section").
 */
export function sameness(events: NoteEvent[], bars: number, bpm: number): { longestSeconds: number; changes: number; dominance: number; kinds: number } {
  const bucket = (n: number) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4);
  const sig = (b: number) => {
    // The rhythm section's character: the kick's places, where the backbeat falls, the hats' density and whether they
    // open, the drum voices, the bass's rhythm and how busy the chords are. (Not the tune, nor exact ghost notes.)
    const inBar = events.filter((e) => e.tick >= b * BAR && e.tick < (b + 1) * BAR);
    const at = (e: NoteEvent) => Math.round((e.tick - b * BAR) / STEP);
    const kicks = inBar.filter((e) => e.voice === 'kick' && e.velocity > 0.45).map(at).sort((x, y) => x - y).join('.');
    const back = [...new Set(inBar.filter((e) => (e.voice === 'snare' || e.voice === 'clap') && e.velocity > 0.45).map(at))].sort((x, y) => x - y).join('.');
    const drumVoices = [...new Set(inBar.filter((e) => e.role === 'drums').map((e) => e.voice ?? ''))].sort().join(',');
    const hats = bucket(inBar.filter((e) => e.voice === 'hat' || e.voice === 'openhat').length);
    const bass = [...new Set(inBar.filter((e) => e.role === 'bass').map((e) => at(e) % 4 === 0 ? 'q' : at(e) % 2 === 0 ? 'e' : 's'))].sort().join('');
    const chords = bucket(new Set(inBar.filter((e) => e.role === 'chords').map((e) => e.tick)).size);
    return `${kicks}|${back}|${drumVoices}|${hats}|${bass}|${chords}`;
  };
  // A bar counts as the same if it repeats any of the last one, two or four (a fill every four bars is still the same
  // music standing still).
  const sigs = Array.from({ length: bars }, (_, b) => sig(b));
  let longest = 1;
  let run = 1;
  let changes = 0;
  for (let b = 1; b < bars; b++) {
    const same = [1, 2, 4].some((k) => b - k >= 0 && sigs[b - k] === sigs[b]);
    if (same) run++;
    else {
      changes++;
      run = 1;
    }
    longest = Math.max(longest, run);
  }
  // And variety: how much of the piece is its commonest character (a groove can come and go and still be all there
  // is), and how many characters there are.
  const counts = new Map<string, number>();
  for (const x of sigs) counts.set(x, (counts.get(x) ?? 0) + 1);
  const dominance = Math.max(...counts.values()) / Math.max(1, bars);
  return { longestSeconds: (longest * 4 * 60) / bpm, changes, dominance, kinds: counts.size };
}
