// The step 0.1 click track: one event per beat, accented on the first beat of each bar.

import { PPQ, ticksPerBar } from '../core/time.ts';
import type { EventSource, TimedEvent } from './scheduler.ts';

export interface ClickEvent extends TimedEvent {
  accent: boolean;
}

export function clickSource(meter: readonly [number, number] = [4, 4]): EventSource<ClickEvent> {
  const perBeat = (PPQ * 4) / meter[1];
  const perBar = ticksPerBar(meter);
  return (fromTick, toTick) => {
    const events: ClickEvent[] = [];
    for (let t = Math.ceil(fromTick / perBeat) * perBeat; t < toTick; t += perBeat) {
      events.push({ tick: t, accent: t % perBar === 0 });
    }
    return events;
  };
}
