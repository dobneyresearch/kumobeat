// Offline render of the proof loop with given options, mastered to −14 LUFS so variants can be compared at equal
// loudness (a louder version always sounds "better", which would spoil a listening test).

import { master, STREAMING, type MasterReport } from '../src/sound/master/master.ts';
import { LOOP_SECONDS, proofLoop, type LoopOptions } from './proof-loop.ts';
import { buildSession, type SoundOptions } from './proof-session.ts';

export const SAMPLE_RATE = 48000;
/** The loop starts this far into the render. */
export const LEAD_IN = 0.05;

export interface Variant {
  loop?: Partial<LoopOptions>;
  sound?: Partial<SoundOptions>;
}

export async function renderVariant(variant: Variant, loops = 2): Promise<{ channels: Float32Array[]; report: MasterReport }> {
  const seconds = LEAD_IN + LOOP_SECONDS * loops + 2.5;
  const offline = new OfflineAudioContext(2, Math.round(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const session = buildSession(offline, offline.destination, { realtime: false, sound: variant.sound });
  const events = proofLoop(variant.loop).sort((a, b) => a.bar * 16 + a.step - (b.bar * 16 + b.step));
  for (let loop = 0; loop < loops; loop++) {
    for (const e of events) session.play(e, LEAD_IN + loop * LOOP_SECONDS);
  }
  const buffer = await offline.startRendering();
  const { output, report } = master([buffer.getChannelData(0), buffer.getChannelData(1)], SAMPLE_RATE, STREAMING);
  return { channels: output, report };
}
