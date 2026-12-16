import type { ModelledName } from '../src/sound/instruments/modelled.ts';
// The lab's proof loops played through the app's sound session (src/sound/session.ts).

import { buildSession as buildSoundSession, type Session as SoundSession, type SetName, type SoundOptions } from '../src/sound/session.ts';
import type { SampleSet } from '../src/sound/instruments/sampler.ts';
import { eventTime, loopInfo, type LoopEvent, type Part, type Style } from './proof-loop.ts';

export {
  DEFAULT_SOUND, HOUSE_HOOK_FADER, mixSettings, PARTS, PIANO_LEVELS, prepareSessions, RECORDED_TRIM, requiredSets, resolveSound, STYLE_SOUND,
} from '../src/sound/session.ts';
export type { SetName, SoundOptions } from '../src/sound/session.ts';

export interface Session extends SoundSession {
  /** Play a proof-loop event, whose time is relative to the loop's start. */
  play(event: LoopEvent, loopStart: number, where?: { tick: number; bar: number; phrase?: number; kind?: string; root?: number }): void;
}

export function buildSession(
  ctx: BaseAudioContext,
  destination: AudioNode,
  options: {
    realtime: boolean;
    style?: Style;
    solo?: Part | null;
    sound?: Partial<SoundOptions>;
    sets?: Partial<Record<SetName, SampleSet>>;
    bpm?: number;
    variation?: number;
    seed?: number;
    models?: Partial<Record<ModelledName, unknown>> & { voice?: { f: unknown; m: unknown } };
    lite?: boolean;
  },
): Session {
  const style = options.style ?? 'house';
  const bpm = options.bpm ?? loopInfo({ style }).bpm;
  const session = buildSoundSession(ctx, destination, { ...options, style, bpm });
  const sixteenth = 60 / bpm / 4;
  return {
    ...session,
    play(event, loopStart, where) {
      const time = loopStart + eventTime(event);
      session.playNote(event.part, {
        ...(event.front ? { front: event.front } : {}),
        time,
        pitch: event.pitch,
        velocity: event.velocity,
        duration: event.length * sixteenth * 0.95,
        detune: event.detune,
        sing: event.sing,
        // Variation follows the event's place in the loop, as before.
        vary: session.variationAt(event.part, eventTime(event)),
      }, where);
    },
  };
}
