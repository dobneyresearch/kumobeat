import { SHARED_SECTIONS } from '../../src/compose/forms.ts';
import { describe, expect, it } from 'vitest';
import { compose } from '../../src/compose/compose.ts';
import { chordAt, sectionAt } from '../../src/compose/plan.ts';
import { buildPlan, fullHook } from '../../src/compose/players.ts';
import { hashString } from '../../src/core/rng.ts';
import { PPQ } from '../../src/core/time.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { isChordTone } from '../../src/theory/chords.ts';
import { pc } from '../../src/theory/pitch.ts';
import { runs } from '../../src/compose/lines.ts';

const BAR = 4 * PPQ;
const STEP = PPQ / 4;
const SEEDS = [1, 2, 3];
const cases = Object.values(FAMILIES).flatMap((f) => SEEDS.map((seed) => ({ f, seed, label: `${f.name}, seed ${seed}` })));

describe.each(cases)('$label', ({ f, seed }) => {
  const c = compose(f, seed);
  // (The crescendo passes its tune to the accent instrument in some statements: that is the tune too.)
  const raw = c.all();
  const tuneAt = new Set(raw.filter((e) => e.role === 'hook').map((e) => `${e.tick}/${e.pitch}`));
  const events = raw
    .filter((e) => !(e.role === 'accents' && e.voice === 'tune' && tuneAt.has(`${e.tick}/${e.pitch}`)))
    .map((e) => (e.role === 'accents' && e.voice === 'tune' ? { ...e, role: 'hook' as const } : e));

  it('is the same every time for the same seed', () => {
    expect(compose(f, seed).all()).toEqual(raw);
  });

  it('follows the recipe: tempo, swing, mode and form', () => {
    // In three-four and six-eight the recipe's tempo is in the style's own beats.
    const bpm = c.sketch.meter?.beatBpm ?? c.sketch.bpm;
    expect(bpm).toBeGreaterThanOrEqual(f.tempo[0]);
    expect(bpm).toBeLessThanOrEqual(f.tempo[1]);
    expect(f.modes).toContain(c.sketch.scale.mode);
    // The style's form, varied by moves: it starts with the intro, and every section is the style's own or shared.
    const templates = c.sketch.sections.map((s) => s.template);
    expect(templates[0]).toBe('intro');
    for (const t of templates) expect(t in f.sections || t in SHARED_SECTIONS, t).toBe(true);
  });

  it('gets to the full hook within 40 seconds, whatever the shape', () => {
    const first = c.sketch.sections.find(fullHook)!;
    expect(first).toBeDefined();
    expect((first.startBar * 4 * 60) / c.sketch.bpm).toBeLessThanOrEqual(40);
  });

  it('keeps every event inside the sketch, and only players the section asks for', () => {
    for (const e of events) {
      expect(e.tick).toBeGreaterThanOrEqual(0);
      expect(e.tick).toBeLessThan(c.sketch.totalBars * BAR);
      // The arrangement (backing singers, accents) plays around the tune, wherever there is one.
      // (And a pad under every section that has chords, where the style asks for one: Motown's organ.)
      const role = e.role === 'backing' || e.role === 'accents' ? 'hook' : e.role === 'texture' && f.palette.padUnder ? 'chords' : e.role;
      expect(sectionAt(c.sketch, Math.floor(e.tick / BAR)).roles).toContain(role);
    }
    // (The spoken verse has only the drums, the bass and the tune; an intro the voice sings alone, only the voices: 18 Dec.)
    const alone = (s: { startBar: number; bars: number }) => Array.from({ length: s.bars }, (_, i) => c.sketch.silences?.[s.startBar + i]).every((k) => k === 'acappella');
    for (const s of c.sketch.sections.filter((x) => x.bars > 0)) {
      for (const role of s.roles) {
        if (role === 'texture' && s.kind !== 'drop' && s.kind !== 'break') continue;
        if (c.sketch.speaks === s.id && role !== 'drums' && role !== 'bass' && role !== 'hook') continue;
        if (alone(s) && role !== 'hook') continue;
        const has = events.some((e) => e.role === role && e.tick >= s.startBar * BAR && e.tick < (s.startBar + s.bars) * BAR);
        expect(has, `${role} in ${s.id}`).toBe(true);
      }
    }
  });

  it('places the bass against the kick as the style wants', () => {
    const kicks = new Set(events.filter((e) => e.voice === 'kick').map((e) => e.tick));
    const bass = events.filter((e) => e.role === 'bass');
    const onKick = bass.filter((e) => kicks.has(e.tick)).length / Math.max(1, bass.length);
    if (f.playing.bass === 'offbeat') expect(onKick).toBeLessThan(0.2);
    if (f.playing.bass === 'locked') expect(onKick).toBe(1);
    if (f.playing.bass === 'afro') expect(onKick).toBeLessThan(0.5);
  });

  it('puts chord tones on every strong beat of the hook', () => {
    // On the beats: quarters in 4/4 and 3/4, dotted quarters in 6/8.
    const beat = c.sketch.meter ? BAR / (c.sketch.meter.name === '3/4' ? 3 : 2) : PPQ;
    // (A leaning note, an appoggiatura, is off the chord on the beat by definition, falling onto it: 30 Nov.)
    const strong = events.filter((e) => e.role === 'hook' && e.voice !== 'lean' && (e.tick % BAR) % beat === 0);
    if (strong.length === 0) return;
    const fit = strong.filter((e) => isChordTone(chordAt(c.sketch, Math.floor(e.tick / BAR)), e.pitch)).length;
    expect(fit / strong.length).toBe(1);
  });

  it('plays the same hook every time it comes round, and the answer resolves', () => {
    const hookSections = c.sketch.sections.filter((s) => s.roles.includes('hook') && fullHook(s));
    const shape = (s: (typeof hookSections)[number]) =>
      events.filter((e) => e.role === 'hook' && !e.sing?.ghost && e.voice !== 'run' && e.tick >= s.startBar * BAR && e.tick < (s.startBar + Math.min(4, s.bars)) * BAR).map((e) => [e.tick - s.startBar * BAR, e.pitch]);
    // The first full statement is the motif, played straight; later ones are played freely but stay recognisable:
    // most notes at the same pitch and place (pushed by at most a 16th), with grace notes and a few left out.
    const first = shape(hookSections[0]!);
    for (const s of hookSections.slice(1)) {
      // (An outro that vamps sings the chorus's last line over and over instead: 16 Dec, lines.ts.)
      if (s.template === 'outro' && c.motif.segments.length > 1 && runs(c.sketch, f)) continue;
      // (A piece that develops its theme turns the answer upside down in a middle chorus, and draws out the last: the call, 30 Nov.)
      const call = (xs: (number | undefined)[][]) => (c.sketch.develop ? xs.filter(([t]) => t! < 2 * BAR) : xs);
      const later = call(shape(s));
      const found = call(first).filter(([t, p]) => later.some(([t2, p2]) => p2 === p && Math.abs(t2! - t!) <= STEP)).length;
      expect(found / call(first).length, s.id).toBeGreaterThanOrEqual(0.8);
      // (A few grace notes and fills: half as many more, or five more for a short hook, whichever is more.)
      expect(later.length).toBeLessThanOrEqual(Math.max(first.length * 1.5, first.length + 5));
    }
    // The answer ends on the tonic when the chord beneath allows it, otherwise on a chord tone.
    const { chords: cs, barsPerChord } = c.sketch.progression;
    const lastNote = c.motif.b[c.motif.b.length - 1]!;
    const answerOffset = c.motif.segments.length * 2 - 2;
    const stepsPerBar = c.sketch.meter ? 12 : 16;
    const finalChord = cs[Math.floor((Math.floor(lastNote.step / stepsPerBar) + answerOffset) / barsPerChord) % cs.length]!;
    if (isChordTone(finalChord, c.sketch.scale.tonic)) expect(pc(lastNote.pitch)).toBe(pc(c.sketch.scale.tonic));
    else expect(isChordTone(finalChord, lastNote.pitch)).toBe(true);
  });

  it('rolls through builds and lands drops with a crash', () => {
    for (const s of c.sketch.sections) {
      const inside = events.filter((e) => e.tick >= s.startBar * BAR && e.tick < (s.startBar + s.bars) * BAR);
      if (s.kind === 'build') {
        const voices = ['clap', 'snare', 'kick', 'hat', 'perc', 'tom'];
        const lastBar = (s.startBar + s.bars - 1) * BAR;
        const counts = voices.map((v) => inside.filter((e) => e.voice === v && e.tick >= lastBar).length);
        // Whatever the build rolls on (clap, snare, kick, hats, percussion), it's at 16ths or faster by the end.
        // (And the toms, a band's build, 20 Nov.) Only where the piece rolls (BUILD_ROLL, 19 Dec): otherwise the drums stop for the
        // last bar (a swept noise may go on).
        if (buildPlan(c.sketch, f, s.id).roll) expect(Math.max(...counts), s.id).toBeGreaterThanOrEqual(14);
        else expect(Math.max(...counts.slice(0, 4), counts[5]!), s.id).toBe(0);
      }
      // (Not where there are no drums, nor hands and feet with no kit: Voices and hands, 19 Dec.)
      if (s.kind === 'drop' && s.roles.includes('drums') && f.groove !== 'stomp') expect(inside.some((e) => e.voice === 'crash' && e.tick === s.startBar * BAR)).toBe(true);
    }
  });

  it('keeps notes within playable ranges', () => {
    for (const e of events) {
      if (e.role === 'bass') expect(e.pitch).toBeLessThanOrEqual(52);
      if (e.role === 'hook') expect(e.pitch).toBeGreaterThanOrEqual(60);
      if (e.role === 'hook') expect(e.pitch).toBeLessThanOrEqual(81);
      expect(e.velocity).toBeGreaterThan(0);
      expect(e.velocity).toBeLessThanOrEqual(1);
      expect(e.length).toBeGreaterThanOrEqual(STEP / 2);
    }
  });

  it('catches the ear early: straight in, or an intro with a taste of the hook at once, and the full hook within 40 seconds', () => {
    // (How it begins is the piece's, 26 Nov: straight in now and then, the style's shortest intro mostly, sometimes four or eight
    // bars. Straight in never in the dance styles.)
    const intro = c.sketch.sections[0]!;
    expect(intro.kind).toBe('intro');
    const shortest = Math.min(...f.sections[intro.template]!.bars);
    expect([f.group === 'Dance' || f.meter || !c.sketch.sections[1]?.roles.includes('hook') ? shortest : 0, shortest, Math.max(shortest, 4), Math.max(shortest, 8)]).toContain(intro.bars);
    const firstHook = events.find((e) => e.role === 'hook')!;
    const seconds = (firstHook.tick / PPQ) * (60 / c.sketch.bpm);
    if (intro.bars <= shortest) expect(seconds).toBeLessThan(1);
    const fullStart = c.sketch.sections.find(fullHook)!.startBar * BAR;
    expect((fullStart / PPQ) * (60 / c.sketch.bpm)).toBeLessThan(40);
  });

  it('never repeats a whole bar exactly for long: drums vary within each eight bars', () => {
    for (const s of c.sketch.sections.filter((x) => x.roles.includes('drums') && x.bars >= 8 && x.kind !== 'build')) {
      const bars = new Set<string>();
      for (let b = s.startBar; b < s.startBar + 8; b++) {
        bars.add(JSON.stringify(events.filter((e) => e.role === 'drums' && Math.floor(e.tick / BAR) === b).map((e) => [e.tick % BAR, e.voice, e.velocity])));
      }
      expect(bars.size, s.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('builds from the style’s own vocabulary, and builds differ between pieces', () => {
    for (const s of c.sketch.sections.filter((x) => x.kind === 'build')) {
      const plan = buildPlan(c.sketch, f, s.id);
      expect(plan.layers.length).toBeGreaterThanOrEqual(1);
      if (f.playing.perc === 'afro') expect(['perc', 'kick', 'snare', 'rise', 'stabs', 'sweep']).toEqual(expect.arrayContaining(plan.layers));
    }
  });

  it('matches its snapshot (so any change to the music is deliberate)', () => {
    const summary = {
      plan: `${c.sketch.bpm} BPM, ${c.sketch.scale.mode} on ${c.sketch.scale.tonic}, ${c.sketch.progression.chords.map((x) => x.symbol).join(' ')}, ${c.sketch.sections.map((s) => `${s.template}:${s.bars}`).join(' ')}`,
      events: events.length,
      hash: hashString(JSON.stringify(events)),
    };
    expect(summary).toMatchSnapshot();
  });
});

it('uses several kinds of build across pieces', () => {
  const kinds = new Set<string>();
  for (const f of Object.values(FAMILIES)) {
    for (let seed = 1; seed <= 12; seed++) {
      const c = compose(f, seed);
      for (const s of c.sketch.sections.filter((x) => x.kind === 'build')) for (const k of buildPlan(c.sketch, f, s.id).layers) kinds.add(k);
    }
  }
  expect(kinds.size).toBeGreaterThanOrEqual(6);
});
