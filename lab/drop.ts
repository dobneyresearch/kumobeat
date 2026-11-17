// Build and drop (step 0.8). The user gives the intent; the system makes it musical.
//   Press: the build begins on the next bar line (counted down on screen), whenever the press comes.
//   Tap (let go before the build begins): a whole four-bar build, and the drop lands at its height by itself.
//   Hold: the build thins the groove a layer per bar while a roll speeds up and a filter and riser rise;
//         letting go drops on the next beat (or bar), counted down, after a short silence.
// After a drop on a beat, that beat becomes bar 1: the bar grid restarts from the drop.
// ?auto=1 holds and releases, then taps, by script, and checks the timing (for the browser check).

import {
  autoDropTick, BAR, BEAT, BUILD_BARS, buildKeeps, buildProgress, buildStartTick, buildStep, dropTick, phaseAt,
  SIXTEENTH, TAP_BARS, type DropOn, type Phase,
} from '../src/engine/build-drop.ts';
import { Scheduler } from '../src/engine/scheduler.ts';
import { workerTimer } from '../src/engine/timers.ts';
import { TempoMap } from '../src/core/time.ts';
import { loadSampleSet, Sampler } from '../src/sound/instruments/sampler.ts';
import { noiseBuffer } from '../src/sound/instruments/types.ts';
import { loopInfo, proofLoop, type LoopEvent } from './proof-loop.ts';
import { drawTimeline } from '../src/ui/timeline.ts';
import { buildSession } from './proof-session.ts';
import { loadSets } from './render.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const GAP = BEAT / 2;
const info = loopInfo();
const barSeconds = (60 / info.bpm) * 4;
const byStep = new Map<string, LoopEvent[]>();
for (const e of proofLoop()) {
  const key = `${e.bar}/${e.step}`;
  byStep.set(key, [...(byStep.get(key) ?? []), e]);
}

interface Action {
  tick: number;
  kind: string;
  run: (time: number) => void;
}

interface Engine {
  ctx: AudioContext;
  scheduler: Scheduler<Action>;
  sweep: BiquadFilterNode;
  gap: GainNode;
  stop(): void;
}

let engine: Engine | null = null;
/** Where bar 1 currently begins: 0 at the start, then each drop. */
let barOrigin = 0;
/** Where the current build begins. It stays set after letting go, until the next build, so the build plays on. */
let buildStart: number | null = null;
/** How many bars the current build takes to reach full height. */
let buildBars = BUILD_BARS;
/** Whether the button has been let go for the current build. */
let released = false;
let drop: number | null = null;
let auto = false;
let riser: { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
/** Every action handed to the audio clock, for the automated check. */
const log: { tick: number; time: number; kind: string }[] = [];

const dropOn = (): DropOn => (document.querySelector<HTMLInputElement>('input[name="dropOn"]:checked')?.value as DropOn) ?? 'beat';

async function start(): Promise<void> {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  await ctx.resume();
  const sets = await loadSets({});
  const drumkit = await loadSampleSet('/sounds/drumkit');
  // Signal path: mix → build filter → gap gain → speakers. The build filter thins everything from the bottom up.
  const sweep = ctx.createBiquadFilter();
  sweep.type = 'highpass';
  sweep.frequency.value = 20;
  sweep.Q.value = 0.9;
  const gap = ctx.createGain();
  sweep.connect(gap).connect(ctx.destination);
  const session = buildSession(ctx, sweep, { realtime: true, style: 'house', sets });
  const crash = new Sampler(ctx, drumkit);
  const crashGain = ctx.createGain();
  crashGain.gain.value = 0.5;
  crash.output.connect(crashGain).connect(gap);

  const playLoopStep = (loopBar: number, step: number, time: number, only?: (e: LoopEvent) => boolean) => {
    const loopStart = time - (loopBar * 16 + step) * info.sixteenth;
    for (const e of byStep.get(`${loopBar}/${step}`) ?? []) if (!only || only(e)) session.play(e, loopStart);
  };
  const clap = (velocity: number, time: number) =>
    session.play({ bar: 0, step: 0, part: 'clap', pitch: 39, velocity, length: 1, time: 0 }, time);

  barOrigin = 0;
  buildStart = null;
  released = false;
  drop = null;
  const timer = workerTimer();
  const scheduler = new Scheduler<Action>({
    now: () => ctx.currentTime,
    tempo: TempoMap.constant(info.bpm),
    lookahead: 0.25,
    interval: 0.025,
    source: (from, to) => {
      const out: Action[] = [];
      for (let tick = Math.ceil(from / SIXTEENTH) * SIXTEENTH; tick < to; tick += SIXTEENTH) {
        const phase: Phase = phaseAt(tick, buildStart, drop, GAP);
        // Drops restart the bar count, so bars are counted from the latest drop that has happened.
        const origin = drop !== null && tick >= drop ? drop : barOrigin;
        const rel = tick - origin;
        const bar = Math.floor(rel / BAR);
        const step = (rel % BAR) / SIXTEENTH;
        if (phase === 'groove') {
          // A two-bar intro (kick, hats, shaker, bass), then bars 3–4 of the loop, which add the clap and keys.
          const first = origin === 0;
          const loopBar = first && bar < 2 ? bar : 2 + (bar % 2);
          out.push({ tick, kind: first && bar < 2 ? 'intro' : 'groove', run: (t) => playLoopStep(loopBar, step, t) });
        } else if (phase === 'build') {
          const s = buildStart!;
          // The groove thins out a layer per bar (its own clap gives way to the roll); the keys stay to the end.
          const keeps = buildKeeps(buildProgress(tick, s, buildBars));
          const source = drop === null && origin !== 0 ? 4 + (bar % 4) : 2 + (bar % 2);
          out.push({ tick, kind: 'build-groove', run: (t) => playLoopStep(source, step, t, (e) => keeps.has(e.part) && e.part !== 'clap') });
          if (keeps.has('kick') && step % 4 === 0) out.push({ tick, kind: 'build-kick', run: () => undefined });
          for (const h of buildStep(tick - s, 0, buildBars)) {
            const offset = h.tick - (tick - s);
            out.push({ tick, kind: 'build-clap', run: (t) => clap(h.velocity, t + offset * (info.sixteenth / SIXTEENTH)) });
          }
        } else if (phase === 'drop') {
          if (tick === drop) out.push({ tick, kind: 'impact', run: (t) => impact(ctx, crash, gap, t) });
          out.push({ tick, kind: 'drop', run: (t) => playLoopStep(4 + (bar % 4), step, t) });
        }
      }
      return out;
    },
    play: (action, time) => {
      log.push({ tick: action.tick, time, kind: action.kind });
      action.run(time);
    },
    setTimer: (fn, ms) => {
      timer.start(fn, ms);
      return timer;
    },
    clearTimer: () => timer.stop(),
  });
  scheduler.start(ctx.currentTime + 0.15);
  engine = {
    ctx,
    scheduler,
    sweep,
    gap,
    stop() {
      scheduler.stop();
      timer.dispose();
      void ctx.close();
    },
  };
  requestAnimationFrame(draw);
}

/** The drop's first beat: a crash, a kick and a falling sub boom. */
function impact(ctx: AudioContext, crash: Sampler, out: AudioNode, t: number): void {
  crash.play({ time: t, pitch: 49, velocity: 1, duration: 2 });
  const sub = ctx.createOscillator();
  sub.frequency.setValueAtTime(70, t);
  sub.frequency.exponentialRampToValueAtTime(32, t + 1.4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  sub.connect(g).connect(out);
  sub.start(t);
  sub.stop(t + 1.7);
}

/** Press: the build is set to begin on the next bar line, with the filter and riser starting there too. */
function beginBuild(): void {
  if (!engine || (buildStart !== null && !released)) return;
  const { ctx, scheduler, sweep, gap } = engine;
  // A new build after a drop counts its bars from that drop.
  if (drop !== null) {
    if (scheduler.scheduledThrough < drop) return; // the last drop hasn't happened yet
    barOrigin = drop;
    drop = null;
  }
  auto = false;
  released = false;
  buildBars = BUILD_BARS;
  buildStart = barOrigin + buildStartTick(scheduler.scheduledThrough - barOrigin);
  scheduleRamps(buildStart, BUILD_BARS, true);
  $('#hold').classList.add('held');
}

/**
 * The filter sweep and riser for a build. The riser starts quietly at once, so a press is heard straight away;
 * everything else starts on the build's bar line.
 */
function scheduleRamps(from: number, bars: number, fresh: boolean): void {
  const { ctx, scheduler, sweep, gap } = engine!;
  const now = ctx.currentTime;
  const t = scheduler.timeOf(from);
  const span = bars * barSeconds;
  sweep.frequency.cancelScheduledValues(now);
  sweep.frequency.setValueAtTime(20, Math.max(now, t));
  sweep.frequency.exponentialRampToValueAtTime(900, t + span);
  if (fresh) {
    gap.gain.cancelScheduledValues(now);
    gap.gain.setValueAtTime(1, now);
  }
  if (riser && fresh) {
    riser.source.stop();
    riser = null;
  }
  if (riser) {
    riser.gain.gain.cancelScheduledValues(now);
    riser.gain.gain.setValueAtTime(Math.max(0.0001, riser.gain.gain.value), now);
    riser.gain.gain.exponentialRampToValueAtTime(0.22, t + span);
    riser.filter.frequency.cancelScheduledValues(now);
    riser.filter.frequency.setValueAtTime(Math.max(400, riser.filter.frequency.value), now);
    riser.filter.frequency.exponentialRampToValueAtTime(7000, t + span);
    return;
  }
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 2.5;
  filter.frequency.setValueAtTime(400, now);
  filter.frequency.exponentialRampToValueAtTime(700, t);
  filter.frequency.exponentialRampToValueAtTime(7000, t + span);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.02, Math.max(now + 0.05, t));
  gain.gain.exponentialRampToValueAtTime(0.22, t + span);
  source.connect(filter).connect(gain).connect(gap);
  source.start(now);
  riser = { source, gain, filter };
}

/**
 * Let go. A tap (the build hasn't begun yet) asks for the whole build, and the drop lands at its height.
 * Otherwise the drop lands on the next beat or bar line, after a short silence.
 */
function release(): void {
  if (!engine || buildStart === null || released) return;
  const { ctx, scheduler, sweep, gap } = engine;
  released = true;
  auto = ctx.currentTime < scheduler.timeOf(buildStart);
  if (auto) {
    buildBars = TAP_BARS;
    scheduleRamps(buildStart, TAP_BARS, false);
    drop = autoDropTick(buildStart, TAP_BARS);
  } else {
    const rel = dropTick(scheduler.scheduledThrough - buildStart, GAP, dropOn());
    drop = buildStart + rel;
  }
  const gapTime = scheduler.timeOf(drop - GAP);
  const dropTime = scheduler.timeOf(drop);
  gap.gain.setTargetAtTime(0, gapTime, 0.004);
  gap.gain.setValueAtTime(1, dropTime);
  // The filter resets inside the silent gap, so its jump is never heard.
  sweep.frequency.cancelScheduledValues(gapTime);
  sweep.frequency.setValueAtTime(20, gapTime + 0.02);
  if (riser) {
    riser.gain.gain.cancelScheduledValues(gapTime);
    riser.gain.gain.setTargetAtTime(0, gapTime, 0.004);
    riser.source.stop(dropTime);
    riser = null;
  }
  $('#log').textContent = auto
    ? 'A tap: a quick two-bar build, and the drop lands when it reaches full height.'
    : `The drop lands ${((dropTime - ctx.currentTime) / (60 / info.bpm)).toFixed(1)} beats after you let go.`;
  $('#hold').classList.remove('held');
}

function draw(): void {
  if (!engine) return;
  const { ctx, scheduler } = engine;
  const heard = ctx.currentTime - (ctx.outputLatency || 0);
  const tick = scheduler.positionTicks(heard);
  const phaseOf = (t: number) => phaseAt(t, buildStart, drop, GAP);
  const phase = phaseOf(tick);
  const beatsTo = (target: number) => Math.max(1, Math.ceil((target - tick) / BEAT));
  let label: string;
  if (buildStart !== null && tick < buildStart) label = `Build starts in ${beatsTo(buildStart)}…`;
  else if (phase === 'groove') label = tick < 2 * BAR && barOrigin === 0 ? 'Intro: drums and bass' : 'Groove: clap and piano join';
  else if (phase === 'build') {
    const p = buildProgress(tick, buildStart!, buildBars);
    const stage =
      p < 0.25
        ? 'Build: the clap roll starts'
        : p < 0.5
          ? 'Build: bass and shaker leave; the roll speeds up'
          : p < 1
            ? 'Build: drums leave; only piano, roll and riser'
            : 'Build at full height: let go to drop';
    label = drop !== null ? `Drop in ${beatsTo(drop)}… · ${stage}` : stage;
  } else label = phase === 'gap' ? 'Silence…' : 'Drop! The full track and the melody';
  $('#phase').textContent = label;
  $('#meter').style.width = `${phase === 'build' ? buildProgress(tick, buildStart!, buildBars) * 100 : 0}%`;
  drawTimeline($<HTMLCanvasElement>('#timeline'), {
    tick,
    phaseAt: phaseOf,
    progressAt: (t) => (buildStart === null ? 0 : buildProgress(t, buildStart, buildBars)),
    originAt: (t) => (drop !== null && t >= drop ? drop : barOrigin),
    isIntro: (t) => barOrigin === 0 && t < 2 * BAR,
    buildStart,
    drop,
  });
  requestAnimationFrame(draw);
}

/** Play an example: intro and groove, then a tap, which builds and drops by itself. */
async function demo(): Promise<void> {
  if (engine) {
    engine.stop();
    engine = null;
  }
  await start();
  holdButton.disabled = false;
  $<HTMLButtonElement>('#play').textContent = 'Stop';
  const current = () => engine as Engine | null;
  while (current() && current()!.scheduler.positionTicks() < 5 * BAR) await new Promise((r) => setTimeout(r, 20));
  beginBuild();
  release();
}

const holdButton = $<HTMLButtonElement>('#hold');
$<HTMLButtonElement>('#demo').addEventListener('click', () => void demo());
holdButton.addEventListener('pointerdown', (e) => {
  holdButton.setPointerCapture(e.pointerId);
  beginBuild();
});
holdButton.addEventListener('pointerup', release);
holdButton.addEventListener('pointercancel', release);
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat && engine) {
    e.preventDefault();
    beginBuild();
  }
});
document.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && engine) {
    e.preventDefault();
    release();
  }
});

$<HTMLButtonElement>('#play').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  if (engine) {
    engine.stop();
    engine = null;
    button.textContent = 'Start';
    holdButton.disabled = true;
    $('#phase').textContent = 'Stopped';
    return;
  }
  button.disabled = true;
  await start();
  button.disabled = false;
  button.textContent = 'Stop';
  holdButton.disabled = false;
});

// Automated check: a hold-and-release (drop on the beat), then a tap (automatic build and drop).
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const eng = () => engine!;
    // Pictures of the timeline at key moments, for checking it by eye.
    const snap = async (name: string) => {
      const blob = await new Promise<Blob | null>((r) => $<HTMLCanvasElement>('#timeline').toBlob(r, 'image/png'));
      if (blob) await fetch(`http://127.0.0.1:${port}/file/${name}.png`, { method: 'POST', body: blob, mode: 'no-cors' });
    };
    try {
      await start();
      await sleep(4300);
      await snap('timeline-1-groove');
      beginBuild();
      const started = buildStart!;
      await sleep(300);
      await snap('timeline-2-pressed');
      await sleep(4200);
      await snap('timeline-3-building');
      await sleep(2500);
      const releasedAt = eng().ctx.currentTime;
      release();
      const d1 = drop!;
      const drop1Time = eng().scheduler.timeOf(d1);
      await sleep((drop1Time - eng().ctx.currentTime) * 1000 + 3000);
      results.push({ name: 'The build starts on a bar line', ok: started % BAR === 0, detail: `bar ${started / BAR + 1}` });
      results.push({ name: 'Letting go drops on the next beat, within a beat and a half', ok: d1 % BEAT === 0 && drop1Time - releasedAt <= (1.5 * 60) / info.bpm + 0.3, detail: `${(drop1Time - releasedAt).toFixed(2)} s after letting go` });
      const inGap = log.filter((a) => a.tick >= d1 - GAP && a.tick < d1);
      results.push({ name: 'Nothing is scheduled in the gap', ok: inGap.length === 0, detail: `${inGap.length} actions` });
      const impact1 = log.find((a) => a.kind === 'impact' && a.tick === d1);
      results.push({ name: 'The impact plays exactly on the drop', ok: !!impact1 && Math.abs(impact1.time - drop1Time) < 0.0005, detail: impact1 ? `${((impact1.time - drop1Time) * 1000).toFixed(2)} ms` : 'missing' });
      const half = started + (BUILD_BARS * BAR) / 2;
      const early = log.filter((a) => a.kind === 'build-kick' && a.tick >= started && a.tick < half).length;
      const late = log.filter((a) => a.kind === 'build-kick' && a.tick >= half && a.tick < d1).length;
      results.push({ name: 'Layers leave: the kick plays early in the build and stops halfway', ok: early > 0 && late === 0, detail: `${early} before halfway, ${late} after` });
      // The drop's beat becomes bar 1: its first step plays the start of the drop section.
      const firstDrop = log.find((a) => a.kind === 'drop' && a.tick === d1);
      results.push({ name: 'The drop restarts the bar count', ok: !!firstDrop, detail: `drop at tick ${d1}` });
      const grooveInBuild = log.filter((a) => a.kind === 'groove' && a.tick >= started && a.tick < d1).length;
      results.push({ name: 'Held build: the build plays right up to the gap (no groove returns)', ok: grooveInBuild === 0, detail: `${grooveInBuild} groove steps inside the build` });

      // A tap: the whole build, then the drop at its height, on a bar line counted from the last drop.
      beginBuild();
      release();
      const tapStart = buildStart!;
      await sleep(300);
      await snap('timeline-4-tapped');
      const d2 = drop!;
      results.push({ name: 'A tap starts the build on a bar line (counted from the last drop)', ok: (tapStart - d1) % BAR === 0 && tapStart > d1, detail: `${(tapStart - d1) / BAR} bars after the drop` });
      results.push({ name: 'A tap drops by itself after a quick two-bar build', ok: d2 - tapStart === TAP_BARS * BAR, detail: `${(d2 - tapStart) / BAR} bars` });
      await sleep((eng().scheduler.timeOf(d2) - eng().ctx.currentTime) * 1000 + 1500);
      // A two-bar roll is 2 + 4 + 8 + 16 = 30 hits; the half-beat of silence before the drop takes the last 4.
      const tapRolls = log.filter((a) => a.kind === 'build-clap' && a.tick >= tapStart && a.tick < d2).length;
      const tapGroove = log.filter((a) => a.kind === 'groove' && a.tick >= tapStart && a.tick < d2).length;
      const tapImpact = log.some((a) => a.kind === 'impact' && a.tick === d2);
      results.push({ name: 'A tap really builds: roll through every stage, no groove, then the impact', ok: tapRolls === 26 && tapGroove === 0 && tapImpact, detail: `${tapRolls} roll hits, ${tapGroove} groove steps, impact ${tapImpact ? 'on the drop' : 'missing'}` });
    } catch (e) {
      results.push({ name: 'build and drop check completed', ok: false, detail: String(e) });
    }
    (engine as Engine | null)?.stop();
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
