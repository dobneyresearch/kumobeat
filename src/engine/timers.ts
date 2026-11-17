// Ways to wake the scheduler. Step 0.2 compares them; the scheduler itself doesn't care which is used.

import clockUrl from '../sound/worklets/clock.worklet.ts?worker&url';

export type TimerKind = 'main' | 'worker' | 'worklet';

export interface TimerSource {
  readonly kind: TimerKind;
  start(fn: () => void, ms: number): void;
  stop(): void;
  /** Release the worker or audio node behind the timer. */
  dispose(): void;
}

/** setInterval on the page. Simple, but throttled in background tabs and delayed by page work. */
export function mainTimer(): TimerSource {
  let handle: ReturnType<typeof setInterval> | null = null;
  return {
    kind: 'main',
    start(fn, ms) {
      this.stop();
      handle = setInterval(fn, ms);
    },
    stop() {
      if (handle !== null) clearInterval(handle);
      handle = null;
    },
    dispose() {
      this.stop();
    },
  };
}

const workerSource = `
let h = null;
onmessage = (e) => {
  if (h !== null) clearInterval(h);
  h = e.data.start ? setInterval(() => postMessage(0), e.data.start) : null;
};`;

/** setInterval in a worker, which keeps steady time in background tabs; the scheduling itself still runs on the page. */
export function workerTimer(): TimerSource {
  const worker = new Worker(URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' })));
  let callback: (() => void) | null = null;
  worker.onmessage = () => callback?.();
  return {
    kind: 'worker',
    start(fn, ms) {
      callback = fn;
      worker.postMessage({ start: ms });
    },
    stop() {
      callback = null;
      worker.postMessage({ start: 0 });
    },
    dispose() {
      callback = null;
      worker.terminate();
    },
  };
}

const loadedClock = new WeakMap<BaseAudioContext, Promise<void>>();

/** Ticks posted from the audio thread, so wake-ups follow the audio clock exactly. */
export async function workletTimer(ctx: AudioContext): Promise<TimerSource> {
  if (!loadedClock.has(ctx)) loadedClock.set(ctx, ctx.audioWorklet.addModule(clockUrl));
  await loadedClock.get(ctx);
  const node = new AudioWorkletNode(ctx, 'kumobeat-clock', { numberOfInputs: 0, numberOfOutputs: 1 });
  // A node only runs while connected towards the destination; a silent gain keeps it running.
  const silent = ctx.createGain();
  silent.gain.value = 0;
  node.connect(silent).connect(ctx.destination);
  let callback: (() => void) | null = null;
  node.port.onmessage = () => callback?.();
  return {
    kind: 'worklet',
    start(fn, ms) {
      callback = fn;
      node.port.postMessage({ start: ms });
    },
    stop() {
      callback = null;
      node.port.postMessage({ stop: true });
    },
    dispose() {
      callback = null;
      node.port.postMessage({ stop: true });
      node.disconnect();
      silent.disconnect();
    },
  };
}

export async function createTimer(kind: TimerKind, ctx: AudioContext): Promise<TimerSource> {
  if (kind === 'worker') return workerTimer();
  if (kind === 'worklet') return workletTimer(ctx);
  return mainTimer();
}
