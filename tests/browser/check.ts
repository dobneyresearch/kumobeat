// Browser check for the toy, run in headless Firefox (npm run check:browser). It drives the real page in an iframe:
// play, another piece, steering, keep, build and drop, a change of style and tempo. Also renders the click track
// offline to check timing.

import { PPQ, TempoMap } from '../../src/core/time.ts';
import { clickSource } from '../../src/engine/clicktrack.ts';
import type { LivePlayer } from '../../src/engine/live.ts';
import { compose } from '../../src/compose/compose.ts';
import { FAMILIES } from '../../src/families/index.ts';
import { playClick } from '../../src/sound/click.ts';

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
const progressPort = new URLSearchParams(location.search).get('report');
// Each result is also saved as it comes (progress.txt beside the run), so a check that hangs shows where it stopped.
const check = (name: string, ok: unknown, detail: unknown = '') => {
  results.push({ name, ok: !!ok, detail: String(detail) });
  if (progressPort) void fetch(`http://127.0.0.1:${progressPort}/file/progress.txt`, { method: 'POST', body: results.map((r) => `${r.ok ? 'ok  ' : 'FAIL'} ${r.name} - ${r.detail}`).join('\n'), mode: 'no-cors' }).catch(() => undefined);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const BAR = 4 * PPQ;

async function until(fn: () => boolean, ms = 8000): Promise<boolean> {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (fn()) return true;
    await sleep(25);
  }
  return false;
}

interface ToyState {
  playing: boolean;
  recording: boolean;
  recordings: { name: string; seconds: number; lufs: number; wav: number; midi: number }[];
  marks: { tick: number; reaction: string }[];
  dial: { touched: boolean; value: number; points: number };
  staying: boolean;
  hint: string;
  familyId: string;
  seed: number;
  pending: { tick: number; text: string }[];
  build: { buildFrom: number; drop: number } | null;
  now: string;
}

async function toyCheck(): Promise<void> {
  const frame = document.createElement('iframe');
  frame.src = '/index.html';
  frame.style.width = '1000px';
  frame.style.height = '900px';
  document.body.append(frame);
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const win = frame.contentWindow!;
  const toy = () => (win as unknown as { kumobeat?: { state: () => ToyState; player: () => LivePlayer | null } }).kumobeat;
  check('the toy loads', await until(() => !!toy()));
  const doc = win.document;
  const state = () => toy()!.state();
  const click = (sel: string) => doc.querySelector<HTMLButtonElement>(sel)!.click();
  const position = () => toy()!.player()?.position() ?? null;

  // Surprise me is on from the start (24 Nov), ticked; off for the rest of these checks, which follow one style.
  const surpriseOn = () => doc.querySelector('.turn.surprise')!.getAttribute('aria-pressed') === 'true' && !!doc.querySelector('.turn.surprise .tick');
  const fromTheStart = surpriseOn();
  click('.turn.surprise');
  check('Surprise me is on from the start, and can be turned off', fromTheStart && !surpriseOn(), `${fromTheStart}, then ${surpriseOn()}`);

  const t0 = performance.now();
  click('#play');
  const started = await until(() => state().playing && /BPM/.test(state().now), 15000);
  check('Play starts the music quickly', started, `${((performance.now() - t0) / 1000).toFixed(1)} s to start (loading sounds included)`);
  if (!started) return;
  const startTick = position()!.tick;
  await sleep(1500);
  check('it plays on', position()!.tick > startTick, `${position()!.tick - startTick} ticks in 1.5 s`);

  // The road view, the stage's default: drawn while it plays, with signposts ahead.
  const roadInfo = () => (toy() as unknown as { road: () => { view: string; signs: { bar: number; text: string; kind: string }[] } }).road();
  doc.querySelector<HTMLButtonElement>('.view-switch [data-view="road"]')!.click();
  await sleep(400);
  const road = doc.querySelector<HTMLCanvasElement>('#road')!;
  const roadColours = (() => {
    const d = road.getContext('2d')!.getImageData(0, 0, road.width, road.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 31) seen.add((d[i]! >> 4) * 256 + (d[i + 1]! >> 4) * 16 + (d[i + 2]! >> 4));
    return seen.size;
  })();
  check('the road is drawn: sky, land, road, posts', road.width > 200 && roadColours > 40, `${road.width}×${road.height}, ${roadColours} colours`);
  // (Its signs are checked once Another one is asked for, below.)
  // Two tabs: Listen (the road, the slider, Play, Keep, Record, Listen as, the tracks) and Advanced (the rest).
  const listenPanel = doc.querySelector<HTMLElement>('#panel-listen')!;
  const advancedPanel = doc.querySelector<HTMLElement>('#panel-advanced')!;
  const inListen = ['#road', '#dial', '#stay', '#next', '#play', '#keep', '#record', '#keep-last', '#modes', '#tracks'].every((id) => listenPanel.querySelector(id));
  const inAdvanced = ['#dash', '#reactions', '#scenery', '#colour-map', '#more', '#lid'].every((id) => advancedPanel.querySelector(id));
  check('Listen has the road, the slider, Play, Keep, Record, Listen as and the tracks; Advanced the rest', inListen && inAdvanced && !listenPanel.hidden && advancedPanel.hidden);
  const nowTrack = doc.querySelector('#tracks .track.now');
  check('the track list shows the track playing, its time and length, and what is up next', !!nowTrack && /\d+:\d\d \/ \d+:\d\d/.test(nowTrack.textContent ?? '') && !!doc.querySelector('#tracks .track-go'), nowTrack?.textContent ?? 'none');
  doc.querySelector<HTMLButtonElement>('.view-switch [data-view="timeline"]')!.click();
  await sleep(200);

  // The timeline is drawn.
  const canvas = doc.querySelector<HTMLCanvasElement>('#timeline')!;
  const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
  let painted = 0;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! > 0) painted++;
  check('the timeline is drawn', painted > 1000, `${painted} painted pixels`);

  // Another one: the change is shown at once and lands on a bar line.
  const seed = state().seed;
  click('#next');
  const marked = await until(() => state().pending.some((p) => p.text === 'NEXT PIECE'), 3000);
  const at = state().pending.find((p) => p.text === 'NEXT PIECE');
  check('Another one is shown ahead on the timeline, on a bar line', marked && at && at.tick % BAR === 0, at ? `bar ${at.tick / BAR + 1}` : 'no marker');
  await until(() => roadInfo().signs.some((x) => x.kind === 'ask'), 3000);
  const askSign = roadInfo().signs.find((x) => x.kind === 'ask');
  check('… and signposted on the road', !!askSign, askSign ? `"${askSign.text}" at bar ${askSign.bar + 1}` : JSON.stringify(roadInfo()));
  const oldAt = at ? toy()!.player()!.planAt(at.tick) : null;
  const oldScale = oldAt?.composition.sketch.scale;
  check(
    'and on a phrase line of the piece playing',
    !!oldAt && (oldAt.pieceBar - oldAt.section.startBar) % 2 === 0,
    oldAt ? `bar ${oldAt.pieceBar - oldAt.section.startBar + 1} of the ${oldAt.section.template}` : 'nothing playing',
  );
  const switched = await until(() => state().seed !== seed && position()!.segment.piece.seed === state().seed, 8000);
  check('the new piece takes over on that bar line', switched, state().now);
  const newScale = position()!.composition.sketch.scale;
  const notes = new Set(oldScale ? oldScale.steps.map((x) => (oldScale.tonic + x) % 12) : []);
  const shared = newScale.steps.filter((x) => notes.has((newScale.tonic + x) % 12)).length;
  check('in a key that blends with the one before', shared >= 6, `${shared} of 7 notes shared`);
  check('Another one picks from several candidates and says so', /of 6 new pieces/.test((state() as ToyState & { why: string }).why), (state() as ToyState & { why: string }).why);

  // Energy: low energy reaches the composition from the next bar.
  doc.querySelector<HTMLInputElement>('#follow')!.click();
  const energy = doc.querySelector<HTMLInputElement>('#energy')!;
  energy.value = '0.1';
  energy.dispatchEvent(new Event('input'));
  await sleep(600);
  const p = position()!;
  const later = (Math.floor(p.tick / BAR) + 2) * BAR;
  const plan = toy()!.player()!.planAt(later)!;
  const e = plan.composition.intent.at(plan.pieceBar * BAR, 'energy');
  check('the energy lever steers the music', e < 0.35, `energy ${e.toFixed(2)} two bars ahead`);

  // The colour map: drawn, dragged to steer, and a place tapped to go there (under Advanced).
  click('#tab-advanced');
  await sleep(400);
  const mapCanvas = doc.querySelector<HTMLCanvasElement>('#colour-map')!;
  const mapPixels = mapCanvas.getContext('2d')!.getImageData(0, 0, mapCanvas.width, mapCanvas.height).data;
  let mapPainted = 0;
  for (let i = 3; i < mapPixels.length; i += 4) if (mapPixels[i]! > 0) mapPainted++;
  check('the colour map is drawn', mapPainted > 5000, `${mapPainted} painted pixels`);
  const pointer = (type: string, x: number, y: number) => {
    const r = mapCanvas.getBoundingClientRect();
    const pad = 18;
    const ev = new (win as unknown as typeof globalThis).PointerEvent(type, { bubbles: true, pointerId: 7, clientX: r.left + pad + x * (r.width - 2 * pad), clientY: r.top + pad + (1 - y) * (r.height - 2 * pad) });
    mapCanvas.dispatchEvent(ev);
  };
  pointer('pointerdown', 0.5, 0.5);
  pointer('pointermove', 0.8, 0.3);
  pointer('pointerup', 0.85, 0.25);
  await sleep(500);
  check(
    'dragging on the map steers: brighter and calmer',
    Number(doc.querySelector<HTMLInputElement>('#mood')!.value) >= 0.8 && Number(doc.querySelector<HTMLInputElement>('#energy')!.value) <= 0.3 && /Steering/.test(state().hint),
    state().hint,
  );
  const moodNow = Number(doc.querySelector<HTMLInputElement>('#mood')!.value);
  const castle = { x: Math.max(0.04, Math.min(0.96, moodNow - 0.4)), y: 0.55 + 0.16 };
  pointer('pointerdown', castle.x, castle.y);
  pointer('pointerup', castle.x, castle.y);
  await sleep(300);
  check('tapping a place on the map goes there', state().pending.some((p) => p.text === 'CASTLE'), state().pending.map((p) => p.text).join(', '));
  await sleep(2500);
  const mapPng = await new Promise<Blob | null>((r) => mapCanvas.toBlob(r));
  const mapPort = new URLSearchParams(location.search).get('report') ?? '8772';
  if (mapPng) await fetch(`http://127.0.0.1:${mapPort}/file/colour-map.png`, { method: 'POST', body: mapPng, mode: 'no-cors' }).catch(() => undefined);
  doc.querySelector<HTMLButtonElement>('#let-go')!.click();
  await sleep(300);

  // Richness: stripped back reaches the composition from the next bar, and back to the middle leaves it as it was.
  const richness = doc.querySelector<HTMLInputElement>('#richness')!;
  richness.value = '0.05';
  richness.dispatchEvent(new Event('input'));
  await sleep(600);
  const rp = toy()!.player()!.planAt((Math.floor(position()!.tick / BAR) + 2) * BAR)!;
  const rv = rp.composition.intent.at(rp.pieceBar * BAR, 'richness');
  check('the richness lever strips the music back', rv < 0.2, `richness ${rv.toFixed(2)} two bars ahead`);
  richness.value = '0.5';
  richness.dispatchEvent(new Event('input'));

  // Evolution: further on, the piece is in a later chapter rather than looping.
  const far = toy()!.player()!.planAt(position()!.tick + 120 * BAR)!;
  check('the piece evolves: it goes on into new chapters', far.chapter >= 1 && far.segment.piece === toy()!.player()!.planAt(position()!.tick + 2 * BAR)!.segment.piece, `chapter ${far.chapter + 1} in 120 bars`);

  click('#tab-listen');
  await sleep(200);

  // Keep.
  click('#keep');
  await sleep(100);
  // (Its notes are written first, and the list read back.)
  await until(() => doc.querySelectorAll('#library li').length >= 1);
  await sleep(200);
  check('Keep adds the piece to the library', doc.querySelectorAll('#library li').length >= 1, `${doc.querySelectorAll('#library li').length} kept`);

  // Reactions: three distinct badges; each marks the moment and says what it did.
  check('three reactions are offered: Love, Samey and Ugh', doc.querySelectorAll('#reactions .react').length === 3 && !!doc.querySelector('#react-samey') && !!doc.querySelector('#react-ugh'));
  click('#like');
  await sleep(100);
  check('Love marks the moment and says so', state().marks.length === 1 && /Loved/.test(state().hint), state().hint);
  const sceneAt = (tick: number) => toy()!.player()!.planAt(tick)?.composition.sketch.scene ?? 'motorway';
  click('#react-samey');
  await sleep(150);
  const samey = state().pending.at(-1);
  check(
    'Samey takes a detour from the next phrase, shown ahead',
    !!samey && samey.tick % BAR === 0 && sceneAt(samey.tick) !== 'motorway' && /samey/.test(state().hint),
    samey ? `${samey.text} at bar ${samey.tick / BAR + 1}: ${state().hint}` : 'no marker',
  );

  // Scenery: asked for by name, it comes on a phrase boundary, with its own tempo, and is announced.
  check('eight kinds of scenery are offered (the elements too: clouds, quarry, forge)', doc.querySelectorAll('#scenery .scene').length === 8);
  const lakeBpmBefore = position()!.run.bpm;
  click('#scenery [data-scene="lake"]');
  await sleep(150);
  const lit = (state() as ToyState & { sceneComing: { scene: string; label: string } | null }).sceneComing;
  check('a scenery press is acknowledged at once: its button lit with a countdown', lit?.scene === 'lake' && /in \d+ bars?/.test(lit.label) && doc.querySelector('#scenery [data-scene="lake"]')!.classList.contains('coming'), lit?.label ?? 'nothing lit');
  const lake = state().pending.find((p) => p.text === 'LAKE');
  check('a scene asked for is shown ahead on a bar line', !!lake && lake.tick % BAR === 0 && sceneAt(lake.tick) === 'lake', lake ? `bar ${lake.tick / BAR + 1}` : 'no marker');
  // Meanwhile, the dial left alone drifts back to rest.
  const dialInput = doc.querySelector<HTMLInputElement>('#dial')!;
  dialInput.value = '0.7';
  dialInput.dispatchEvent(new Event('input'));
  check('the dial steers the journey: up, fewer detours', (state() as ToyState & { wander: number }).wander < 0.3, `wander ${(state() as ToyState & { wander: number }).wander}`);
  const arrived = await until(() => (state() as ToyState & { scene: string }).scene === 'lake', 20000);
  await sleep(1500);
  const announced = /lake/.test(state().hint);
  // The lake keeps the piece's own tempo: within a piece the tempo holds (the author found a change disconcerting).
  const seg = position()!.segment;
  const own = compose(seg.piece.family, seg.piece.seed, { mood: seg.steering.mood, tonic: seg.steering.tonic }).sketch.bpm;
  const lakeBpm = position()!.composition.sketch.bpm;
  const steady = await until(() => Math.abs(position()!.run.bpm - own) < 0.6, 12000);
  check(
    'the lake arrives at the piece’s own tempo, and says so',
    arrived && announced && steady && lakeBpm === own,
    `piece ${own} BPM, lake ${lakeBpm}, playing ${position()!.run.bpm.toFixed(1)} (was ${lakeBpmBefore.toFixed(1)})`,
  );
  await until(() => state().dial.value < 0.62, 12000);
  check('left alone, the dial drifts back towards rest', state().dial.value < 0.62 && state().dial.value >= 0.45, `${state().dial.value.toFixed(3)}`);
  dialInput.value = '0.92';
  dialInput.dispatchEvent(new Event('input'));

  const hookNow = () => (state() as ToyState & { hook: string | null }).hook;
  const hookBefore = hookNow();
  click('#react-ugh');
  const offMarked = await until(() => /Ugh, noted/.test(state().hint), 3000);
  const offAt = state().pending.at(-1);
  check('Ugh swaps the tune instrument and changes the colour', offMarked && hookNow() !== hookBefore && !!hookNow() && !!offAt && sceneAt(offAt.tick).toUpperCase() === offAt.text, `${offAt?.text}: ${state().hint}`);

  // The like dial: moving it moves the line on the timeline.
  dialInput.value = '0.3';
  dialInput.dispatchEvent(new Event('input'));
  await sleep(1500);
  for (const id of ['#like', '#react-samey', '#react-ugh']) {
    click(id);
    await sleep(250);
  }
  dialInput.value = '0.85';
  dialInput.dispatchEvent(new Event('input'));
  await sleep(600);
  // A picture of the timeline with its badges, like line and scenery strip, saved when the check is given somewhere to put it.
  const png = await new Promise<Blob | null>((r) => canvas.toBlob(r));
  const reportPort = new URLSearchParams(location.search).get('report') ?? '8772';
  if (png) await fetch(`http://127.0.0.1:${reportPort}/file/timeline.png`, { method: 'POST', body: png, mode: 'no-cors' }).catch(() => undefined);
  check('the like dial moves the line and is followed', state().dial.touched && state().dial.value === 0.85 && state().dial.points > 2, `${state().dial.points} points at ${state().dial.value}`);

  // Stay here: the section loops until released.
  click('#stay');
  await sleep(100);
  const stayed = state().pending.find((p) => p.text === 'STAY');
  check('Stay here is shown ahead, on a bar line', state().staying && stayed && stayed.tick % BAR === 0, stayed ? `bar ${stayed.tick / BAR + 1}` : 'no marker');
  if (stayed) {
    await until(() => position()!.tick >= stayed.tick + BAR, 8000);
    const pos = position()!;
    const s = pos.section;
    // Every bar planned for the next while stays inside the section.
    const ahead = Array.from({ length: s.bars + 2 }, (_, i) => toy()!.player()!.planAt(pos.tick + i * BAR)!.section.id);
    check('staying keeps the music in its section', ahead.every((id) => id === s.id), `${s.template}, ${s.bars} bars`);
  }
  click('#stay');
  await sleep(100);
  check('Move on releases it', !state().staying && state().pending.some((p) => p.text === 'MOVE ON'));

  // Build and drop.
  click('#build');
  await sleep(100);
  const b = state().build;
  check('Build and drop is planned from the next bar line', b && b.buildFrom % BAR === 0 && b.drop - b.buildFrom === 2 * BAR, b ? `build bar ${b.buildFrom / BAR + 1}, drop bar ${b.drop / BAR + 1}` : 'none');
  if (b) {
    await until(() => position()!.tick >= b.drop + PPQ, 12000);
    const pos = position()!;
    check('the drop arrives: the full hook plays', !pos.building && (pos.section.kind === 'drop' || pos.section.template === 'hook' || pos.section.template === 'chorus'), pos.section.template);
  }

  // Record what you hear: a mastered WAV and a MIDI file.
  click('#record');
  await until(() => state().recording, 3000);
  await sleep(4000);
  click('#record');
  const recorded = await until(() => state().recordings.length === 1, 20000);
  const rec = state().recordings[0];
  const rate = (toy()!.player() as unknown as { ctx: AudioContext }).ctx.sampleRate;
  check(
    'Record gives a mastered WAV and a MIDI file of what was heard',
    // (A WAV's size by the audio's own rate: headless Firefox runs at 16 kHz, Lite at 32, a sound card at 44.1 or 48.)
    recorded && rec && rec.seconds > 3.5 && Math.abs(rec.lufs + 14) < 1 && rec.wav > rec.seconds * rate * 5 && rec.midi > 200,
    rec ? `${rec.seconds.toFixed(1)} s, ${rec.lufs.toFixed(1)} LUFS, WAV ${(rec.wav / 1e6).toFixed(1)} MB, MIDI ${rec.midi} bytes` : 'none',
  );
  // Keep that: the last 30 seconds of what was heard, without having pressed Record first.
  doc.querySelector<HTMLSelectElement>('#keep-length')!.value = '30';
  click('#keep-last');
  const kept = await until(() => state().recordings.length === 2, 20000);
  const last = state().recordings[1];
  check(
    'Keep that gives the last 30 s just heard, mastered, with its MIDI',
    kept && last && last.seconds > 25 && last.seconds < 31 && Math.abs(last.lufs + 14) < 1 && last.midi > 200,
    last ? `${last.seconds.toFixed(1)} s, ${last.lufs.toFixed(1)} LUFS, MIDI ${last.midi} bytes` : 'none',
  );
  check('Keep remembers where you were', /·/.test(doc.querySelector('#library li')?.textContent ?? ''), doc.querySelector('#library li')?.textContent);

  // The noise map under the lid: drawn while the music plays, painted by dragging (under Advanced).
  click('#tab-advanced');
  const lid = doc.querySelector<HTMLDetailsElement>('#lid')!;
  lid.open = true;
  await sleep(300);
  const noiseCanvas = doc.querySelector<HTMLCanvasElement>('#noise-map')!;
  const colours = () => {
    const d = noiseCanvas.getContext('2d')!.getImageData(0, 0, noiseCanvas.width, noiseCanvas.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 37) seen.add((d[i]! >> 4) * 256 + (d[i + 1]! >> 4) * 16 + (d[i + 2]! >> 4));
    return seen.size;
  };
  check('the noise map draws, players and choices shaded across the bars', noiseCanvas.height > 100 && colours() > 20, `${noiseCanvas.width}×${noiseCanvas.height}, ${colours()} colours`);
  const mr = noiseCanvas.getBoundingClientRect();
  const fire = (type: string, x: number) => noiseCanvas.dispatchEvent(new (win as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent(type, { clientX: mr.left + x, clientY: mr.top + 40, pointerId: 1, bubbles: true }));
  fire('pointerdown', 130);
  fire('pointermove', mr.width * 0.5);
  fire('pointerup', mr.width * 0.5);
  const noisePainted = (win as unknown as { kumobeat: { noiseMap: () => { paint: number } } }).kumobeat.noiseMap().paint;
  check('dragging paints bars of the map', noisePainted >= 2, `${noisePainted} bars painted`);
  doc.querySelector<HTMLButtonElement>('#map-clear')!.click();
  lid.open = false;
  click('#tab-listen');

  // Every style is offered, grouped.
  const groups = [...doc.querySelectorAll('#styles .style-group')].map((g) => g.querySelectorAll('.chip').length);
  check('the styles are offered in groups', groups.length === 8 && groups.reduce((a, b) => a + b, 0) === 45, groups.join(' + '));

  // A style at another tempo, in the drive: blended in (a lane change), both sounding for a while, the tempo gliding.
  const bpmBefore = position()!.segment.composition.sketch.bpm;
  [...doc.querySelectorAll<HTMLButtonElement>('#styles .chip')].find((c) => c.textContent === 'Boom-bap')!.click();
  const overlapped = await until(() => (toy()!.player()?.runCount ?? 0) === 2, 6000);
  check('in the drive, a style change blends: for a moment both pieces sound', overlapped);
  const changed = await until(() => position()?.segment.piece.family.id === 'boom-bap', 12000);
  const bpmAfter = position()?.segment.composition.sketch.bpm ?? 0;
  await sleep(1500);
  const gliding = position()!.run.bpm;
  check('the tempo glides from one piece to the other', changed && (bpmAfter === bpmBefore || (gliding > Math.min(bpmBefore, bpmAfter) + 0.3 && gliding < Math.max(bpmBefore, bpmAfter) - 0.3)), `${bpmBefore} → ${gliding.toFixed(1)} → ${bpmAfter} BPM`);
  const handedOver = await until(() => toy()!.player()?.runCount === 1, 20000);
  check('then the old piece has gone, never more than two at once', handedOver);

  // A new style with its own groove: trap's half time and 808.
  const trap = [...doc.querySelectorAll<HTMLButtonElement>('#styles .chip')].find((c) => c.textContent === 'Trap')!;
  trap.click();
  const trapped = await until(() => position()?.segment.piece.family.id === 'trap' && toy()!.player()?.runCount === 1, 25000);
  const tpos = position();
  const tplan = tpos && toy()!.player()!.planAt(tpos.tick + 2 * BAR);
  check('a new style plays: trap', trapped && !!tplan, tpos ? `${tpos.segment.piece.family.name}, ${tpos.section.template}` : 'no position');

  // Listening modes: an album turns from one track to the next, with a breath between; a DJ set goes through a tunnel
  // into a new style.
  type Switch = { how: string; at: number; start: number } | null;
  const lastSwitch = () => (state() as ToyState & { lastSwitch: Switch }).lastSwitch;
  check('three ways to listen are offered', doc.querySelectorAll('#modes .chip').length === 3);
  click('#modes [data-mode="album"]');
  click('#next');
  const turned = await until(() => lastSwitch()?.how === 'turn', 5000);
  const sw = lastSwitch();
  check('an album turns to the next track: it ends, a breath, a fresh start', turned && !!sw && sw.start - sw.at >= 0.3, sw ? `${(sw.start - sw.at).toFixed(2)} s between` : 'no switch');
  // (From its beginning: an intro, or straight in, 26 Nov.)
  const fromTheTop = () => toy()!.player()!.runCount === 1 && (/Intro/.test(state().now) || (position()!.composition.sketch.sections[0]!.bars === 0 && position()!.pieceBar < 4));
  const restarted = await until(fromTheTop, 25000);
  check('the next track starts from its intro', restarted, state().now);
  click('#modes [data-mode="set"]');
  [...doc.querySelectorAll<HTMLButtonElement>('#styles .chip')].find((b) => b.textContent === 'Euro pop')!.click();
  const tunnelled = await until(() => lastSwitch()?.how === 'tunnel', 5000);
  check('a DJ set changes style through a tunnel', tunnelled, lastSwitch()?.how ?? 'none');
  const out = await until(() => position()?.segment.piece.family.id === 'euro-pop' && toy()!.player()!.runCount === 1, 25000);
  check('and comes out playing the new style', out, state().now);
  // The fade-out an album track ends with (it comes by itself after a few minutes; here, asked for directly).
  const here = position()!.segment;
  await toy()!.player()!.switchTo(here.piece, here.steering, undefined, 'fade');
  const fade = lastSwitch();
  check('a track can fade out, with a moment of silence before the next', fade?.how === 'fade' && fade.start - fade.at >= 1.4, fade ? `${(fade.start - fade.at).toFixed(2)} s of silence` : 'none');
  const faded = await until(fromTheTop, 40000);
  check('and the next starts afresh', faded, state().now);
  click('#modes [data-mode="drive"]');

  // Finished tracks are let go of (24 Nov: each kept its whole sound running for good, and the slow laptop glitched
  // more at each transition).
  type Perf = { sessionsAlive: number; sessionMs: { n: number } };
  const perfNow = () => (toy() as unknown as { perf: () => Perf }).perf();
  const freed = await until(() => perfNow().sessionsAlive <= 2, 20000);
  check('finished tracks’ sounds are let go of', freed && perfNow().sessionMs.n >= 5, `${perfNow().sessionsAlive} alive of ${perfNow().sessionMs.n} built`);

  // The lead's range: at the style's own until moved, kept, and back with Style.
  const range = doc.querySelector<HTMLInputElement>('#lead-range')!;
  const ownRange = range.value;
  const journey = () => (position()!.segment as unknown as { journey: { tune?: [number, number] } }).journey;
  const tuneWas = JSON.stringify(journey().tune);
  range.value = '0';
  range.dispatchEvent(new Event('change', { bubbles: true }));
  await sleep(1500);
  check('the range slider: the tune playing stays where it is', JSON.stringify(journey().tune) === tuneWas, `${tuneWas}`);
  click('#next');
  const popTune = await until(() => toy()!.player()!.runCount === 1 && (journey().tune?.[1] ?? 99) <= 75, 40000);
  check('and the next track is written for it', popTune, JSON.stringify(journey().tune));
  // (What was asked for is the style's own for this listener now: Auto, pressed where it starts, lets that go.)
  check('…and learned for the style', range.value === '0' && /"range":0/.test(frame.contentWindow!.localStorage.getItem('kumobeat.dials') ?? ''), frame.contentWindow!.localStorage.getItem('kumobeat.dials'));
  click('#lead-range-style');
  check('Auto puts it back to the style’s own', range.value === ownRange && !/range/.test(frame.contentWindow!.localStorage.getItem('kumobeat.dials') ?? ''), `${range.value}, was ${ownRange}`);

  // The drive centre: the styles as turnings either side of the road, the dashboard's dials working the levers.
  doc.querySelector<HTMLButtonElement>('.view-switch [data-view="road"]')!.click();
  await sleep(200);
  const turnings = doc.querySelectorAll('#turns-left .turn, #turns-right .turn').length;
  check('the styles are turnings either side of the road, the list below hidden', turnings === 45 && doc.querySelector<HTMLElement>('#styles-section')!.hidden, `${turnings} turnings`);
  // The playlist: a style left off it, a whole group, kept; the rest on.
  const tickOf = (id: string) => doc.querySelector<HTMLButtonElement>(`[data-playlist="${id}"]`)!;
  tickOf('metal').click();
  const metalOff = tickOf('metal').getAttribute('aria-checked') === 'false' && doc.querySelector('[data-group="Guitar bands"]')!.getAttribute('aria-checked') === 'mixed';
  doc.querySelector<HTMLButtonElement>('[data-group="Folk"]')!.click();
  const offList = JSON.parse(win.localStorage.getItem('kumobeat.offPlaylist') ?? '[]') as string[];
  check('the playlist: a style and a whole group left off, and remembered', metalOff && offList.includes('metal') && offList.includes('country') && tickOf('country').getAttribute('aria-checked') === 'false', offList.join(', '));
  doc.querySelector<HTMLButtonElement>('[data-group="Folk"]')!.click();
  tickOf('metal').click();
  check('and put back on it', win.localStorage.getItem('kumobeat.offPlaylist') === '[]', win.localStorage.getItem('kumobeat.offPlaylist'));
  // A group folds away, the one with the style playing too, and opens again.
  const openNow = () => doc.querySelector(`.turn[data-style="${position()!.segment.piece.family.id}"]`)!.closest('.turn-group')!;
  const wasOpen = openNow().classList.contains('open');
  openNow().querySelector<HTMLButtonElement>('.turn-group-name')!.click();
  const folded = !openNow().classList.contains('open');
  openNow().querySelector<HTMLButtonElement>('.turn-group-name')!.click();
  check('the group of the style playing folds away, and opens again', wasOpen && folded && openNow().classList.contains('open'), `${wasOpen} ${folded}`);
  // The volume dials start where the style's own mix has each part, and turn with the trim.
  const volume = (g: string) => doc.querySelector(`.strip[data-group="${g}"] .strip-knob`)!;
  const starts = ['rhythm', 'bass', 'lead', 'drums'].map((g) => Number(volume(g).getAttribute('aria-valuenow')));
  doc.querySelector<HTMLButtonElement>('.strip[data-group="lead"] .trim-up')!.click();
  await sleep(400);
  const louder = Number(volume('lead').getAttribute('aria-valuenow'));
  doc.querySelector<HTMLButtonElement>('.strip[data-group="lead"] .trim-down')!.click();
  check('the volume dials start at the style’s own mix, not all in one place, and turn with it', new Set(starts).size >= 3 && louder > starts[2]!, `${starts.join(', ')}; lead up: ${louder}`);
  // A part paused: silent (its meter falls), and back.
  const bassMeter = () => parseFloat(doc.querySelector<HTMLElement>('.strip[data-group="bass"] .strip-meter > span')!.style.height || '0');
  const pauseBass = () => doc.querySelector<HTMLButtonElement>('.strip[data-group="bass"] .strip-pause')!;
  const bassHeard = await until(() => bassMeter() > 15, 20000);
  pauseBass().click();
  const bassGone = await until(() => bassMeter() < 1, 6000);
  await sleep(1500);
  const stillGone = bassMeter() < 1;
  pauseBass().click();
  const bassBack = await until(() => bassMeter() > 15, 20000);
  check('a part paused goes silent, and comes back', bassHeard && bassGone && stillGone && bassBack, `${bassHeard} ${bassGone} ${stillGone} ${bassBack}`);
  // The variation by the tempo is the lever under Advanced.
  const strip = doc.querySelector<HTMLInputElement>('#variation-strip')!;
  const lever = doc.querySelector<HTMLInputElement>('#variation')!;
  const variationWas = lever.value;
  strip.value = '0.2';
  strip.dispatchEvent(new Event('input', { bubbles: true }));
  const moved = lever.value;
  lever.value = variationWas;
  lever.dispatchEvent(new Event('input', { bubbles: true }));
  await until(() => strip.value === variationWas, 2000);
  check('the variation slider moves the lever, and follows it', moved === '0.2' && strip.value === variationWas, `${moved}, ${strip.value}`);
  // The elements: fire takes the energy up.
  const energyWas = position()!.composition.intent.at(position()!.pieceBar * BAR, 'energy');
  doc.querySelector<HTMLButtonElement>('#elements [data-element="fire"]')!.click();
  const fireTo = Number(doc.querySelector<HTMLInputElement>('#energy')!.value);
  check('the elements on the drive steer: fire, more intense', !doc.querySelector<HTMLInputElement>('#follow')!.checked && fireTo >= 0.2, `energy was ${energyWas.toFixed(2)}, steered to ${fireTo}`);
  doc.querySelector<HTMLInputElement>('#follow')!.click();
  // A knob turned by going round it: the lead's, a quarter turn and more to the right from Style, through its places.
  {
    const knob = doc.querySelector<HTMLElement>('#lead-knob')!;
    knob.scrollIntoView();
    const r = knob.getBoundingClientRect();
    const P = win as unknown as { PointerEvent: typeof PointerEvent };
    const at = (deg: number, type: string) => knob.dispatchEvent(new P.PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: r.left + r.width / 2 + 22 * Math.cos((deg * Math.PI) / 180), clientY: r.top + r.height / 2 + 22 * Math.sin((deg * Math.PI) / 180) }));
    const chosen = () => doc.querySelector('#lead-dial [aria-checked="true"]')!.textContent ?? '';
    const first = chosen();
    at(150, 'pointerdown');
    const held = chosen();
    for (let d = 150; d <= 275; d += 5) at(d, 'pointermove');
    at(275, 'pointerup');
    const turned = chosen();
    // And back across the seam at the left (180 to −180) without a jump.
    at(-85, 'pointerdown');
    for (let d = -85; d >= -215; d -= 5) at(d, 'pointermove');
    at(-215, 'pointerup');
    check('the lead knob turns by going round it: holding it moves nothing, 125° is two places, and back over the seam', first === 'A' && held === 'A' && turned === 'V' && chosen() === 'A', `${first}, held ${held}, turned to ${turned}, back to ${chosen()}`);
  }
  const gauges = [...doc.querySelectorAll<HTMLElement>('#dash .gauge')];
  const moodBefore = Number(doc.querySelector<HTMLInputElement>('#mood')!.value);
  const moodGauge = gauges.find((g) => g.getAttribute('aria-label') === 'Mood')!;
  moodGauge.focus();
  for (let i = 0; i < 4; i++) moodGauge.dispatchEvent(new KeyboardEvent('keydown', { key: moodBefore > 0.5 ? 'ArrowDown' : 'ArrowUp', bubbles: true }));
  const moodAfter = Number(doc.querySelector<HTMLInputElement>('#mood')!.value);
  check('six dials on the dashboard; turning one moves its lever', gauges.length === 6 && Math.abs(moodAfter - moodBefore) >= 0.15, `mood ${moodBefore.toFixed(2)} → ${moodAfter.toFixed(2)}`);
  const keyNow = () => { const k = position()!.composition.sketch.scale; return `${k.tonic} ${k.mode}`; };
  const keyWas = keyNow();
  await sleep(6000);
  check('a change of mood never changes the key playing', keyNow() === keyWas, `${keyWas} → ${keyNow()}`);
  doc.querySelector<HTMLButtonElement>('#turns-left .turn[data-style="bossa-nova"]')?.click();
  const turnedOff = await until(() => position()?.segment.piece.family.id === 'bossa-nova' && toy()!.player()!.runCount === 1, 25000);
  check('taking a turning changes the style', turnedOff && doc.querySelector('#turns-left .turn[data-style="bossa-nova"]')?.getAttribute('aria-pressed') === 'true', state().now);
  // Surprise me: a setting, not a jump. The track playing carries on; the next one is picked; Change it goes to it.
  const tracksInfo = () => (toy() as unknown as { tracks: () => { surprise: boolean; upNext: string; familyId: string } }).tracks();
  const before = position()!.segment.piece.family.id;
  doc.querySelector<HTMLButtonElement>('#turns-right .turn.surprise')!.click();
  await sleep(1500);
  const t1 = tracksInfo();
  check('Surprise me picks the next track without leaving this one', t1.surprise && t1.upNext !== before && position()!.segment.piece.family.id === before && /surprise/.test(doc.querySelector('#tracks .track-go')?.textContent ?? ''), `${before} playing, up next ${t1.upNext}`);
  click('#next');
  const surprised = await until(() => position()?.segment.piece.family.id === t1.upNext && toy()!.player()!.runCount === 1, 25000);
  check('Change it goes to the surprise, and lines up another', surprised && tracksInfo().surprise && tracksInfo().upNext !== t1.upNext, `now ${position()?.segment.piece.family.id}, next ${tracksInfo().upNext}`);
  // The style left with Change it is greyed on the road (22 Nov), and Surprise me doesn't line it up again.
  const greyed = doc.querySelector(`.turn[data-style="${before}"]`)?.classList.contains('skipped') ?? false;
  check('Change it greys the style it left, and Surprise me passes it by', greyed && tracksInfo().upNext !== before, `${before} greyed ${greyed}, next ${tracksInfo().upNext}`);
  doc.querySelector<HTMLButtonElement>('#turns-right .turn.surprise')!.click();
  check('… and pressed again, it is off', !tracksInfo().surprise);
  // Change it pressed twice in quick succession: one change, never pieces stacked on top of each other.
  await until(() => toy()!.player()!.runCount === 1, 25000);
  click('#next');
  await sleep(300);
  click('#next');
  let most = 0;
  const watchFrom = performance.now();
  while (performance.now() - watchFrom < 12000) {
    most = Math.max(most, toy()!.player()!.runCount);
    await sleep(100);
  }
  check('Change it twice quickly: one change, no pieces stacked', most <= 2, `at most ${most} playing at once`);
  // The tweakers: Lead, Rhythm, Bass, Drums each play that part another way from the next bar, and remember it.
  await until(() => toy()!.player()!.runCount === 1, 25000);
  const segBefore = position()!.segment;
  const leadBefore = segBefore.steering.hook ?? null;
  click('#tweak-lead');
  // (Each lands on the next bar line, which at a slow tempo is more than 3 s away: waited for, not slept.)
  await until(() => (position()?.segment.steering.hook ?? null) !== leadBefore, 10000);
  const segLead = position()!.segment;
  const dial = doc.querySelector('#lead-now')!.textContent;
  const chip = doc.querySelector('#lead-dial [aria-checked="true"]')?.textContent;
  check('Lead: the dial moves from Auto to Piano, the tune to the piano from the next bar, shown on the strip and the dial', segLead.steering.hook === 'piano' && leadBefore !== 'piano' && segLead.piece === segBefore.piece && dial === 'Piano' && chip === 'P', `${leadBefore ?? 'its own'} → ${segLead.steering.hook}; "${dial}", dial on ${chip}`);
  // Vocal, and Vocal again: round the singers, the pair among them, the label saying who.
  const vocal = () => doc.querySelector<HTMLButtonElement>('#lead-dial [data-lead="voice"]')!;
  const said: string[] = [];
  for (let i = 0; i < 4; i++) {
    vocal().click();
    await until(() => position()?.segment.steering.hook === 'voice', 10000);
    // (Just "Vocal" for the style's own singer, 27 Nov: the one its sound is made with.)
    const own = (position()?.segment.sound as { singer?: string } | undefined)?.singer ?? 'high';
    said.push(doc.querySelector('#lead-now')!.textContent!.replace('Vocal · ', '').replace(/^Vocal$/, own === 'both' ? 'pair' : own));
    await sleep(300);
  }
  const pairPlays = await until(() => (position()?.segment.steering as { singer?: string }).singer === (said[3] === 'pair' ? 'both' : said[3]), 10000);
  check('Vocal goes round the high singer, the pair and the low', new Set(said).size === 3 && said.includes('pair') && said[3] === said[0] && pairPlays, said.join(', '));
  // A chip sets it directly: Guitar.
  doc.querySelector<HTMLButtonElement>('#lead-dial [data-lead="guitar"]')!.click();
  const toGuitar = await until(() => position()?.segment.steering.hook === 'guitar', 10000);
  check('… and a click on the dial sets it at once: Guitar', toGuitar, `${position()?.segment.steering.hook}`);
  click('#tweak-drums');
  await until(() => (position()?.segment.steering.tweaks?.drums ?? 0) >= 1, 10000);
  const segDrums = position()!.segment;
  check('Drums: the other kit and a new take, the same piece', !!segDrums.steering.parts?.drums && (segDrums.steering.tweaks?.drums ?? 0) >= 1 && segDrums.piece === segBefore.piece, JSON.stringify({ parts: segDrums.steering.parts, tweaks: segDrums.steering.tweaks }));
  click('#tweak-bass');
  // (A style with only the one rhythm says so instead: 17 have, 25 Nov. Its bass too: the waltz's, 30 Nov.)
  let bassOneWay = '';
  await until(() => {
    const hint = doc.querySelector('#hint')!.textContent ?? '';
    if (/^The bass/.test(hint) && !/another way|instead/.test(hint)) bassOneWay = hint;
    return (position()?.segment.steering.tweaks?.bass ?? 0) >= 1 || !!bassOneWay;
  }, 10000);
  click('#tweak-rhythm');
  let oneWay = '';
  await until(() => {
    const hint = doc.querySelector('#hint')!.textContent ?? '';
    if (/^The rhythm/.test(hint) && !/another way/.test(hint)) oneWay = hint;
    return (position()?.segment.steering.tweaks?.rhythm ?? 0) >= 1;
  }, 10000);
  const segAll = position()!.segment;
  check('Bass and Rhythm: new takes', ((segAll.steering.tweaks?.bass ?? 0) >= 1 || !!bassOneWay) && ((segAll.steering.tweaks?.rhythm ?? 0) >= 1 || !!oneWay), `${JSON.stringify(segAll.steering.tweaks)} ${segAll.piece.family.id} ${oneWay}`);
  const rejected = JSON.parse(win.localStorage.getItem('kumobeat.rejections') ?? '[]') as { what: string }[];
  check('each tweak is remembered as a rejection', ['lead', 'drums', 'bass', 'rhythm'].every((w) => rejected.some((r) => r.what === w)), rejected.map((r) => r.what).join(', '));
  // Your mix: four strips with meters; ▲ and ▼ set the balance, remembered.
  const strips = [...doc.querySelectorAll<HTMLElement>('.mixer .strip[data-group]')];
  let litMeters = 0;
  for (let i = 0; i < 20 && litMeters < 2; i++) {
    await sleep(100);
    litMeters = strips.filter((st) => parseFloat(st.querySelector<HTMLElement>('.strip-meter > span')!.style.height || '0') > 10).length;
  }
  check('four strips, their meters moving with the music', strips.length === 4 && litMeters >= 2, `${litMeters} meters lit`);
  const drumsStrip = strips.find((st) => st.dataset.group === 'drums')!;
  drumsStrip.querySelector<HTMLButtonElement>('.trim-down')!.click();
  drumsStrip.querySelector<HTMLButtonElement>('.trim-down')!.click();
  const leadStrip = strips.find((st) => st.dataset.group === 'lead')!;
  leadStrip.querySelector<HTMLButtonElement>('.trim-up')!.click();
  const saved = (toy()!.player() as unknown as { trims: Record<string, number> }).trims;
  check('▲ and ▼ set your balance, shown and heard', saved.drums === -3 && saved.lead === 1.5 && drumsStrip.querySelector('.strip-db')!.textContent === '−3', JSON.stringify(saved));
  drumsStrip.querySelector<HTMLButtonElement>('.trim-up')!.click();
  drumsStrip.querySelector<HTMLButtonElement>('.trim-up')!.click();
  leadStrip.querySelector<HTMLButtonElement>('.trim-down')!.click();
  // Tempo: ▲ makes it 3% quicker, gliding there; the number takes it back. Measured as the ratio of the two (a
  // scene's own small tempo change can sit between what's heard and the next bar, so neither alone is exact).
  const bpmNow = () => position()!.run.bpm;
  const tempoStart = bpmNow();
  click('#tempo-up');
  // (The glide takes longer in a slow piece: wait until it has arrived, up to 15 s, then a moment more.)
  await until(() => bpmNow() / tempoStart > 1.028, 15000);
  await sleep(500);
  const up = bpmNow();
  const shown = doc.querySelector('#tempo-change')!.textContent;
  click('#tempo-bpm');
  await until(() => up / bpmNow() > 1.028, 15000);
  await sleep(500);
  const back = bpmNow();
  check('Tempo ▲ then back: 3% quicker, gliding, and back again', Math.abs(up / back - 1.03) < 0.006 && shown === '+3%' && doc.querySelector('#tempo-change')!.textContent === '0%', `${up.toFixed(1)} → ${back.toFixed(1)} BPM (${(100 * (up / back - 1)).toFixed(1)}%)`);
  doc.querySelector<HTMLButtonElement>('.view-switch [data-view="timeline"]')!.click();

  // Lead sound, learned (22 Nov, DDSP-lite): the sax played by its learned model, from the next bar, and heard.
  const pick = (id: string, value: string) => {
    const el = doc.querySelector<HTMLSelectElement>(id)!;
    el.value = value;
    el.dispatchEvent(new Event('change'));
  };
  pick('#hook', 'sax');
  pick('#learned', 'learned');
  // (From the next bar; and the tune may be resting: a section without it, a pause.)
  await until(() => !!position() && !!toy()!.player()!.planAt(position()!.tick)?.segment.steering.learned, 15000);
  await sleep(2000);
  const segLearned = toy()!.player()!.planAt(position()!.tick)!.segment;
  let leadLit = 0;
  for (let i = 0; i < 500 && leadLit < 3; i++) {
    await sleep(100);
    if (parseFloat(leadStrip.querySelector<HTMLElement>('.strip-meter > span')!.style.height || '0') > 5) leadLit++;
  }
  check('Lead sound, Learned: the sax plays by its learned model, and is heard', !!segLearned.steering.learned && segLearned.steering.hook === 'sax' && leadLit >= 3, `learned ${!!segLearned.steering.learned}, hook ${segLearned.steering.hook}, lead meter lit ${leadLit} times`);
  pick('#learned', 'recorded');
  pick('#hook', '');
  await sleep(1500);

  click('#play');
  await sleep(300);
  check('Stop stops', !state().playing);
}

async function offlineCheck(): Promise<void> {
  const sampleRate = 48000;
  const offline = new OfflineAudioContext(1, Math.round(sampleRate * 2.2), sampleRate);
  const tempo = TempoMap.constant(120);
  for (const ev of clickSource()(0, 4 * PPQ)) playClick(offline, offline.destination, 0.05 + tempo.ticksToSeconds(ev.tick), ev.accent);
  const data = (await offline.startRendering()).getChannelData(0);
  const onsets: number[] = [];
  let quietSince = -Infinity;
  for (let i = 0; i < data.length; i++) {
    if (Math.abs(data[i]!) > 0.02) {
      if (i - quietSince > sampleRate * 0.1) onsets.push(i / sampleRate);
      quietSince = i;
    }
  }
  const expected = [0.05, 0.55, 1.05, 1.55];
  const worst = Math.max(...expected.map((t, i) => Math.abs((onsets[i] ?? 99) - t)));
  check('offline clicks land within 1 ms of their beats', onsets.length === 4 && worst < 0.001, `worst ${(worst * 1000).toFixed(3)} ms`);
}

async function main(): Promise<void> {
  const errors: string[] = [];
  window.addEventListener('error', (e) => errors.push(e.message));
  window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  try {
    await offlineCheck();
    await toyCheck();
  } catch (e) {
    check('check ran without throwing', false, e);
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
  const port = new URLSearchParams(location.search).get('report') ?? '8772';
  await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}

void main();
