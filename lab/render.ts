// Offline render of a proof loop with given options, mastered to −14 LUFS so variants can be compared at equal
// loudness (a louder version always sounds "better", which would spoil a listening test).

import { loadSampleSet, type SampleSet } from '../src/sound/instruments/sampler.ts';
import { master, STREAMING, type MasterReport } from '../src/sound/master/master.ts';
import { loopInfo, proofLoop, type LoopOptions, type Part } from './proof-loop.ts';
import { buildSession, requiredSets, resolveSound, type SetName, type SoundOptions } from './proof-session.ts';

export const SAMPLE_RATE = 48000;
/** The loop starts this far into the render. */
export const LEAD_IN = 0.05;

export interface Variant {
  loop?: Partial<LoopOptions>;
  sound?: Partial<SoundOptions>;
}

/** Load every recorded set a variant needs. */
export async function loadSets(variant: Variant): Promise<Partial<Record<SetName, SampleSet>>> {
  const style = variant.loop?.style ?? 'house';
  const names = requiredSets(resolveSound(style, variant.sound), style);
  const sets = await Promise.all(names.map((n) => loadSampleSet(`/sounds/${n}`)));
  return Object.fromEntries(names.map((n, i) => [n, sets[i]!]));
}

/** Render unmastered: the raw mix, or one part alone. */
export async function renderRaw(variant: Variant, loops = 2, solo: Part | null = null): Promise<Float32Array[]> {
  const style = variant.loop?.style ?? 'house';
  const length = loopInfo(variant.loop).seconds;
  const seconds = LEAD_IN + length * loops + 2.5;
  const offline = new OfflineAudioContext(2, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const sets = await loadSets(variant);
  const session = buildSession(offline, offline.destination, { realtime: false, style, sound: variant.sound, sets, solo });
  const events = proofLoop(variant.loop).sort((a, b) => a.time - b.time);
  for (let loop = 0; loop < loops; loop++) {
    for (const e of events) session.play(e, LEAD_IN + loop * length);
  }
  const buffer = await offline.startRendering();
  return [buffer.getChannelData(0), buffer.getChannelData(1)];
}

export async function renderVariant(variant: Variant, loops = 2): Promise<{ channels: Float32Array[]; report: MasterReport }> {
  const raw = await renderRaw(variant, loops);
  const { output, report } = master(raw, SAMPLE_RATE, STREAMING);
  return { channels: output, report };
}
