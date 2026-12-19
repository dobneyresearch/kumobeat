// What this device's sound costs, part by part (30 Nov: the author's phone fell behind in a third of its seconds, mid-track as well as
// at the change; which parts cost it most?). Opened with ?measure: a chorus of five contrasting styles rendered offline as Lite plays
// it, the whole mix, the mix with nothing playing (its standing cost: buses, reverb, mastering), and each part alone; as a share of real
// time (100% is all the device has). Sent to the computer serving the page (`npm run phone`), and shown.

import { compose } from '../compose/compose.ts';
import { PPQ } from '../core/time.ts';
import { FAMILIES } from '../families/index.ts';
import { buildSession, PARTS, prepareSessions, type Part, type SoundOptions } from '../sound/session.ts';
import { voiceSource, voiceTone } from '../sound/instruments/voice.ts';
import { loadSetsFor, partOf, soundFor } from './route.ts';
import { strumDelay } from '../sound/instruments/guitar.ts';
import { setDecodeRate } from '../sound/instruments/sampler.ts';
import { setThrift } from '../sound/instruments/loading.ts';

const STYLES = ['euro-pop', 'motown', 'metal', 'nocturne', 'euro-house'];
const RATE = 32000;

export interface Measured {
  style: string;
  seconds: number;
  /** Each as a share of real time, %. */
  whole: number;
  idle: number;
  parts: Record<string, number>;
}

/**
 * The sung voice's cost on this device (19 Dec: the new voice, the default since 18 Dec, had not been measured on a phone): a chorus of
 * Britpop (the low singer) and of Soul ballad (the high), the voice leading, rendered with the new voice and with the old (?voice=old's
 * switches): the whole, and the lead and the backing singers alone.
 */
const VOICE_STYLES: [string, 'low' | 'high'][] = [['britpop', 'low'], ['soul-ballad', 'high']];

async function render(id: string, only: Part | 'all' | 'none', lite: boolean, overrides: Partial<SoundOptions> = {}): Promise<{ ms: number; seconds: number; notes: number }> {
  const f = FAMILIES[id]!;
  const c = compose(f, 1);
  const s = c.sketch.sections.find((x) => x.kind === 'drop') ?? c.sketch.sections.find((x) => x.bars > 0 && x.kind !== 'intro')!;
  const bars = Math.min(4, s.bars);
  const tick = 60 / c.sketch.bpm / PPQ;
  const seconds = bars * 4 * PPQ * tick + 0.5;
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  await prepareSessions(ctx);
  const { style, sound } = soundFor(f, overrides, 1);
  const sets = await loadSetsFor(style, sound);
  const session = buildSession(ctx, ctx.destination, { realtime: true, style, sound, sets, bpm: c.sketch.bpm, seed: 1, variation: 0.5, lite });
  let notes = 0;
  if (only !== 'none')
    for (let b = s.startBar; b < s.startBar + bars; b++)
      for (const e of c.bar(b)) {
        const t = partOf(e, style, f.palette.chords === 'pad');
        if (!t || (only !== 'all' && t.part !== only)) continue;
        notes++;
        session.playNote(t.part, { time: 0.1 + (e.tick - s.startBar * 4 * PPQ) * tick + (e.stroke ? strumDelay(e.stroke) : 0), pitch: t.pitch, velocity: e.velocity, duration: e.length * tick * 0.95, sing: e.sing, ...(e.stroke ? { stroke: e.stroke } : {}) }, { tick: e.tick, bar: b, phrase: b - s.startBar, kind: s.kind });
      }
  const t0 = performance.now();
  await ctx.startRendering();
  const ms = performance.now() - t0;
  session.dispose();
  return { ms, seconds, notes };
}

export async function measure(lite: boolean, say: (line: string) => void): Promise<Measured[]> {
  setDecodeRate(RATE);
  setThrift(lite);
  const out: Measured[] = [];
  for (const [n, id] of STYLES.entries()) {
    say(`${n + 1} of ${STYLES.length}: ${FAMILIES[id]!.name}…`);
    // (Once to load its recordings, then timed.)
    await render(id, 'all', lite);
    const whole = await render(id, 'all', lite);
    const idle = await render(id, 'none', lite);
    const pct = (ms: number) => Math.round((ms / 10 / whole.seconds) * 10) / 10;
    const parts: Record<string, number> = {};
    for (const p of PARTS) {
      const r = await render(id, p, lite);
      if (r.notes > 0) parts[p] = Math.max(0, pct(r.ms - idle.ms));
    }
    out.push({ style: id, seconds: Math.round(whole.seconds * 10) / 10, whole: pct(whole.ms), idle: pct(idle.ms), parts });
    const top = Object.entries(parts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p, v]) => `${p} ${v}%`).join(', ');
    say(`${FAMILIES[id]!.name}: the whole ${pct(whole.ms)}% of real time; nothing playing ${pct(idle.ms)}%; most: ${top}`);
  }
  // The voice, new and old.
  const was = { next: voiceSource.next, clean: voiceTone.clean, open: voiceTone.open, home: voiceTone.home };
  try {
    for (const [id, singer] of VOICE_STYLES)
      for (const way of ['new', 'old'] as const) {
        Object.assign(voiceSource, { next: way === 'new' ? was.next : false });
        if (way === 'old') Object.assign(voiceTone, { clean: false, open: false, home: false });
        else Object.assign(voiceTone, { clean: was.clean, open: was.open, home: was.home });
        const voice = { hook: 'voice', singer } as Partial<SoundOptions>;
        say(`${FAMILIES[id]!.name}, the ${way} voice…`);
        await render(id, 'all', lite, voice);
        const whole = await render(id, 'all', lite, voice);
        const idle = await render(id, 'none', lite, voice);
        const pct = (ms: number) => Math.round((ms / 10 / whole.seconds) * 10) / 10;
        const parts: Record<string, number> = {};
        for (const p of ['hook', 'backing'] as Part[]) {
          const r = await render(id, p, lite, voice);
          if (r.notes > 0) parts[p] = Math.max(0, pct(r.ms - idle.ms));
        }
        out.push({ style: `${id} (${way} voice, ${singer})`, seconds: Math.round(whole.seconds * 10) / 10, whole: pct(whole.ms), idle: pct(idle.ms), parts });
        say(`${FAMILIES[id]!.name}, the ${way} voice: the whole ${pct(whole.ms)}%; the lead ${parts.hook ?? '-'}%, the backing ${parts.backing ?? '-'}%`);
      }
  } finally {
    Object.assign(voiceSource, { next: was.next });
    Object.assign(voiceTone, { clean: was.clean, open: was.open, home: was.home });
  }
  return out;
}
