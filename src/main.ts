// Kumobeat app shell: an audio unlock button and a click track (steps 0.1 and 0.2).

import { PPQ, TempoMap, toBarBeat } from './core/time.ts';
import { clickSource, type ClickEvent } from './engine/clicktrack.ts';
import { Scheduler } from './engine/scheduler.ts';
import { workerTimer, type TimerSource } from './engine/timers.ts';
import { playClick } from './sound/click.ts';

const playButton = document.querySelector<HTMLButtonElement>('#play')!;
const bpmInput = document.querySelector<HTMLInputElement>('#bpm')!;
const dots = [...document.querySelectorAll<HTMLElement>('#dots .dot')];
const position = document.querySelector<HTMLOutputElement>('#position')!;
const audioInfo = document.querySelector<HTMLElement>('#audio-info')!;

let ctx: AudioContext | null = null;
let scheduler: Scheduler<ClickEvent> | null = null;
let timer: TimerSource | null = null;
/** Each run plays through its own gain, so Stop can silence sounds already handed to the audio clock. */
let runOutput: GainNode | null = null;
let clicksScheduled = 0;

function readBpm(): number {
  const bpm = Math.round(Number(bpmInput.value));
  return Math.min(180, Math.max(60, Number.isFinite(bpm) ? bpm : 120));
}

/** Browsers only allow audio after a user gesture, so the context is created on the first press. */
async function ensureAudio(): Promise<AudioContext> {
  if (!ctx) ctx = new AudioContext({ latencyHint: 'interactive' });
  if (ctx.state !== 'running') await ctx.resume();
  // Firefox reports baseLatency as 0, so only the output latency is shown.
  const output = ((ctx.outputLatency || 0) * 1000).toFixed(1);
  audioInfo.textContent = `Audio running · ${ctx.sampleRate} Hz · output latency ${output} ms`;
  return ctx;
}

/** Settings from the step 0.2 timing study (docs/feasibility/timing.md). */
const LOOKAHEAD = 0.25;
const INTERVAL = 0.025;

function stopClick(): void {
  scheduler?.stop();
  scheduler = null;
  if (ctx && runOutput) {
    const out = runOutput;
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.005);
    setTimeout(() => out.disconnect(), 100);
  }
  runOutput = null;
}

function startClick(audio: AudioContext): void {
  stopClick();
  timer ??= workerTimer();
  const t = timer;
  const out = audio.createGain();
  out.connect(audio.destination);
  runOutput = out;
  scheduler = new Scheduler<ClickEvent>({
    now: () => audio.currentTime,
    tempo: TempoMap.constant(readBpm()),
    source: clickSource(),
    lookahead: LOOKAHEAD,
    interval: INTERVAL,
    play: (event, time) => {
      playClick(audio, out, time, event.accent);
      clicksScheduled += 1;
    },
    setTimer: (fn, ms) => {
      t.start(fn, ms);
      return t;
    },
    clearTimer: () => t.stop(),
  });
  scheduler.start();
}

async function toggle(): Promise<void> {
  if (scheduler?.running) {
    stopClick();
    playButton.textContent = 'Start';
    playButton.setAttribute('aria-pressed', 'false');
    return;
  }
  const audio = await ensureAudio();
  startClick(audio);
  playButton.textContent = 'Stop';
  playButton.setAttribute('aria-pressed', 'true');
}

playButton.addEventListener('click', () => void toggle());

bpmInput.addEventListener('change', () => {
  bpmInput.value = String(readBpm());
  if (ctx && scheduler?.running) startClick(ctx);
});

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    void toggle();
  }
});

/** Show what is being heard: the clock minus the output latency. */
function draw(): void {
  if (ctx && scheduler?.running) {
    const heard = ctx.currentTime - (ctx.outputLatency || 0);
    const tick = scheduler.positionTicks(heard);
    if (tick >= 0) {
      const { bar, beat } = toBarBeat(tick);
      const inBeat = (tick % PPQ) / PPQ;
      dots.forEach((dot, i) => {
        dot.classList.toggle('on', i === beat - 1 && inBeat < 0.5);
        dot.classList.toggle('downbeat', i === 0);
      });
      position.textContent = `${bar} . ${beat}`;
    }
  } else {
    dots.forEach((dot) => dot.classList.remove('on'));
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

// A small read-only handle for the browser checks.
declare global {
  interface Window {
    kumobeat?: { state: () => { running: boolean; contextState: string; clicksScheduled: number; bpm: number } };
  }
}
window.kumobeat = {
  state: () => ({
    running: scheduler?.running ?? false,
    contextState: ctx?.state ?? 'none',
    clicksScheduled,
    bpm: readBpm(),
  }),
};
