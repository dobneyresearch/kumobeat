// Rendering ahead, for phones and tablets (30 Nov, the author: "Build it, and specifically for phones and tablets"). Measured on the
// author's phone, a chorus's sound renders offline in 8-31% of its own time, yet played live it glitched, mid-track and at a change of
// track: live, every note is handed to the audio a quarter of a second ahead from a main thread that paused for up to 0.31 s, and a phone's
// audio thread has little room for a busy moment. So on phones the music is rendered a few seconds ahead into finished audio, and played.
//
// The player goes on composing and scheduling as ever, but some seconds ahead of what is heard (LivePlayer.ahead), and its sessions are
// stand-ins that record what they are asked to play. Every couple of seconds of music, a chunk is rendered offline: the session built
// afresh in an OfflineAudioContext, the notes of the chunk and of a run-in before it played into it (so reverb and held notes are already
// sounding), rendered, and the chunk scheduled on the live context through the player's own bus (its fades and blends work as before),
// cross-faded with the chunk before over a few milliseconds.

import { buildSession, GROUP_OF, GROUPS, prepareSessions, type Group, type Part, type Session, type Trims } from '../sound/session.ts';
import type { Colour, Note } from '../sound/instruments/types.ts';
import { preparePlucks } from '../sound/instruments/guitar.ts';

/** How the session would be built, but for its context and output. */
export type Recipe = Omit<Parameters<typeof buildSession>[2], 'realtime'>;

/**
 * The chunks: seconds of music each (a session's first two shorter, so it starts soon), the run-in rendered before each, the cross-fade
 * between them. (4 s, and a run-in of 1.5, since the author's phone took 1.3 s to render a chunk of 2 with 2 of run-in, 5 at worst: 19 of
 * 85 were late. A longer chunk pays for building its sound half as often.)
 */
export const CHUNKS = [1, 2, 4];
export const RUN_IN = 1.5;
export const FADE = 0.03;
/** How long before a chunk's first note its render starts (room for a note played a little early). */
const EARLY = 0.25;
/** How far ahead of what is heard the player schedules (seconds): from Play, it grows to this, so the music starts soon. */
export const AHEAD = 8;
export const AHEAD_START = 3.5;
/** How fast the lead grows, seconds of lead a second. */
export const AHEAD_GROWS = 0.5;

type Played = { part: Part; note: Note; where?: Parameters<Session['playNote']>[2] };

/** A session that records: what it is asked to play, and its balance and colours, by time. */
export class Recorded implements Session {
  readonly mixer = null as unknown as Session['mixer'];
  readonly rider = null;
  readonly bpm: number;
  notes: Played[] = [];
  trims: { t: Trims; at: number }[] = [];
  colours: { c: Partial<Colour>; at: number }[] = [];
  /** Where its next chunk starts (seconds on the live clock); null until it is asked to play. */
  next: number | null = null;
  disposed = false;
  /** Rendered through here: nothing earlier will be played again. */
  until = -Infinity;
  /** Chunks rendered so far (the first are shorter). */
  rendered = 0;
  get chunk(): number {
    return CHUNKS[Math.min(this.rendered, CHUNKS.length - 1)]!;
  }

  constructor(
    readonly recipe: Recipe,
    readonly into: AudioNode,
    private readonly renderer: Renderer,
  ) {
    this.bpm = recipe.bpm ?? 120;
    renderer.add(this);
  }

  playNote(part: Part, note: Note, where?: Played['where']): void {
    this.notes.push({ part, note: { ...note }, ...(where ? { where } : {}) });
    if (this.next === null) this.next = Math.max(note.time, this.renderer.now());
  }

  variationAt(): Note['vary'] {
    return undefined;
  }

  setTrims(t: Trims, at?: number): void {
    this.trims.push({ t: { ...t }, at: at ?? this.renderer.head() });
  }

  setColour(c: Partial<Colour>, at?: number): void {
    this.colours.push({ c: { ...c }, at: at ?? this.renderer.head() });
  }

  /** What each group is playing as heard, from the notes (the rendered sound has no meters of its own). */
  meters(): Record<Group, number> {
    const heard = this.renderer.heard();
    const out = Object.fromEntries(GROUPS.map((g) => [g, 0])) as Record<Group, number>;
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const { part, note } = this.notes[i]!;
      if (note.time < heard - 4) break;
      const g = GROUP_OF[part];
      if (g && note.time <= heard && note.time + note.duration >= heard) out[g] = Math.max(out[g], 0.25 + 0.5 * note.velocity);
    }
    return out;
  }

  dispose(): void {
    this.disposed = true;
  }

  /** Done with: let go of what has been played. */
  forget(before: number): void {
    const keep = before - RUN_IN - 8;
    if (this.notes.length > 4000) this.notes = this.notes.filter((n) => n.note.time + n.note.duration >= keep);
    if (this.trims.length > 50) this.trims = [...this.trims.filter((x) => x.at < keep).slice(-1), ...this.trims.filter((x) => x.at >= keep)];
    if (this.colours.length > 200) this.colours = [...this.colours.filter((x) => x.at < keep).slice(-1), ...this.colours.filter((x) => x.at >= keep)];
  }
}

/** The chunks rendered, how long they took, and how close to when they were needed (for the speed meter). */
/** (failed: chunks that threw, passed over and so silent; dropped: notes that threw, left out of their chunk; errors: the first few, with
 * where they were thrown, for ?perf.) */
export const aheadStats = { chunks: 0, late: 0, skipped: 0, renderMs: 0, renderMax: 0, spareMin: Infinity, failed: 0, dropped: 0, errors: [] as string[] };

/** Renders the recorded sessions' chunks, one at a time, earliest first, and schedules them on the live context. */
export class Renderer {
  private readonly sessions = new Set<Recorded>();
  private busy = false;
  private readonly timer: ReturnType<typeof setInterval>;
  /** The base path the recordings and plucks are fetched from. */
  constructor(
    private readonly ctx: AudioContext,
    /** How far the player has scheduled to (its head): the audio's time, and its lead. */
    readonly head: () => number,
    private readonly base: string,
    /** The learned model a tune needs, made in a context (live.ts's modelsFor). */
    private readonly models: (ctx: BaseAudioContext, sound: Recipe['sound']) => Promise<Recipe['models'] | null> = async () => null,
  ) {
    this.timer = setInterval(() => void this.pump(), 150);
  }

  now = (): number => this.ctx.currentTime;
  heard = (): number => this.ctx.currentTime - (this.ctx.outputLatency || 0);

  add(s: Recorded): void {
    this.sessions.add(s);
  }

  close(): void {
    clearInterval(this.timer);
    this.sessions.clear();
  }

  private async pump(): Promise<void> {
    if (this.busy) return;
    // (While the audio is suspended, a pause: nothing new is needed.)
    if (this.ctx.state !== 'running') return;
    // The notes of a chunk are all known once the player's scheduling (its head, and its quarter second's look ahead) has passed its
    // end. The earliest chunk due goes first.
    const known = this.head() + 0.2;
    let pick: Recorded | null = null;
    for (const s of this.sessions) {
      if (s.next === null) continue;
      const last = s.notes.length ? s.notes[s.notes.length - 1]!.note : null;
      const ends = last ? last.time + last.duration + 3 : -Infinity;
      if (s.disposed && s.next > ends) {
        this.sessions.delete(s);
        continue;
      }
      if (s.next + s.chunk > known && !(s.disposed && s.next < ends)) continue;
      if (!pick || s.next < pick.next!) pick = s;
    }
    if (!pick) return;
    this.busy = true;
    try {
      await this.render(pick);
    } catch (e) {
      // (The chunk is passed over: render moved on before it could fail.)
      console.warn('Rendering ahead:', e);
      aheadStats.failed++;
      if (aheadStats.errors.length < 5) aheadStats.errors.push(String((e as Error)?.stack ?? e).slice(0, 1500));
    } finally {
      this.busy = false;
    }
    void this.pump();
  }

  private async render(s: Recorded): Promise<void> {
    const t0 = s.next!;
    const t1 = t0 + s.chunk;
    s.next = t1;
    s.rendered++;
    // Too late to be heard whole: skipped (a gap, rather than everything after it late too).
    if (t1 < this.ctx.currentTime + 0.05) {
      aheadStats.skipped++;
      return;
    }
    const base = t0 - RUN_IN - FADE;
    const notes = s.notes.filter(({ note }) => note.time >= base && note.time < t1);
    // Nothing sounding in it or ringing into it: silence, nothing to render.
    if (!notes.length && !s.notes.some(({ note }) => note.time < t0 && note.time + note.duration + 2 > t0)) return;
    const started = performance.now();
    const rate = this.ctx.sampleRate;
    // (The render starts EARLY before the first note it plays: an instrument may start a note a little before its time (a drum's push, a
    // sampled note's attack), and before the context's zero it threw, losing the chunk: four seconds of silence on phones, 19 Dec.)
    const origin = base - EARLY;
    const off = new OfflineAudioContext(2, Math.ceil((t1 - origin + 0.01) * rate), rate);
    await prepareSessions(off);
    await preparePlucks(off, this.base);
    const models = await this.models(off, s.recipe.sound);
    const session = buildSession(off, off.destination, { ...s.recipe, realtime: false, ...(models ? { models } : {}) });
    // The balance and colours in place at the start, and as they change.
    const before = <T extends { at: number }>(xs: T[]) => [...xs].reverse().find((x) => x.at <= base);
    const tr = before(s.trims);
    if (tr) session.setTrims(tr.t, 0);
    for (const x of s.trims) if (x.at > base && x.at < t1) session.setTrims(x.t, x.at - origin);
    const co = before(s.colours);
    if (co) session.setColour(co.c, 0);
    for (const x of s.colours) if (x.at > base && x.at < t1) session.setColour(x.c, x.at - origin);
    // (One note that can't be played loses only itself, not the chunk: 19 Dec, a hi-hat had thrown and four seconds went silent. What it
    // was is kept, for ?perf and the check.)
    for (const { part, note, where } of notes) {
      try {
        session.playNote(part, { ...note, time: note.time - origin }, where);
      } catch (e) {
        aheadStats.dropped++;
        if (aheadStats.errors.length < 5) aheadStats.errors.push(`${part} ${JSON.stringify({ ...note, time: note.time - origin, sing: undefined })}: ${String((e as Error)?.message ?? e)} @ ${String((e as Error)?.stack ?? '').split('\n')[0]}`.slice(0, 1500));
      }
    }
    const buffer = await off.startRendering();
    session.dispose();
    const ms = performance.now() - started;
    aheadStats.chunks++;
    aheadStats.renderMs += ms;
    aheadStats.renderMax = Math.max(aheadStats.renderMax, ms);
    // Played from the run-in's end: fading in over the cross-fade, out over the next's.
    const from = t0 - FADE;
    const spare = from - this.ctx.currentTime;
    aheadStats.spareMin = Math.min(aheadStats.spareMin, spare);
    if (spare < 0) aheadStats.late++;
    const when = Math.max(from, this.ctx.currentTime + 0.01);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, from);
    g.gain.linearRampToValueAtTime(1, t0);
    g.gain.setValueAtTime(1, t1 - FADE);
    g.gain.linearRampToValueAtTime(0, t1);
    src.connect(g).connect(s.into);
    src.start(when, EARLY + RUN_IN + (when - from), t1 - when);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
    s.until = t1;
    s.forget(t0);
  }
}
