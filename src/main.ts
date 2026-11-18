// Kumobeat, the toy: it plays, you steer and respond. Every press lands on the next bar line and shows on the
// timeline at once (show the future); every response is remembered for the taste model.

import { BAR, LivePlayer, type Piece, type Steering } from './engine/live.ts';
import type { Composition } from './compose/compose.ts';
import { describeRound, ordinal } from './ui/rounds.ts';
import { fullHook } from './compose/players.ts';
import { BEAT, type Phase } from './engine/build-drop.ts';
import { FAMILIES, family as getFamily } from './families/index.ts';
import { keep, library, respond, forget, forgetTaste, tasteResponses, type Kept, type ResponseKind } from './app/store.ts';
import { describe as describeTaste, learn } from './app/taste.ts';
import { proposePiece, proposeStyle } from './app/propose.ts';
import type { SoundOptions } from './sound/session.ts';
import { drawTimeline } from './ui/timeline.ts';
import { Recorder, type Recording } from './export/recorder.ts';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const MODE_NAMES: Record<string, string> = {
  ionian: 'major',
  aeolian: 'minor',
  dorian: 'dorian',
  phrygian: 'phrygian',
  mixolydian: 'mixolydian',
  lydian: 'lydian',
  locrian: 'locrian',
  harmonicMinor: 'harmonic minor',
  melodicMinor: 'melodic minor',
};
const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const SECTION_NAMES: Record<string, string> = {
  intro: 'Intro',
  groove: 'Groove',
  build: 'Build',
  drop: 'Drop',
  break: 'Break',
  outro: 'Outro',
  verse: 'Verse',
  pre: 'Pre-chorus',
  chorus: 'Chorus',
  hook: 'Hook',
  bridge: 'Middle eight',
  strip: 'Breakdown',
  drumbreak: 'Drum break',
};

let ctx: AudioContext | null = null;
let player: LivePlayer | null = null;
let recorder: Recorder | null = null;
let recordingSince = 0;
const recordings: Recording[] = [];
let familyId = 'euro-pop';
let seed = newSeed();
/** Changes asked for and not yet reached, shown on the timeline. */
let pending: { tick: number; text: string }[] = [];
let build: { buildFrom: number; drop: number } | null = null;
/** Liked moments in the heard run, as ticks, for the hearts on the timeline. */
let likes: number[] = [];
/** A short message under the timeline, saying what a press just did. */
let notice: { text: string; until: number } | null = null;

function say(text: string, ms = 3500): void {
  notice = { text, until: performance.now() + ms };
}

function newSeed(): number {
  // The seed picks the piece; choosing it at random is the one place randomness isn't from the composer.
  return 1 + Math.floor(Math.random() * 99999);
}

function steering(): Steering {
  const follow = $<HTMLInputElement>('#follow').checked;
  return {
    energy: follow ? null : Number($<HTMLInputElement>('#energy').value),
    mood: Number($<HTMLInputElement>('#mood').value),
    variation: Number($<HTMLInputElement>('#variation').value),
    hook: ($<HTMLSelectElement>('#hook').value || undefined) as SoundOptions['hook'] | undefined,
    evolve: Number($<HTMLInputElement>('#evolve').value),
  };
}

const piece = (): Piece => ({ family: getFamily(familyId), seed });

function log(kind: ResponseKind): void {
  const pos = player?.position();
  respond({ kind, familyId, seed, steering: steering(), section: pos?.section.template, pieceBar: pos?.pieceBar });
  showTaste();
}

/** What the taste model has learned, in words, once it has something to say. */
function showTaste(): void {
  const words = describeTaste(learn(tasteResponses()));
  $('#taste-box').hidden = !words;
  $('#taste').textContent = words ?? '';
}

/** The next piece in the current style: the best of several candidates by craft and taste. */
function propose(): string {
  const s = steering();
  const p = proposePiece({ familyId, taste: learn(tasteResponses()), mood: s.mood, hook: s.hook });
  seed = p.seed;
  lastWhy = p.why;
  return p.why;
}
let lastWhy = '';

function mark(tick: number, text: string): void {
  pending = [...pending.filter((p) => p.text !== text), { tick, text }];
}

function setPlaying(on: boolean): void {
  const play = $<HTMLButtonElement>('#play');
  play.textContent = on ? 'Stop' : 'Play';
  play.setAttribute('aria-pressed', String(on));
  for (const id of ['#next', '#like', '#stay', '#keep', '#build', '#record']) $<HTMLButtonElement>(id).disabled = !on;
  if (!on) setStaying(false);
}

async function playPause(at?: { chapter: number; pieceBar: number }): Promise<void> {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  await ctx.resume();
  if (!player) {
    player = new LivePlayer(ctx);
    recorder = new Recorder(ctx, player.output);
    player.onPlay = (n) => recorder!.played(n);
  }
  if (player.playing) {
    if (recorder?.recording) await toggleRecord();
    player.stop();
    pending = [];
    build = null;
    likes = [];
    setPlaying(false);
    $('#now').textContent = 'Stopped. Press Play to carry on with a new piece.';
    drawIdle();
    return;
  }
  $('#now').textContent = 'Composing…';
  await player.start(piece(), steering(), at);
  log('play');
  setPlaying(true);
  requestAnimationFrame(draw);
}

/** A new piece (a new seed, or a new style) from the next bar line. */
async function switchPiece(kind: ResponseKind | null, label: string): Promise<void> {
  if (!player?.playing) return;
  if (kind) log(kind);
  const why = propose();
  const tick = await player.switchTo(piece(), steering());
  say(why);
  pending = [];
  build = null;
  likes = [];
  setStaying(false);
  mark(tick, label);
}

function setStaying(on: boolean): void {
  const b = $<HTMLButtonElement>('#stay');
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? 'Move on' : 'Stay here';
}

async function steerChanged(label: string): Promise<void> {
  if (!player?.playing) return;
  const tick = await player.steer(steering());
  mark(tick, label);
}

let steerTimer: ReturnType<typeof setTimeout> | null = null;
function steerSoon(label: string): void {
  if (steerTimer) clearTimeout(steerTimer);
  steerTimer = setTimeout(() => void steerChanged(label), 200);
}

function flash(id: string): void {
  const b = $<HTMLButtonElement>(id);
  b.classList.add('flash');
  setTimeout(() => b.classList.remove('flash'), 400);
}

// ---- Drawing --------------------------------------------------------------------------------------------------

function describeNow(): string {
  const pos = player?.position();
  if (!pos) return '';
  const { sketch } = pos.composition;
  const fam = pos.segment.piece.family;
  const key = `${NOTE_NAMES[sketch.scale.tonic]} ${MODE_NAMES[sketch.scale.mode] ?? sketch.scale.mode}`;
  const section = pos.building ? 'Building…' : (SECTION_NAMES[pos.section.template] ?? pos.section.template);
  const inSection = pos.pieceBar - pos.section.startBar + 1;
  const looping = pos.segment.hold ? ' (staying)' : '';
  const round = pos.chapter > 0 ? ` · ${ordinal(pos.chapter + 1)} time round` : '';
  return `${fam.name} · ${key} · ${sketch.bpm} BPM${round} · ${section}${looping}${pos.building ? '' : ` · bar ${inSection} of ${pos.section.bars}`}`;
}


/** The last bar heard, to notice a new time round as it starts. */
let heard: { segment: unknown; chapter: number; composition: Composition } | null = null;

function draw(): void {
  if (!player?.playing) return;
  const pos = player.position();
  if (!pos) {
    requestAnimationFrame(draw);
    return;
  }
  if (heard && heard.segment === pos.segment && pos.chapter > heard.chapter) say(describeRound(heard.composition.sketch, pos.composition.sketch), 6000);
  heard = { segment: pos.segment, chapter: pos.chapter, composition: pos.composition };
  const tick = pos.tick;
  pending = pending.filter((p) => p.tick > tick - BEAT);
  if (build && tick > build.drop + 2 * BAR) build = null;
  const plan = (t: number) => player!.planAt(Math.max(0, t));
  const phaseAt = (t: number): Phase => {
    const p = plan(t);
    if (!p) return 'groove';
    if (p.building) return 'build';
    return p.section.kind === 'drop' || (fullHook(p.section) && p.section.kind !== 'break') ? 'drop' : p.section.kind === 'build' ? 'build' : 'groove';
  };
  const labels: { tick: number; text: string }[] = [];
  const firstBar = Math.max(0, Math.floor(tick / BAR) - 1);
  let prev = plan(firstBar * BAR - 1);
  for (let bar = firstBar; bar < firstBar + 8; bar++) {
    const p = plan(bar * BAR);
    if (!p) continue;
    const name = SECTION_NAMES[p.section.template] ?? p.section.template;
    const samePiece = prev && prev.segment.piece === p.segment.piece;
    if (!prev || bar === 0 || p.chapter !== prev.chapter) {
      // A new time round of the same piece is named, and so is a change of key.
      const lifted = samePiece && p.composition.sketch.scale.tonic !== prev!.composition.sketch.scale.tonic;
      labels.push({ tick: bar * BAR, text: samePiece && bar > 0 ? `${name} · round ${p.chapter + 1}${lifted ? ' · new key' : ''}` : name });
    } else if (p.section.id !== prev.section.id) {
      labels.push({ tick: bar * BAR, text: name });
    }
    prev = p;
  }
  for (const p of pending) labels.push({ tick: p.tick, text: `▸ ${p.text}` });
  likes = likes.filter((t) => t > tick - 2 * BAR);
  drawTimeline($<HTMLCanvasElement>('#timeline'), {
    tick,
    phaseAt,
    progressAt: (t) => {
      const p = plan(t);
      if (!p) return 0;
      if (p.building && p.segment.build) return (Math.floor(t / BAR) - p.segment.build.from + (t % BAR) / BAR) / p.segment.build.bars;
      return (p.pieceBar - p.section.startBar + (t % BAR) / BAR) / p.section.bars;
    },
    originAt: (t) => {
      const p = plan(t);
      return p ? (Math.floor(t / BAR) - (p.pieceBar - p.section.startBar)) * BAR : 0;
    },
    isIntro: () => false,
    buildStart: build?.buildFrom ?? null,
    drop: build?.drop ?? null,
    energyAt: (t) => {
      const p = plan(t);
      return p ? p.composition.intent.at(p.pieceBar * BAR + (t % BAR), 'energy') : 0.5;
    },
    labels,
    hearts: likes,
  });
  $('#now').textContent = describeNow();
  const next = pending[0];
  if (notice && performance.now() > notice.until) notice = null;
  $('#hint').textContent = notice ? notice.text : next ? `Coming up: ${next.text.toLowerCase()} on the next bar line` : '';
  requestAnimationFrame(draw);
}

// ---- Styles and library --------------------------------------------------------------------------------------

const GROUPS = ['Dance', 'Hip-hop', 'Mellow', 'Pop & global'] as const;

function renderStyles(): void {
  const box = $('#styles');
  box.innerHTML = '';
  let row = box;
  const chip = (id: string, label: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = label;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === familyId));
    b.addEventListener('click', () => {
      familyId = id === 'surprise' ? proposeStyle(learn(tasteResponses()), familyId) : id;
      $<HTMLInputElement>('#mood').value = String(getFamily(familyId).intent.mood ?? 0.5);
      renderStyles();
      void switchPiece(null, getFamily(familyId).name.toUpperCase());
    });
    b.title = id === 'surprise' ? 'Any other style' : getFamily(id).description;
    row.append(b);
  };
  for (const group of GROUPS) {
    row = document.createElement('div');
    row.className = 'style-group';
    const name = document.createElement('span');
    name.className = 'style-group-name';
    name.textContent = group;
    row.append(name);
    for (const f of Object.values(FAMILIES)) if (f.group === group) chip(f.id, f.name);
    if (group === GROUPS[GROUPS.length - 1]) chip('surprise', 'Surprise me');
    box.append(row);
  }
}


function renderLibrary(): void {
  const items = library();
  const list = $('#library');
  list.innerHTML = '';
  $('#empty').hidden = items.length > 0;
  for (const k of items) {
    const li = document.createElement('li');
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'kept-play';
    const where = k.place ? ` · ${k.place.chapter > 0 ? `round ${k.place.chapter + 1}, ` : ''}${(SECTION_NAMES[k.place.section] ?? k.place.section).toLowerCase()}` : '';
    play.textContent = `${getFamily(k.familyId).name} #${k.seed}${where}`;
    play.title = `Kept ${new Date(k.keptAt).toLocaleString()}`;
    play.addEventListener('click', () => void playKept(k));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'kept-remove';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${play.textContent}`);
    remove.addEventListener('click', () => {
      forget(k.id);
      renderLibrary();
    });
    li.append(play, remove);
    list.append(li);
  }
}

async function playKept(k: Kept): Promise<void> {
  familyId = k.familyId;
  seed = k.seed;
  $<HTMLInputElement>('#mood').value = String(k.steering.mood);
  $<HTMLInputElement>('#variation').value = String(k.steering.variation);
  $<HTMLInputElement>('#follow').checked = k.steering.energy === null;
  $<HTMLInputElement>('#energy').disabled = k.steering.energy === null;
  if (k.steering.energy !== null) $<HTMLInputElement>('#energy').value = String(k.steering.energy);
  $<HTMLSelectElement>('#hook').value = k.steering.hook ?? '';
  $<HTMLInputElement>('#evolve').value = String(k.steering.evolve ?? 0.5);
  renderStyles();
  const at = k.place ? { chapter: k.place.chapter, pieceBar: k.place.pieceBar } : undefined;
  if (player?.playing) {
    const tick = await player.switchTo(piece(), steering(), at);
    pending = [];
    likes = [];
    setStaying(false);
    mark(tick, 'KEPT PIECE');
  } else {
    await playPause(at);
  }
}

// ---- Recording ----------------------------------------------------------------------------------------------

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

function showRecordButton(): void {
  const b = $<HTMLButtonElement>('#record');
  const on = !!recorder?.recording;
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? `■ Stop ${clock((performance.now() - recordingSince) / 1000)}` : '● Record';
  if (on) setTimeout(showRecordButton, 250);
}

async function toggleRecord(): Promise<void> {
  if (!recorder) return;
  if (!recorder.recording) {
    await recorder.start();
    recordingSince = performance.now();
    log('record');
    showRecordButton();
    say('Recording what you hear. Press again to stop: you’ll get a mastered WAV and a MIDI file.');
    return;
  }
  const n = recordings.length + 1;
  const name = `Kumobeat recording ${n}`;
  const finishing = recorder.stop(name);
  showRecordButton();
  say('Mastering the recording…', 20000);
  const rec = await finishing;
  if (!rec) {
    say('That recording was too short to keep.');
    return;
  }
  recordings.push(rec);
  renderRecordings();
  say(`Recorded ${clock(rec.seconds)}, mastered to ${rec.lufs.toFixed(1)} LUFS. Download it below.`);
}

function renderRecordings(): void {
  $('#recordings-box').hidden = recordings.length === 0;
  const list = $('#recordings');
  list.innerHTML = '';
  recordings.forEach((r, i) => {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'kept-play';
    label.textContent = `${r.name} · ${clock(r.seconds)}`;
    const file = `kumobeat-recording-${i + 1}`;
    const link = (blob: Blob, ext: string, text: string) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${file}.${ext}`;
      a.textContent = text;
      return a;
    };
    li.append(label, link(r.wav, 'wav', 'WAV'), link(r.midi, 'mid', 'MIDI'));
    list.append(li);
  });
}

// ---- Wiring ---------------------------------------------------------------------------------------------------

$<HTMLButtonElement>('#play').addEventListener('click', () => {
  // A fresh start gets a fresh proposal; stopping doesn't.
  if (!player?.playing) say(propose());
  void playPause();
});
$<HTMLButtonElement>('#forget-taste').addEventListener('click', () => {
  forgetTaste();
  showTaste();
  say('Forgotten: Kumobeat starts learning your taste afresh.');
});
$<HTMLButtonElement>('#record').addEventListener('click', () => void toggleRecord());
$<HTMLButtonElement>('#next').addEventListener('click', () => void switchPiece('skip', 'NEXT PIECE'));
$<HTMLButtonElement>('#keep').addEventListener('click', () => {
  const pos = player?.position();
  const place = pos && pos.segment.piece.seed === seed ? { chapter: pos.chapter, pieceBar: pos.section.startBar, section: pos.section.template } : undefined;
  keep(familyId, seed, steering(), place);
  log('keep');
  flash('#keep');
  renderLibrary();
  say(`Kept: ${getFamily(familyId).name} #${seed}, with your settings and where you were. It’s in the Kept list below.`);
});
$<HTMLButtonElement>('#like').addEventListener('click', () => {
  const pos = player?.position();
  if (!pos) return;
  log('like');
  likes.push(pos.tick);
  flash('#like');
  const where = SECTION_NAMES[pos.section.template] ?? pos.section.template;
  say(`♥ Liked: this moment in the ${where.toLowerCase()}. Your likes are remembered, so Kumobeat can learn what you enjoy.`);
});
$<HTMLButtonElement>('#stay').addEventListener('click', () => {
  if (!player?.playing) return;
  const on = !player.staying;
  log('stay');
  const tick = player.stay(on);
  setStaying(on);
  mark(tick, on ? 'STAY' : 'MOVE ON');
  say(on ? 'Staying in this section: it loops, still varying, until you press Move on.' : 'Moving on: the piece carries on from here.');
});
$<HTMLButtonElement>('#build').addEventListener('click', () => {
  if (!player?.playing) return;
  log('build');
  build = player.buildAndDrop(2);
  pending = [];
  setStaying(false);
});
$<HTMLInputElement>('#follow').addEventListener('change', (e) => {
  $<HTMLInputElement>('#energy').disabled = (e.currentTarget as HTMLInputElement).checked;
  steerSoon('ENERGY');
});
$<HTMLInputElement>('#energy').addEventListener('input', () => steerSoon('ENERGY'));
$<HTMLInputElement>('#mood').addEventListener('input', () => steerSoon('MOOD'));
$<HTMLInputElement>('#variation').addEventListener('input', () => steerSoon('VARIATION'));
$<HTMLInputElement>('#evolve').addEventListener('input', () => steerSoon('EVOLVE'));
$<HTMLSelectElement>('#hook').addEventListener('change', () => steerSoon('HOOK SOUND'));
document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.repeat) return;
  const click = (id: string) => {
    e.preventDefault();
    const b = $<HTMLButtonElement>(id);
    if (!b.disabled) b.click();
  };
  if (e.code === 'Space') click('#play');
  else if (e.key === 'n' || e.key === 'N') click('#next');
  else if (e.key === 'k' || e.key === 'K') click('#keep');
  else if (e.key === 'l' || e.key === 'L') click('#like');
  else if (e.key === 's' || e.key === 'S') click('#stay');
  else if (e.key === 'r' || e.key === 'R') click('#record');
  else if (e.key === 'b' || e.key === 'B') click('#build');
});

/** Before anything plays, the timeline invites a press rather than sitting empty. */
function drawIdle(): void {
  const canvas = $<HTMLCanvasElement>('#timeline');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const css = getComputedStyle(document.documentElement);
  g.fillStyle = css.getPropertyValue('--muted').trim() || '#888';
  g.font = '600 15px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('Press Play, and the music appears here as it’s made: one block per beat, height for energy.', canvas.clientWidth / 2, canvas.clientHeight / 2);
}

const more = $<HTMLDetailsElement>('#more');
try {
  more.open = localStorage.getItem('kumobeat.more') === 'open';
} catch {
  // No storage: the panel starts closed.
}
more.addEventListener('toggle', () => {
  try {
    localStorage.setItem('kumobeat.more', more.open ? 'open' : 'closed');
  } catch {
    // Not remembered; that's fine.
  }
});

renderStyles();
renderLibrary();
showTaste();
$<HTMLInputElement>('#mood').value = String(getFamily(familyId).intent.mood ?? 0.5);
drawIdle();

// A read-only handle for the browser checks.
declare global {
  interface Window {
    kumobeat?: { state: () => unknown; player: () => LivePlayer | null };
  }
}
window.kumobeat = {
  player: () => player,
  state: () => ({ recording: recorder?.recording ?? false, recordings: recordings.map((r) => ({ name: r.name, seconds: r.seconds, lufs: r.lufs, wav: r.wav.size, midi: r.midi.size })), playing: player?.playing ?? false, familyId, seed, pending, build, likes, staying: player?.staying ?? false, why: lastWhy, taste: $('#taste').textContent, hint: $('#hint').textContent, now: describeNow() }),
};
