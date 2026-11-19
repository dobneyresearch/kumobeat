// A scrolling timeline of the music, one block per beat: the first sketch of Kumobeat's mood blocks.
// Height is energy; colour moves from cool (groove) through warm (build) to hot (drop). The playhead stays put and
// the music flows past it, so what's coming (a build that has been asked for, the drop) is visible before it's heard.

import { BAR, BEAT, type Phase } from '../engine/build-drop.ts';
import { drawBadge, type Reaction } from './reactions.ts';

export interface TimelineState {
  /** The position being heard, in ticks. */
  tick: number;
  phaseAt(tick: number): Phase;
  /** Build progress 0–1 at a tick (only asked during a build). */
  progressAt(tick: number): number;
  /** The tick bar 1 counts from at a given tick. */
  originAt(tick: number): number;
  /** Ticks of the intro, which plays with less energy. */
  isIntro(tick: number): boolean;
  buildStart: number | null;
  drop: number | null;
  /** Energy 0–1 at a tick, when the music provides it (otherwise each phase has a fixed height). */
  energyAt?(tick: number): number;
  /** Labels along the top, e.g. section names. */
  labels?: { tick: number; text: string }[];
  /** The colour of the scenery at a tick, when it is a detour (null on the motorway): a strip along the floor. */
  sceneAt?(tick: number): string | null;
  /** Moments the listener reacted to: a badge for each, scrolling away with the music. */
  reactions?: { tick: number; reaction: Reaction }[];
  /**
   * The like dial: where it is now and its trace so far, drawn as a line across the timeline (high is "love it").
   * `touched` is false until the listener first moves it; the line is then faint.
   */
  dial?: { value: number; trace: { tick: number; value: number }[]; touched: boolean };
}

const BARS_BEHIND = 1;
const BARS_AHEAD = 6;

function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (a: [number, number, number], b: [number, number, number], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(',')})`;

function toHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s, l];
}

/**
 * Blend two colours by hue, always turning the "warming" way (blue → violet → pink → orange), so the middle of a
 * build glows rather than going muddy as a straight RGB blend would.
 */
function heat(a: [number, number, number], b: [number, number, number], t: number): string {
  const [h1, s1, l1] = toHsl(a);
  let [h2, s2, l2] = toHsl(b);
  if (h2 < h1) h2 += 360;
  const h = (h1 + (h2 - h1) * t) % 360;
  return `hsl(${h.toFixed(1)} ${((s1 + (s2 - s1) * t) * 100).toFixed(1)}% ${((l1 + (l2 - l1) * t) * 100).toFixed(1)}%)`;
}

export function drawTimeline(canvas: HTMLCanvasElement, s: TimelineState): void {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, width, height);

  const cool = hexToRgb(token('--cool', '#4c6ef5'));
  const warm = hexToRgb(token('--warm', '#f59f00'));
  const hot = hexToRgb(token('--hot', '#f03e3e'));
  const muted = token('--line', '#d9d6cf');
  const ink = token('--ink', '#1d1f24');

  const span = (BARS_BEHIND + BARS_AHEAD) * BAR;
  const from = s.tick - BARS_BEHIND * BAR;
  const x = (tick: number) => ((tick - from) / span) * width;
  const top = 26;
  const floor = height - 8;
  const usable = floor - top;
  const beatWidth = (BEAT / span) * width;

  // A block per beat.
  for (let beat = Math.floor(from / BEAT); beat * BEAT < from + span; beat++) {
    const t = beat * BEAT;
    const phase = s.phaseAt(t + 1);
    let energy: number;
    let colour: string;
    if (phase === 'groove') {
      energy = s.energyAt ? 0.15 + 0.6 * s.energyAt(t) : s.isIntro(t) ? 0.3 : 0.45;
      colour = mix(cool, cool, 0);
    } else if (phase === 'build') {
      const p = s.progressAt(t);
      energy = 0.45 + 0.35 * p;
      colour = heat(cool, warm, Math.min(1, p * 1.15));
    } else if (phase === 'gap') {
      energy = 0.04;
      colour = muted;
    } else {
      // The drop is the peak: the tallest blocks, in the hottest colour, brightest on its first bar.
      const sinceDrop = s.drop !== null ? t - s.drop : BAR;
      energy = sinceDrop < BAR ? 1 : 0.92;
      colour = mix(hot, hot, 0);
    }
    const h = Math.max(3, energy * usable);
    g.globalAlpha = t + BEAT <= s.tick ? 0.35 : 1;
    g.fillStyle = colour;
    const bx = x(t) + 1.5;
    const bw = Math.max(2, beatWidth - 3);
    g.beginPath();
    g.roundRect(bx, floor - h, bw, h, Math.min(4, bw / 3));
    g.fill();
  }
  g.globalAlpha = 1;

  // The scenery: a coloured strip under the blocks wherever the piece is on a detour, so it shows coming.
  if (s.sceneAt) {
    for (let beat = Math.floor(from / BEAT); beat * BEAT < from + span; beat++) {
      const colour = s.sceneAt(beat * BEAT + 1);
      if (!colour) continue;
      g.globalAlpha = beat * BEAT + BEAT <= s.tick ? 0.4 : 0.9;
      g.fillStyle = colour;
      g.fillRect(x(beat * BEAT), floor + 2, beatWidth + 0.5, 5);
    }
    g.globalAlpha = 1;
  }

  // Bar lines and numbers, counted from the latest drop.
  g.font = '600 11px system-ui, sans-serif';
  g.textBaseline = 'top';
  for (let tick = Math.floor(from / BEAT) * BEAT; tick < from + span; tick += BEAT) {
    const origin = s.originAt(tick);
    if ((tick - origin) % BAR !== 0) continue;
    g.fillStyle = muted;
    g.fillRect(x(tick) - 0.5, top - 6, 1, floor - top + 6);
    g.fillStyle = ink;
    g.globalAlpha = 0.55;
    g.fillText(String((tick - origin) / BAR + 1), x(tick) + 3, 2);
    g.globalAlpha = 1;
  }

  // Markers for what has been asked for.
  const marker = (tick: number, text: string, colour: string) => {
    const mx = x(tick);
    if (mx < 0 || mx > width) return;
    g.strokeStyle = colour;
    g.lineWidth = 2;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(mx, top - 6);
    g.lineTo(mx, floor);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = colour;
    g.font = '700 12px system-ui, sans-serif';
    const w = g.measureText(text).width + 10;
    g.beginPath();
    g.roundRect(mx - w / 2, 2, w, 18, 9);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.fillText(text, mx, 5);
    g.textAlign = 'left';
  };
  for (const l of s.labels ?? []) {
    const lx = x(l.tick);
    if (lx < -40 || lx > width) continue;
    g.fillStyle = ink;
    g.globalAlpha = 0.8;
    g.font = '600 12px system-ui, sans-serif';
    g.fillText(l.text, Math.max(2, lx + 3), 13);
    g.globalAlpha = 1;
  }
  for (const r of s.reactions ?? []) {
    const rx = x(r.tick);
    if (rx < -12 || rx > width + 12) continue;
    drawBadge(g, r.reaction, rx, floor - 12, 20, token('--surface', '#fff'));
  }
  if (s.buildStart !== null && s.buildStart > s.tick - BEAT) marker(s.buildStart, 'BUILD', mix(warm, warm, 0));
  if (s.drop !== null && s.drop > s.tick - BEAT) marker(s.drop, 'DROP', mix(hot, hot, 0));

  // The like line: the dial's trace behind the playhead and where it is now, so turning the dial is seen at once.
  const px = x(s.tick);
  if (s.dial) {
    const dy = (v: number) => top + 4 + (1 - v) * (usable - 8);
    const line = token('--like', '#2f9e44');
    const points = [...s.dial.trace.filter((p) => p.tick > from - BEAT && p.tick < s.tick), { tick: s.tick, value: s.dial.value }];
    g.globalAlpha = s.dial.touched ? 1 : 0.35;
    g.lineJoin = 'round';
    for (const [w, colour] of [[6, token('--surface', '#fff')], [3, line]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = w;
      g.beginPath();
      points.forEach((p, i) => (i ? g.lineTo(x(p.tick), dy(p.value)) : g.moveTo(Math.max(0, x(p.tick)), dy(p.value))));
      g.stroke();
    }
    // Ahead of the playhead, a faint guide at the dial's level.
    g.setLineDash([3, 5]);
    g.lineWidth = 1.5;
    g.strokeStyle = line;
    g.globalAlpha *= 0.5;
    g.beginPath();
    g.moveTo(px, dy(s.dial.value));
    g.lineTo(width, dy(s.dial.value));
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = s.dial.touched ? 1 : 0.35;
    g.fillStyle = line;
    g.beginPath();
    g.arc(px, dy(s.dial.value), 6, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }

  // The playhead, with a pulse on every beat.
  const intoBeat = ((s.tick % BEAT) + BEAT) % BEAT / BEAT;
  g.fillStyle = ink;
  g.fillRect(px - 1, top - 6, 2, floor - top + 10);
  g.globalAlpha = 1 - intoBeat;
  g.beginPath();
  g.arc(px, floor - 4 - (1 - intoBeat) * 6, 4 + (1 - intoBeat) * 5, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}
