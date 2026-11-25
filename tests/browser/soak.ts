// The soak (step 22): the real toy in each listening mode (drive, DJ set, album) for a stretch of real time, watching
// for the things that would spoil a long listen: the music stopping or stalling, a gap of silence, the clock falling
// behind, a page error, pieces that never change in a set or an album. Run with `npm run check:soak` (30 minutes:
// ten in each mode; `?minutes=` to change it).

import type { LivePlayer } from '../../src/engine/live.ts';

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
const minutes = Number(params.get('minutes') ?? 30);

interface Toy {
  state: () => { playing: boolean; now: string; mode: string; familyId: string; seed: number };
  player: () => LivePlayer | null;
}

async function soak(): Promise<void> {
  const frame = document.createElement('iframe');
  // (?quality=lite and ?cores=2 are passed on, to soak as a slower device.)
  const asked = new URLSearchParams([...params].filter(([k]) => k === 'quality' || k === 'cores'));
  frame.src = `/index.html${asked.size ? `?${asked}` : ''}`;
  frame.style.width = '1000px';
  frame.style.height = '900px';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow!;
  const toyOf = () => (win as unknown as { kumobeat?: Toy }).kumobeat;
  const errors: string[] = [];
  win.addEventListener('error', (e) => errors.push(String((e as ErrorEvent).message)));
  win.addEventListener('unhandledrejection', (e) => errors.push(String((e as PromiseRejectionEvent).reason)));
  for (let i = 0; i < 200 && !toyOf(); i++) await sleep(50);
  const toy = toyOf()!;
  const doc = win.document;
  doc.querySelector<HTMLButtonElement>('#play')!.click();
  for (let i = 0; i < 200 && !toy.state().playing; i++) await sleep(50);
  // (?style=metal to soak in one style: a style button chosen once playing.)
  const style = params.get('style');
  if (style) {
    doc.querySelector<HTMLButtonElement>(`.turn[data-style="${style}"]`)?.click();
    await sleep(3000);
  }

  // (?modes=album to soak one mode; the time is then all its own.)
  const modes = (params.get('modes')?.split(',') ?? ['drive', 'set', 'album']) as ('drive' | 'set' | 'album')[];
  for (const mode of modes) {
    doc.querySelector<HTMLButtonElement>(`#modes [data-mode="${mode}"]`)!.click();
    // Listen to what comes out: the player's output, by an analyser.
    const player = toy.player()!;
    const ctx = (player as unknown as { ctx: AudioContext }).ctx;
    const out = (player as unknown as { out: GainNode }).out;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    out.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const pieces = new Set<string>();
    // How long each piece played: none past 400 s (the tracks, 20 Nov).
    let pieceSince = performance.now();
    let lastPiece = '';
    let longest = 0;
    let silentFor = 0;
    let longestSilence = 0;
    let stalls = 0;
    let lastTick = -1;
    let stuckFor = 0;
    let worstLag = 0;
    const start = performance.now();
    const audioStart = ctx.currentTime;
    const span = (minutes / modes.length) * 60 * 1000;
    while (performance.now() - start < span) {
      await sleep(500);
      const s = toy.state();
      const id = `${s.familyId}#${s.seed}`;
      if (id !== lastPiece) {
        if (lastPiece) longest = Math.max(longest, (performance.now() - pieceSince) / 1000);
        lastPiece = id;
        pieceSince = performance.now();
      }
      pieces.add(id);
      analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length);
      if (rms < 0.0005) silentFor += 0.5;
      else silentFor = 0;
      longestSilence = Math.max(longestSilence, silentFor);
      const pos = toy.player()?.position();
      const tick = pos ? (pos as unknown as { tick?: number }).tick ?? pos.pieceBar : -1;
      if (tick === lastTick) {
        stuckFor += 0.5;
        if (stuckFor >= 3) stalls++;
      } else stuckFor = 0;
      lastTick = tick;
      // The audio clock against the wall clock: how far the audio has fallen behind.
      worstLag = Math.max(worstLag, (performance.now() - start) / 1000 - (ctx.currentTime - audioStart));
    }
    out.disconnect(analyser);
    const mins = (span / 60000).toFixed(1);
    check(`${mode}: plays ${mins} minutes without stopping`, toy.state().playing && stalls === 0, `${stalls} stalls`);
    // A pause or a false ending can be a couple of seconds of silence; more is a gap.
    check(`${mode}: no gap of silence`, longestSilence <= 3, `longest silence ${longestSilence.toFixed(1)} s`);
    check(`${mode}: the audio clock keeps up`, worstLag < 2, `worst lag ${worstLag.toFixed(2)} s`);
    longest = Math.max(longest, (performance.now() - pieceSince) / 1000);
    // Every mode drives through the tracks now; none longer than 400 s (plus the bars to the next phrase line).
    check(`${mode}: moves on to other tracks`, pieces.size >= 2, `${pieces.size} tracks`);
    check(`${mode}: no track longer than about 400 s`, longest <= 420, `longest ${longest.toFixed(0)} s`);
  }
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  // Where the time went (the performance meter): reported, not judged.
  check('performance meter', true, JSON.stringify((toyOf() as unknown as { perf?: () => unknown })?.perf?.() ?? null));
}

const port = params.get('report');
void soak()
  .catch((e) => check('soak completed', false, String(e)))
  .finally(() => {
    if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  });
