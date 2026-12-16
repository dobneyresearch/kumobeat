// The tune's line, measured (16 Dec, DIRECTIONS 22: "I want to continue with the phrasing… if I listen over time my ears pick up the
// same-iness"). For every style in four-four, over several seeds, the lead's notes in its verses and choruses: where they fall against
// the beat, how lines start and end, how much the rhythm repeats. By section: the first verse, later verses, the first chorus, later
// choruses (the author: variation "can change and improve - and only affect the start of the songs, but then have them get better").
//
//   npm run measure:lines              all styles, a table
//   npm run measure:lines -- britpop   some
//
// A "line" is a run of notes with no rest of a beat or more inside it.
import { compose } from '../src/compose/compose.ts';
import { FAMILIES } from '../src/families/index.ts';

const BAR = 3840;
const BEAT = 960;
const S16 = 240;
const SEEDS = [3, 11, 29, 47, 83, 131];
const AWAY = new Set(['intro', 'outro', 'tag']);

interface Tally {
  notes: number;
  bars: number;
  onBeat: number;
  onOne: number;
  /** Starting off the beat and held over the next: an eighth ahead, a sixteenth ahead. */
  push8: number;
  push16: number;
  /** Of the eighth pushes, those ahead of beats 1 and 3 (the strong beats; Tan, Lustig and Temperley's ASQ: .772 in rock). */
  pushStrong: number;
  /** Off the beat, any. */
  off: number;
  repeated: number;
  lines: number;
  /** Lines that start: on the one, before it (a pickup), on another beat, off the beat. */
  startOne: number;
  startPickup: number;
  startBeat: number;
  startOff: number;
  /** The last note of a line, beats. */
  endBeats: number;
  /** Bars whose rhythm (where the notes start) is the bar before's, or two before's. */
  sameBar: number;
  barsWithNotes: number;
}
const empty = (): Tally => ({ notes: 0, bars: 0, onBeat: 0, onOne: 0, push8: 0, push16: 0, pushStrong: 0, off: 0, repeated: 0, lines: 0, startOne: 0, startPickup: 0, startBeat: 0, startOff: 0, endBeats: 0, sameBar: 0, barsWithNotes: 0 });

type Where = 'verse 1' | 'verse later' | 'chorus 1' | 'chorus later' | 'other';

function measure(id: string): Record<Where, Tally> {
  const out: Record<Where, Tally> = { 'verse 1': empty(), 'verse later': empty(), 'chorus 1': empty(), 'chorus later': empty(), other: empty() };
  const family = FAMILIES[id]!;
  for (const seed of SEEDS) {
    const c = compose(family, seed);
    let verses = 0;
    let choruses = 0;
    for (const s of c.sketch.sections) {
      if (AWAY.has(s.template) || s.kind === 'break') continue;
      const chorus = s.kind === 'drop';
      const verse = !chorus && /verse/.test(s.template);
      const where: Where = chorus ? (choruses++ ? 'chorus later' : 'chorus 1') : verse ? (verses++ ? 'verse later' : 'verse 1') : 'other';
      const t = out[where];
      const notes = [];
      for (let b = s.startBar; b < s.startBar + s.bars; b++) for (const e of c.bar(b)) if (e.role === 'hook') notes.push(e);
      notes.sort((a, b) => a.tick - b.tick);
      t.bars += s.bars;
      const rhythms = new Map<number, string>();
      for (let b = s.startBar; b < s.startBar + s.bars; b++) {
        const r = notes.filter((n) => Math.floor(n.tick / BAR) === b).map((n) => Math.round((n.tick % BAR) / S16)).join(',');
        rhythms.set(b, r);
        if (!r) continue;
        t.barsWithNotes++;
        if (rhythms.get(b - 1) === r || rhythms.get(b - 2) === r) t.sameBar++;
      }
      notes.forEach((n, i) => {
        t.notes++;
        const pos = n.tick % BAR;
        const inBeat = pos % BEAT;
        if (inBeat === 0) t.onBeat++;
        else t.off++;
        if (pos === 0) t.onOne++;
        const nextBeat = n.tick - inBeat + BEAT;
        if (inBeat !== 0 && n.tick + n.length > nextBeat) {
          if (inBeat === BEAT / 2) {
            t.push8++;
            if (Math.floor(pos / BEAT) % 2 === 1) t.pushStrong++;
          }
          else if (inBeat === BEAT - S16) t.push16++;
        }
        const prev = notes[i - 1];
        if (prev && prev.pitch === n.pitch) t.repeated++;
        // A line starts after a rest of a beat or more (or the section's first note).
        if (!prev || n.tick - (prev.tick + prev.length) >= BEAT) {
          t.lines++;
          if (pos === 0) t.startOne++;
          else if (pos >= BAR - BEAT) t.startPickup++;
          else if (inBeat === 0) t.startBeat++;
          else t.startOff++;
        }
        const next = notes[i + 1];
        if (!next || next.tick - (n.tick + n.length) >= BEAT) t.endBeats += n.length / BEAT;
      });
    }
  }
  return out;
}

const pc = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FAMILIES).filter((id) => !FAMILIES[id]!.meter);
const rows: string[] = [];
const all: Record<Where, Tally> = { 'verse 1': empty(), 'verse later': empty(), 'chorus 1': empty(), 'chorus later': empty(), other: empty() };
const row = (name: string, t: Tally) =>
  `${name.padEnd(28)} ${String(Math.round((10 * t.notes) / Math.max(1, t.bars)) / 10).padStart(5)} ${String(pc(t.onBeat, t.notes)).padStart(4)} ${String(pc(t.onOne, t.notes)).padStart(4)} ${String(pc(t.push8 + t.push16, t.notes)).padStart(5)} ${String(pc(t.push16, t.notes)).padStart(4)} ${String(pc(t.pushStrong, t.push8)).padStart(4)} ${String(pc(t.repeated, t.notes)).padStart(5)} ${String(Math.round((10 * t.notes) / Math.max(1, t.lines)) / 10).padStart(5)} ${String(pc(t.startOne, t.lines)).padStart(5)} ${String(pc(t.startPickup, t.lines)).padStart(5)} ${String(pc(t.startOff, t.lines)).padStart(5)} ${String(Math.round((10 * t.endBeats) / Math.max(1, t.lines)) / 10).padStart(5)} ${String(pc(t.sameBar, t.barsWithNotes)).padStart(5)}`;
rows.push(`${'style / where'.padEnd(28)} ${'n/bar'.padStart(5)} ${'beat'.padStart(4)} ${'one'.padStart(4)} ${'push'.padStart(5)} ${'p16'.padStart(4)} ${'asq'.padStart(4)} ${'rep'.padStart(5)} ${'n/ln'.padStart(5)} ${'@one'.padStart(5)} ${'pick'.padStart(5)} ${'@off'.padStart(5)} ${'end'.padStart(5)} ${'same'.padStart(5)}`);
for (const id of ids) {
  const m = measure(id);
  for (const w of Object.keys(all) as Where[]) for (const k of Object.keys(all[w]) as (keyof Tally)[]) all[w][k] += m[w][k];
  if (ids.length <= 6) for (const w of ['verse 1', 'verse later', 'chorus 1', 'chorus later'] as Where[]) rows.push(row(`${id} ${w}`, m[w]));
  else {
    const t = empty();
    for (const w of ['verse 1', 'verse later', 'chorus 1', 'chorus later'] as Where[]) for (const k of Object.keys(t) as (keyof Tally)[]) t[k] += m[w][k];
    rows.push(row(id, t));
  }
}
rows.push('');
for (const w of ['verse 1', 'verse later', 'chorus 1', 'chorus later'] as Where[]) rows.push(row(`ALL ${w}`, all[w]));
console.log(rows.join('\n'));
console.log(`
n/bar notes a bar · beat % on a beat · one % on the bar's first beat · push % started off the beat and held over the next (p16: a
sixteenth ahead; asq: % of the eighth pushes ahead of beats 1 and 3) · rep % the same pitch as the note before · n/ln notes a line · @one, pick, @off: % of lines starting on the one, in the
bar's last beat (a pickup), off the beat · end: the line's last note, beats · same % of bars with the rhythm of one or two bars before.
${SEEDS.length} seeds a style.`);
