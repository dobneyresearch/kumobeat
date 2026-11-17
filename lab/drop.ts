// Build and drop (step 0.8). The Euro house loop's groove section plays until the button is held; holding builds
// (filter and riser at once, then a speeding clap roll as the kick and bass fall away); releasing drops on the next
// bar line after a half-beat of silence, into the full section with the hook, a crash and a sub boom.
// ?auto=1 holds and releases by script and checks the drop's timing (for the browser check).

import { BAR, BEAT, BUILD_BARS, buildKeeps, buildProgress, buildStartTick, buildStep, dropTick, phaseAt, SIXTEENTH, type Phase } from '../src/engine/build-drop.ts';
import { Scheduler } from '../src/engine/scheduler.ts';
import { workerTimer } from '../src/engine/timers.ts';
import { TempoMap } from '../src/core/time.ts';
import { loadSampleSet, Sampler } from '../src/sound/instruments/sampler.ts';
import { noiseBuffer } from '../src/sound/instruments/types.ts';
import { loopInfo, proofLoop, type LoopEvent } from './proof-loop.ts';
import { buildSession, type Session } from './proof-session.ts';
import { loadSets } from './render.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const GAP = BEAT / 2;
const info = loopInfo();
const events = proofLoop();
const byStep = new Map<string, LoopEvent[]>();
for (const e of events) {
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
  session: Session;
  sweep: BiquadFilterNode;
  gap: GainNode;
  stop(): void;
}

let engine: Engine | null = null;
let buildStart: number | null = null;
let drop: number | null = null;
let dropBar0 = 0;
let holdTime = 0;
let riser: { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
/** Every action handed to the audio clock, for the automated check. */
const log: { tick: number; time: number; kind: string }[] = [];

async function start(): Promise<void> {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  await ctx.resume();
  const sets = await loadSets({ sound: { drums: 'recorded' } });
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
  const hit = (part: LoopEvent['part'], pitch: number, velocity: number, time: number) =>
    session.play({ bar: 0, step: 0, part, pitch, velocity, length: 1, time: 0 }, time);

  const timer = workerTimer();
  const scheduler = new Scheduler<Action>({
    now: () => ctx.currentTime,
    tempo: TempoMap.constant(info.bpm),
    lookahead: 0.25,
    interval: 0.025,
    source: (from, to) => {
      const out: Action[] = [];
      for (let tick = Math.ceil(from / SIXTEENTH) * SIXTEENTH; tick < to; tick += SIXTEENTH) {
        const bar = Math.floor(tick / BAR);
        const step = (tick % BAR) / SIXTEENTH;
        const phase: Phase = phaseAt(tick, buildStart, drop, GAP);
        if (phase === 'groove') {
          // A two-bar intro (kick, hats, shaker, bass), then bars 3–4 of the loop, which add the clap and keys.
          const loopBar = bar < 2 ? bar : 2 + (bar % 2);
          out.push({ tick, kind: bar < 2 ? 'intro' : 'groove', run: (t) => playLoopStep(loopBar, step, t) });
        } else if (phase === 'build') {
          const start = buildStart!;
          // The groove thins out a layer at a time (its own clap gives way to the roll); the keys stay to the end.
          const keeps = buildKeeps(buildProgress(tick, start));
          out.push({ tick, kind: 'build-groove', run: (t) => playLoopStep(2 + (bar % 2), step, t, (e) => keeps.has(e.part)) });
          if (keeps.has('kick') && step % 4 === 0) out.push({ tick, kind: 'build-kick', run: () => undefined });
          for (const h of buildStep(tick, start)) {
            const offset = h.tick - tick;
            out.push({ tick, kind: 'build-clap', run: (t) => hit('clap', 39, h.velocity, t + offset * (info.sixteenth / SIXTEENTH)) });
          }
        } else if (phase === 'drop') {
          const loopBar = 4 + ((((bar - dropBar0) % 4) + 4) % 4);
          if (tick === drop) {
            out.push({ tick, kind: 'impact', run: (t) => impact(ctx, crash, gap, t) });
          }
          out.push({ tick, kind: 'drop', run: (t) => playLoopStep(loopBar, step, t) });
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
    session,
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

/** Hold: the filter and riser start now; the arrangement changes from the first 16th not yet handed over. */
function beginBuild(): void {
  if (!engine || buildStart !== null) return;
  const { ctx, scheduler, sweep, gap } = engine;
  const now = ctx.currentTime;
  holdTime = now;
  drop = null;
  buildStart = buildStartTick(scheduler.scheduledThrough);
  const barSeconds = (60 / info.bpm) * 4;
  const span = BUILD_BARS * barSeconds;
  sweep.frequency.cancelScheduledValues(now);
  sweep.frequency.setValueAtTime(Math.max(20, sweep.frequency.value), now);
  sweep.frequency.exponentialRampToValueAtTime(900, now + span);
  gap.gain.cancelScheduledValues(now);
  gap.gain.setValueAtTime(1, now);

  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 2.5;
  filter.frequency.setValueAtTime(400, now);
  filter.frequency.exponentialRampToValueAtTime(7000, now + span);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + span);
  source.connect(filter).connect(gain).connect(gap);
  source.start(now);
  riser = { source, gain, filter };
  $('#hold').classList.add('held');
}

/** Release: the drop lands on the next bar line still open, after a half-beat gap. */
function release(): void {
  if (!engine || buildStart === null) return;
  const { scheduler, sweep, gap } = engine;
  drop = dropTick(scheduler.scheduledThrough, GAP);
  dropBar0 = Math.floor(drop / BAR);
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
  const waited = dropTime - engine.ctx.currentTime;
  const builtBars = (engine.ctx.currentTime - holdTime) / ((60 / info.bpm) * 4);
  $('#log').textContent = `Built for ${builtBars.toFixed(1)} bars. The drop lands on bar ${dropBar0 + 1}, ${(waited / (60 / info.bpm)).toFixed(1)} beats after you let go.`;
  buildStart = null;
  $('#hold').classList.remove('held');
}

function draw(): void {
  if (!engine) return;
  const { ctx, scheduler } = engine;
  const heard = ctx.currentTime - (ctx.outputLatency || 0);
  const tick = scheduler.positionTicks(heard);
  const phase = phaseAt(tick, buildStart, drop, GAP);
  const bar = Math.max(1, Math.floor(tick / BAR) + 1);
  let label: string;
  if (phase === 'groove') label = tick < 2 * BAR ? 'Intro: drums and bass' : 'Groove: clap and piano join';
  else if (phase === 'build') {
    const p = buildProgress(tick, buildStart!);
    label =
      p < 0.25
        ? 'Build: the clap roll starts'
        : p < 0.5
          ? 'Build: bass and shaker leave; the roll speeds up'
          : p < 1
            ? 'Build: drums leave; only piano, roll and riser'
            : 'Build at full height: let go to drop';
  } else label = phase === 'gap' ? 'Silence…' : 'Drop! The full track and the melody';
  $('#phase').textContent = `${label} · bar ${bar}`;
  $('#meter').style.width = `${buildStart !== null ? buildProgress(tick, buildStart) * 100 : 0}%`;
  requestAnimationFrame(draw);
}

/** Play an example: intro, groove, a full four-bar build, and the drop, by itself. */
async function demo(): Promise<void> {
  if (engine) {
    engine.stop();
    engine = null;
  }
  buildStart = null;
  drop = null;
  await start();
  holdButton.disabled = false;
  $<HTMLButtonElement>('#play').textContent = 'Stop';
  const barSeconds = (60 / info.bpm) * 4;
  const waitForBar = async (bar: number) => {
    while (engine && engine.scheduler.positionTicks() < bar * BAR - BEAT / 2) await new Promise((r) => setTimeout(r, 20));
  };
  await waitForBar(6);
  beginBuild();
  await new Promise((r) => setTimeout(r, BUILD_BARS * barSeconds * 1000));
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
    buildStart = null;
    drop = null;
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

// Automated check: play, hold for about two bars, release, and confirm the drop's timing from what was scheduled.
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    try {
      await start();
      await sleep(4500);
      beginBuild();
      const started = buildStart!;
      // Hold past halfway, so the layers leaving can be checked.
      await sleep(6000);
      const releasedAt = engine!.ctx.currentTime;
      const releasedThrough = engine!.scheduler.scheduledThrough;
      release();
      const d = drop!;
      await sleep(engine!.scheduler.timeOf(d) - engine!.ctx.currentTime > 0 ? (engine!.scheduler.timeOf(d) - engine!.ctx.currentTime) * 1000 + 2500 : 2500);
      const barSeconds = (60 / info.bpm) * 4;
      const dropTime = engine!.scheduler.timeOf(d);
      results.push({ name: 'The drop lands on a downbeat', ok: d % BAR === 0, detail: `tick ${d}, bar ${d / BAR + 1}` });
      results.push({ name: 'The drop comes within a bar of letting go', ok: dropTime - releasedAt <= barSeconds + 0.3 && d > releasedThrough, detail: `${(dropTime - releasedAt).toFixed(2)} s after release; a bar is ${barSeconds.toFixed(2)} s` });
      const inGap = log.filter((a) => a.tick >= d - GAP && a.tick < d);
      results.push({ name: 'Nothing is scheduled in the gap', ok: inGap.length === 0, detail: `${inGap.length} actions in the half-beat before the drop` });
      const impactAt = log.find((a) => a.kind === 'impact');
      results.push({ name: 'The impact plays exactly on the drop', ok: !!impactAt && Math.abs(impactAt.time - dropTime) < 0.0005, detail: impactAt ? `${((impactAt.time - dropTime) * 1000).toFixed(2)} ms from the downbeat` : 'missing' });
      const rolls = log.filter((a) => a.kind === 'build-clap').length;
      const buildKicks = log.filter((a) => a.kind === 'build-kick' && a.tick >= started + (BUILD_BARS * BAR) / 2).length;
      const earlyKicks = log.filter((a) => a.kind === 'build-kick' && a.tick < started + (BUILD_BARS * BAR) / 2).length;
      results.push({ name: 'The build starts on a beat', ok: started % BEAT === 0, detail: `tick ${started}` });
      results.push({ name: 'The build rolls; the kick plays early on and stops halfway', ok: rolls >= 20 && earlyKicks > 0 && buildKicks === 0, detail: `${rolls} roll hits; ${earlyKicks} kicks before halfway, ${buildKicks} after` });
      const after = log.filter((a) => a.kind === 'drop' && a.tick >= d).length;
      results.push({ name: 'The full section plays after the drop', ok: after >= 16, detail: `${after} steps` });
    } catch (e) {
      results.push({ name: 'build and drop check completed', ok: false, detail: String(e) });
    }
    (engine as Engine | null)?.stop();
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
