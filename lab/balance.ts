// How loud each group (rhythm, bass, lead, drums) sits in each style's own mix, dB against the whole: measured from a
// chorus of two pieces, for the dials on the front to start from (24 Nov, the author: "the initial settings should
// reflect the different initial settings for the styles"). npm run measure:balance writes src/app/balance.ts.
import { compose } from '../src/compose/compose.ts';
import { PPQ } from '../src/core/time.ts';
import { FAMILIES } from '../src/families/index.ts';
import { hookFor, loadSetsFor, partOf, soundFor } from '../src/app/route.ts';
import { choirOf } from '../src/engine/live.ts';
import { strumDelay } from '../src/sound/instruments/guitar.ts';
import { loudness } from '../src/sound/master/loudness.ts';
import { buildSession, isLearnedOnly, prepareSessions, GROUP_OF, type Group } from '../src/sound/session.ts';

const FS = 48000;
const port = new URLSearchParams(location.search).get('report');

async function render(id: string, seed: number, play: (g: Group | undefined) => boolean): Promise<number> {
  const f = FAMILIES[id]!;
  const c = compose(f, seed);
  // (A piece that builds throughout, by its last statement.)
  const full = c.sketch.sections.filter((x) => x.kind === 'drop' || x.template === 'hook');
  const s = (f.fixedForm ? full[full.length - 1] : full[0]) ?? c.sketch.sections[1]!;
  const bars = Math.min(8, s.bars);
  const tick = 60 / c.sketch.bpm / PPQ;
  const ctx = new OfflineAudioContext(2, Math.round((bars * 4 * PPQ * tick + 1) * FS), FS);
  await prepareSessions(ctx);
  const { style, sound } = soundFor(f, {}, seed);
  const session = buildSession(ctx, ctx.destination, { realtime: true, style, sound, sets: await loadSetsFor(style, sound), bpm: c.sketch.bpm, seed, variation: 0.7 });
  let n = 0;
  for (let b = s.startBar; b < s.startBar + bars; b++) {
    const at = b * 4 * PPQ;
    session.setColour({ bright: c.intent.at(at, 'mood'), energy: c.intent.at(at, 'energy'), warmth: c.intent.at(at, 'warmth'), space: c.intent.at(at, 'space'), grit: c.intent.at(at, 'grit') }, (b - s.startBar) * 4 * PPQ * tick);
    for (const e of c.bar(b)) {
      const t = partOf(e, style, f.palette.chords === 'pad');
      if (!t || !play(GROUP_OF[t.part])) continue;
      n++;
      session.playNote(t.part, { time: 0.2 + (e.tick - s.startBar * 4 * PPQ) * tick + (e.stroke ? strumDelay(e.stroke) : 0), pitch: t.pitch, velocity: e.velocity, duration: e.length * tick * 0.95, sing: e.sing, ...(e.stroke ? { stroke: e.stroke } : {}), ...(e.front ? { front: e.front } : {}), ...choirOf(e) }, { tick: e.tick, bar: b, phrase: b - s.startBar, kind: s.kind });
    }
  }
  if (!n) return -Infinity;
  const r = await ctx.startRendering();
  return loudness([r.getChannelData(0), r.getChannelData(1)], FS).integrated;
}

void (async () => {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  const data: Record<string, Record<Group, number | null>> = {};
  try {
    for (const id of new URLSearchParams(location.search).get('styles')?.split(',') ?? Object.keys(FAMILIES)) {
      const seeds = Array.from({ length: 30 }, (_, i) => i + 1).filter((x) => !isLearnedOnly(hookFor(FAMILIES[id]!, x))).slice(0, 2);
      const sum: Record<Group, number[]> = { rhythm: [], bass: [], lead: [], drums: [] };
      for (const seed of seeds) {
        const all = await render(id, seed, () => true);
        for (const g of ['rhythm', 'bass', 'drums'] as Group[]) sum[g].push((await render(id, seed, (x) => x === g)) - all);
        // The lead is ridden against the band, so not on its own: what the mix loses without it.
        const without = await render(id, seed, (x) => x !== 'lead');
        const power = 10 ** (all / 10) - (without > -90 ? 10 ** (without / 10) : 0);
        sum.lead.push(power > 10 ** (all / 10) * 0.02 ? 10 * Math.log10(power) - all : -17);
      }
      const mean = (v: number[]) => {
        const ok = v.filter((x) => Number.isFinite(x) && x > -60);
        return ok.length ? Math.round((2 * ok.reduce((a, b) => a + b, 0)) / ok.length) / 2 : null;
      };
      data[id] = { rhythm: mean(sum.rhythm), bass: mean(sum.bass), lead: mean(sum.lead), drums: mean(sum.drums) };
      results.push({ name: id, ok: true, detail: JSON.stringify(data[id]) });
    }
  } catch (e) {
    results.push({ name: 'ran', ok: false, detail: String(e) });
  }
  if (port) await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify({ results, data }), mode: 'no-cors' });
})();
