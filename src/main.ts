// Kumobeat, the toy: it plays, you steer and respond. Every press lands on the next bar line and shows on the
// timeline at once (show the future); every response is remembered for the taste model.

import { BAR, LivePlayer, type Piece, type Steering } from './engine/live.ts';
import { fullHook } from './compose/players.ts';
import { BEAT, type Phase } from './engine/build-drop.ts';
import { FAMILIES, family as getFamily } from './families/index.ts';
import { keep, library, respond, forget, type Kept, type ResponseKind } from './app/store.ts';
import type { SoundOptions } from './sound/session.ts';
import { drawTimeline } from './ui/timeline.ts';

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
}

function mark(tick: number, text: string): void {
  pending = [...pending.filter((p) => p.text !== text), { tick, text }];
}

function setPlaying(on: boolean): void {
  const play = $<HTMLButtonElement>('#play');
  play.innerHTML = on ? 'Stop <kbd>Space</kbd>' : 'Play <kbd>Space</kbd>';
  play.setAttribute('aria-pressed', String(on));
  for (const id of ['#next', '#like', '#stay', '#keep', '#build']) $<HTMLButtonElement>(id).disabled = !on;
  if (!on) setStaying(false);
}

async function playPause(): Promise<void> {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  await ctx.resume();
  player ??= new LivePlayer(ctx);
  if (player.playing) {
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
  await player.start(piece(), steering());
  log('play');
  setPlaying(true);
  requestAnimationFrame(draw);
}

/** A new piece (a new seed, or a new style) from the next bar line. */
async function switchPiece(kind: ResponseKind | null, label: string): Promise<void> {
  if (!player?.playing) return;
  if (kind) log(kind);
  seed = newSeed();
  const tick = await player.switchTo(piece(), steering());
  pending = [];
  build = null;
  likes = [];
  setStaying(false);
  mark(tick, label);
}

function setStaying(on: boolean): void {
  const b = $<HTMLButtonElement>('#stay');
  b.setAttribute('aria-pressed', String(on));
  b.innerHTML = on ? 'Move on <kbd>S</kbd>' : 'Stay here <kbd>S</kbd>';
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

function ordinal(n: number): string {
  const words = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  return words[n - 1] ?? `${n}th`;
}

function draw(): void {
  if (!player?.playing) return;
  const pos = player.position();
  if (!pos) {
    requestAnimationFrame(draw);
    return;
  }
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

function renderStyles(): void {
  const box = $('#styles');
  box.innerHTML = '';
  const chip = (id: string, label: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = label;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === familyId));
    b.addEventListener('click', () => {
      familyId = id === 'surprise' ? pickOther() : id;
      $<HTMLInputElement>('#mood').value = String(getFamily(familyId).intent.mood ?? 0.5);
      renderStyles();
      void switchPiece(null, getFamily(familyId).name.toUpperCase());
    });
    box.append(b);
  };
  for (const f of Object.values(FAMILIES)) chip(f.id, f.name);
  chip('surprise', 'Surprise me');
}

function pickOther(): string {
  const ids = Object.keys(FAMILIES).filter((id) => id !== familyId);
  return ids[Math.floor(Math.random() * ids.length)]!;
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
    play.textContent = `${getFamily(k.familyId).name} #${k.seed}`;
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
  if (player?.playing) {
    const tick = await player.switchTo(piece(), steering());
    pending = [];
    likes = [];
    setStaying(false);
    mark(tick, 'KEPT PIECE');
  } else {
    await playPause();
  }
}

// ---- Wiring ---------------------------------------------------------------------------------------------------

$<HTMLButtonElement>('#play').addEventListener('click', () => void playPause());
$<HTMLButtonElement>('#next').addEventListener('click', () => void switchPiece('skip', 'NEXT PIECE'));
$<HTMLButtonElement>('#keep').addEventListener('click', () => {
  keep(familyId, seed, steering());
  log('keep');
  flash('#keep');
  renderLibrary();
  say(`Kept: ${getFamily(familyId).name} #${seed}, with your mood, variation and hook sound. It’s in the Kept list below.`);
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

renderStyles();
renderLibrary();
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
  state: () => ({ playing: player?.playing ?? false, familyId, seed, pending, build, likes, staying: player?.staying ?? false, hint: $('#hint').textContent, now: describeNow() }),
};
