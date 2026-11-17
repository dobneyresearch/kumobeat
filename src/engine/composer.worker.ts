// The composer worker: composes bars on request, off the main thread, and reports how long each took.

import { composeBar } from './dummy-composer.ts';

interface Request {
  seed: number;
  bar: number;
  /** For stress tests: compose this many times over and keep the last result. */
  work?: number;
}

let voicing: number[] | null = null;
let lastBar = -1;

self.onmessage = (e: MessageEvent<Request>) => {
  const { seed, bar, work = 1 } = e.data;
  if (bar !== lastBar + 1) voicing = null;
  const t0 = performance.now();
  let result = composeBar(seed, bar, voicing);
  for (let i = 1; i < work; i++) result = composeBar(seed + i, bar, voicing);
  const ms = performance.now() - t0;
  voicing = result.voicing;
  lastBar = bar;
  self.postMessage({ bar, events: result.events, ms });
};
