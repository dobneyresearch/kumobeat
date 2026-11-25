// The step grid under the lid (steps 10 and 14, 25 Nov): what each player plays, step by step, as it plays: a lane a
// player, the drums a line for each piece of the kit, the tune and the bass by their height, chords as blocks. Read
// only; each lane has its own new take and lock.

import type { Sketch, NoteEvent, PlannedSection } from '../compose/types.ts';
import { PPQ } from '../core/time.ts';
import { chordAt } from '../compose/plan.ts';

const BAR = 4 * PPQ;
export type Lane = 'drums' | 'bass' | 'rhythm' | 'pad' | 'tune' | 'arrange';
export const LANES: { id: Lane; name: string }[] = [
  { id: 'drums', name: 'Drums' },
  { id: 'bass', name: 'Bass' },
  { id: 'rhythm', name: 'Rhythm' },
  { id: 'pad', name: 'Pad' },
  { id: 'tune', name: 'Tune' },
  { id: 'arrange', name: 'Arrangement' },
];

/** The lane a note is in (the keys' little answers to the tune are the arrangement's). */
export function laneOf(e: NoteEvent): Lane {
  switch (e.role) {
    case 'drums':
      return 'drums';
    case 'bass':
      return 'bass';
    case 'chords':
      return e.voice === 'answer' ? 'arrange' : 'rhythm';
    case 'texture':
      return 'pad';
    case 'hook':
      return 'tune';
    default:
      return 'arrange';
  }
}

const KIT: [string, string][] = [
  ['crash', 'Crash'], ['ride', 'Ride'], ['openhat', 'Open hat'], ['hat', 'Hat'], ['pedalhat', 'Foot hat'], ['shaker', 'Shaker'], ['perc', 'Percussion'], ['conga', 'Conga'], ['tom', 'Toms'], ['clap', 'Clap'], ['snare', 'Snare'], ['kick', 'Kick'],
];
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteName = (p: number): string => `${NAMES[((p % 12) + 12) % 12]}${Math.floor(p / 12) - 1}`;

/** A mark in the grid: where it starts and how long it is, in bars from the first shown; `at` 0–1 up its line. */
export interface Cell {
  start: number;
  length: number;
  velocity: number;
  at: number;
  label: string;
  /** How many notes it stands for. */
  notes: number;
}
export interface Line {
  lane: Lane;
  name: string;
  /** Tall lines place their notes by height. */
  tall: boolean;
  cells: Cell[];
}
export interface GridBar {
  sketch: Sketch;
  section: PlannedSection;
  pieceBar: number;
  /** The bar's notes, ticks the piece's own. */
  events: readonly NoteEvent[];
}

/** The lines of some bars: every note in exactly one mark. */
export function gridOf(bars: readonly GridBar[]): Line[] {
  const all = bars.flatMap((b, i) => b.events.map((e) => ({ e, start: i + (e.tick - b.pieceBar * BAR) / BAR, length: Math.max(0.01, e.length / BAR) })));
  const lines: Line[] = [];
  const kit = all.filter((x) => laneOf(x.e) === 'drums');
  for (const voice of new Set([...KIT.map((k) => k[0]), ...kit.map((x) => x.e.voice ?? 'perc')])) {
    const here = kit.filter((x) => (x.e.voice ?? 'perc') === voice);
    if (!here.length) continue;
    const name = KIT.find((k) => k[0] === voice)?.[1] ?? voice;
    lines.push({ lane: 'drums', name, tall: false, cells: here.map((x) => ({ start: x.start, length: 1 / 20, velocity: x.e.velocity, at: 0, label: `${name}, ${Math.round(100 * x.e.velocity)}%`, notes: 1 })) });
  }
  for (const lane of ['bass', 'rhythm', 'pad', 'tune', 'arrange'] as const) {
    const here = all.filter((x) => laneOf(x.e) === lane);
    if (!here.length) continue;
    const name = LANES.find((l) => l.id === lane)!.name;
    if (lane === 'rhythm' || lane === 'pad') {
      // (A chord's notes together, strummed or not: one mark.)
      const strokes = new Map<string, typeof here>();
      for (const x of here) {
        const key = `${Math.round(x.start * 64)}`;
        strokes.set(key, [...(strokes.get(key) ?? []), x]);
      }
      const cells = [...strokes.values()].map((g) => {
        const pitches = [...new Set(g.map((x) => x.e.pitch))].sort((a, b) => a - b);
        const muted = g.every((x) => x.e.stroke?.mute);
        return { start: Math.min(...g.map((x) => x.start)), length: Math.max(...g.map((x) => x.length)), velocity: Math.max(...g.map((x) => x.e.velocity)), at: 0, label: `${muted ? 'Muted: ' : ''}${pitches.map(noteName).join(' ')}`, notes: g.length };
      });
      lines.push({ lane, name, tall: false, cells });
      continue;
    }
    const lo = Math.min(...here.map((x) => x.e.pitch));
    const hi = Math.max(...here.map((x) => x.e.pitch));
    lines.push({
      lane,
      name,
      tall: true,
      cells: here.map((x) => ({ start: x.start, length: x.length, velocity: x.e.velocity, at: hi > lo ? (x.e.pitch - lo) / (hi - lo) : 0.5, label: `${noteName(x.e.pitch)}${x.e.voice ? ` (${x.e.voice})` : ''}${x.e.sing?.text ? ` “${x.e.sing.text}”` : ''}, ${Math.round(100 * x.e.velocity)}%`, notes: 1 })),
    });
  }
  return lines;
}

/** The steps a bar is counted in. */
export const stepsOf = (sketch: Sketch): number => (sketch.meter ? 12 : 16);

export interface GridPlace {
  bars: GridBar[];
  /** Where the music is, in bars from the first shown, if it is among them. */
  at: number | null;
  locked: ReadonlySet<Lane>;
}

const LABEL_W = 92;
const SMALL = 13;
const TALL = 44;
const HEAD = 34;
const COLOURS: Record<Lane, string> = { drums: '#8a8f99', bass: '#e8590c', rhythm: '#2f9e8f', pad: '#5c7cfa', tune: '#d6336c', arrange: '#9c6ade' };

export class StepGridView {
  private lines: Line[] = [];
  private bars: GridBar[] = [];
  private key = '';
  private still: HTMLCanvasElement | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointermove', (e) => (canvas.title = this.labelAt(e) ?? ''));
  }

  private layout(): { y: number; h: number; line: Line }[] {
    let y = HEAD;
    let lane: Lane | null = null;
    return this.lines.map((line) => {
      if (lane !== null && lane !== line.lane) y += 5;
      lane = line.lane;
      const h = line.tall ? TALL : SMALL;
      const at = { y, h, line };
      y += h + 1;
      return at;
    });
  }

  private labelAt(e: PointerEvent): string | null {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left - LABEL_W) / Math.max(1, r.width - LABEL_W)) * this.bars.length;
    const y = e.clientY - r.top;
    const row = this.layout().find((l) => y >= l.y && y < l.y + l.h);
    if (!row) return null;
    const hits = row.line.cells.filter((c) => x >= c.start && x <= c.start + Math.max(c.length, 0.03));
    return hits.map((c) => c.label).join(' · ') || null;
  }

  /** The lines shown now (for checks). */
  get shown(): readonly Line[] {
    return this.lines;
  }

  draw(place: GridPlace | null): void {
    const c = this.canvas;
    const g = c.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(240, c.clientWidth);
    const css = getComputedStyle(document.documentElement);
    const token = (n: string, or: string) => css.getPropertyValue(n).trim() || or;
    if (!place || !place.bars.length) {
      this.key = '';
      this.lines = [];
      this.bars = [];
      c.width = Math.round(width * dpr);
      c.height = Math.round(48 * dpr);
      c.style.height = '48px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = token('--muted', '#6b6f78');
      g.font = '12px system-ui, sans-serif';
      g.fillText('The steps appear when the music plays.', 8, 24);
      return;
    }
    const key = `${width}/${dpr}/${token('--bg', '')}/${[...place.locked].join()}/${place.bars.map((b) => `${b.sketch.familyId}${b.sketch.seed}.${b.sketch.chapter ?? 0}.${b.pieceBar}.${b.events.length}.${b.events.reduce((h, e) => (h * 31 + e.tick + 7 * e.pitch + Math.round(1000 * e.velocity)) | 0, 0)}`).join()}`;
    if (key !== this.key || !this.still) {
      this.bars = place.bars;
      this.lines = gridOf(place.bars);
      this.key = key;
      this.still = this.render(width, dpr, token, place.locked);
    }
    const height = this.still.height / dpr;
    if (c.width !== this.still.width || c.height !== this.still.height) {
      c.width = this.still.width;
      c.height = this.still.height;
      c.style.height = `${height}px`;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(this.still, 0, 0);
    if (place.at === null) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const x = LABEL_W + (place.at / place.bars.length) * (width - LABEL_W);
    g.fillStyle = token('--ink', '#1d1f24');
    g.fillRect(x - 1, HEAD - 6, 2, height - HEAD + 4);
  }

  private render(width: number, dpr: number, token: (n: string, or: string) => string, locked: ReadonlySet<Lane>): HTMLCanvasElement {
    const rows = this.layout();
    const last = rows[rows.length - 1];
    const height = (last ? last.y + last.h : HEAD) + 6;
    const out = document.createElement('canvas');
    out.width = Math.round(width * dpr);
    out.height = Math.round(height * dpr);
    const g = out.getContext('2d')!;
    g.scale(dpr, dpr);
    const ink = token('--ink', '#1d1f24');
    const muted = token('--muted', '#6b6f78');
    const line = token('--line', '#d9d6cf');
    const w = width - LABEL_W;
    const barW = w / this.bars.length;
    g.textBaseline = 'middle';
    // The bars: their section as it starts, their number and chord, and the steps, the beats heavier.
    this.bars.forEach((b, i) => {
      const x = LABEL_W + i * barW;
      const steps = stepsOf(b.sketch);
      const perBeat = b.sketch.meter?.name === '6/8' ? 6 : 4;
      for (let s = 0; s < steps; s++) {
        g.globalAlpha = s === 0 ? 1 : s % perBeat === 0 ? 0.7 : 0.25;
        g.fillStyle = s === 0 ? muted : line;
        g.fillRect(x + (s / steps) * barW, HEAD - 4, 1, height - HEAD);
      }
      g.globalAlpha = 1;
      g.fillStyle = muted;
      g.font = '11px system-ui, sans-serif';
      const from = b.section.startBar;
      g.fillText(`${i === 0 || this.bars[i - 1]!.section.id !== b.section.id ? `${b.section.template} · ` : ''}bar ${b.pieceBar - from + 1} of ${b.section.bars}`, x + 4, 8);
      g.fillStyle = ink;
      g.font = '600 12px system-ui, sans-serif';
      g.fillText(chordAt(b.sketch, b.pieceBar).symbol, x + 4, 23);
    });
    for (const { y, h, line: l } of rows) {
      g.globalAlpha = 0.06;
      g.fillStyle = ink;
      g.fillRect(LABEL_W, y, w, h);
      g.globalAlpha = 1;
      g.fillStyle = l.lane === 'drums' ? muted : ink;
      g.font = '11px system-ui, sans-serif';
      g.fillText(`${l.name}${locked.has(l.lane) && l.lane !== 'drums' ? ' 🔒' : ''}`, 6, y + (l.tall ? 8 : h / 2));
      g.fillStyle = COLOURS[l.lane];
      for (const c of l.cells) {
        const x = LABEL_W + c.start * barW;
        const cw = Math.max(2, Math.min(c.length * barW - 1, LABEL_W + w - x));
        const ch = l.tall ? 5 : h - 2;
        g.globalAlpha = 0.25 + 0.75 * Math.min(1, c.velocity);
        g.fillRect(x, l.tall ? y + (1 - c.at) * (h - ch) : y + 1, cw, ch);
      }
      g.globalAlpha = 1;
    }
    return out;
  }
}
