// The noise map under the lid (step 42): two strips over the bars of the piece. Above, the touch: each player's areas
// of tighter (cool) and looser (warm) playing. Below, the composer's leans: for each kind of choice, plainer (cool) or
// bolder (warm). A cursor shows where the music is. Drag across the strips to paint bars tighter, or looser.

import { NOISE_MAP, paint, looseness, noiseMapChanged } from '../core/noisemap.ts';
import { phraseLean } from '../core/order.ts';
import { PPQ } from '../core/time.ts';

const BAR = 4 * PPQ;

/** The players drawn, with their row in the touch field (as the sound session numbers them). */
const PLAYERS: [string, number][] = [
  ['Drums', 2],
  ['Bass', 5],
  ['Chords', 6],
  ['Pad', 7],
  ['Tune', 8],
  ['Hand percussion', 9],
  ['Backing', 12],
  ['Accents', 13],
];

/** The composer's choices drawn, by the name its leans go by. */
const CHOICES: [string, string][] = [
  ['Scat', 'scat'],
  ['Phrasing', 'sing'],
  ['Bass fills', 'bass'],
  ['Strums', 'strum'],
  ['Arranging', 'arrange'],
  ['Chord swaps', 'harmony'],
  ['Silences', 'silence'],
  ['Swing', 'swing'],
];

export interface NoiseMapPlace {
  /** The piece's seed (the touch) and the time round's (the leans). */
  seed: number;
  leanSeed: number;
  bars: number;
  /** Where the music is, in bars of the piece (fractional). */
  at: number;
  sections: { startBar: number; bars: number; name: string }[];
}

const LABEL_W = 112;
const ROW = 11;
const GAP = 18;

function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** Cool (−1) through the surface (0) to warm (+1). */
function shade(v: number, cool: [number, number, number], warm: [number, number, number], mid: [number, number, number]): string {
  const t = Math.max(-1, Math.min(1, v));
  const to = t < 0 ? cool : warm;
  const k = Math.abs(t);
  const c = mid.map((m, i) => Math.round(m + (to[i]! - m) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function rgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : [128, 128, 128];
}

export class NoiseMapView {
  private place: NoiseMapPlace | null = null;
  private grid: HTMLCanvasElement | null = null;
  private gridKey = '';
  private painting: { sign: number; last: number } | null = null;
  /** Paint looser (+1) or tighter (−1) when dragging; Shift flips it. */
  brush = -1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      const bar = this.barAt(e);
      if (bar === null) return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // (A pointer that can't be captured still paints.)
      }
      this.painting = { sign: e.shiftKey ? -this.brush : this.brush, last: -1 };
      this.paintBar(bar);
    });
    canvas.addEventListener('pointermove', (e) => {
      const bar = this.barAt(e);
      if (this.painting && bar !== null) this.paintBar(bar);
    });
    const end = () => {
      if (this.painting) noiseMapChanged();
      this.painting = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  private barAt(e: PointerEvent): number | null {
    if (!this.place) return null;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left - LABEL_W;
    const w = r.width - LABEL_W;
    if (x < 0 || w <= 0) return null;
    return Math.min(this.place.bars - 1, Math.floor((x / w) * this.place.bars));
  }

  private paintBar(bar: number): void {
    if (!this.painting || bar === this.painting.last) return;
    this.painting.last = bar;
    paint(bar, 0.5 * this.painting.sign);
    this.gridKey = '';
  }

  /** Forget the drawn grid (the map changed). */
  invalidate(): void {
    this.gridKey = '';
  }

  draw(place: NoiseMapPlace | null): void {
    this.place = place;
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(240, c.clientWidth);
    const height = (PLAYERS.length + CHOICES.length) * ROW + 2 * GAP + 8;
    if (c.width !== Math.round(width * dpr) || c.height !== Math.round(height * dpr)) {
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
      c.style.height = `${height}px`;
      this.gridKey = '';
    }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    if (!place) {
      g.fillStyle = token('--muted', '#6b6f78');
      g.font = '12px system-ui, sans-serif';
      g.fillText('The map appears when the music plays.', 8, 20);
      return;
    }
    const paintKey = [...NOISE_MAP.paint].map(([b, v]) => `${b}:${v.toFixed(2)}`).join(',');
    const key = `${place.seed}/${place.leanSeed}/${place.bars}/${NOISE_MAP.reroll}/${NOISE_MAP.scale}/${paintKey}/${width}/${dpr}/${token('--bg', '')}`;
    if (key !== this.gridKey || !this.grid) {
      this.grid = this.render(place, width, height, dpr);
      this.gridKey = key;
    }
    g.drawImage(this.grid, 0, 0, width, height);
    // The cursor: where the music is.
    const w = width - LABEL_W;
    const x = LABEL_W + (Math.max(0, Math.min(place.bars, place.at)) / place.bars) * w;
    g.strokeStyle = token('--ink', '#1d1f24');
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, GAP - 4);
    g.lineTo(x, height - 2);
    g.stroke();
  }

  private render(place: NoiseMapPlace, width: number, height: number, dpr: number): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = Math.round(width * dpr);
    out.height = Math.round(height * dpr);
    const g = out.getContext('2d')!;
    g.scale(dpr, dpr);
    const cool = rgb(token('--cool', '#4c6ef5'));
    const warm = rgb(token('--hot', '#f76707'));
    const mid = rgb(token('--surface', '#ffffff'));
    const ink = token('--ink', '#1d1f24');
    const muted = token('--muted', '#6b6f78');
    const line = token('--line', '#d9d6cf');
    const w = width - LABEL_W;
    const cols = Math.min(place.bars * 4, Math.floor(w / 2));
    const colW = w / cols;
    g.font = '11px system-ui, sans-serif';
    g.textBaseline = 'middle';

    const heading = (y: number, text: string) => {
      g.fillStyle = muted;
      g.fillText(text, 4, y);
    };
    const labels = (y0: number, names: string[]) => {
      g.fillStyle = ink;
      names.forEach((n, i) => g.fillText(n, 10, y0 + i * ROW + ROW / 2));
    };

    // The touch: 0.5 tight … 1.5 loose, shown −1…1.
    heading(GAP / 2, 'How loosely each player plays');
    const y1 = GAP;
    labels(y1, PLAYERS.map((p) => p[0]));
    for (let col = 0; col < cols; col++) {
      const bars = (col + 0.5) * (place.bars / cols);
      const bar = Math.floor(bars);
      PLAYERS.forEach(([, player], row) => {
        g.fillStyle = shade(looseness(place.seed, bars * BAR, player, bar) - 1, cool, warm, mid);
        g.fillRect(LABEL_W + col * colW, y1 + row * ROW, colW + 0.5, ROW - 1);
      });
    }

    // The composer's leans.
    const y2 = y1 + PLAYERS.length * ROW + GAP;
    heading(y2 - GAP / 2, 'What the composer leans towards: plainer (cool) or bolder (warm)');
    labels(y2, CHOICES.map((p) => p[0]));
    for (let col = 0; col < cols; col++) {
      const bars = (col + 0.5) * (place.bars / cols);
      CHOICES.forEach(([, purpose], row) => {
        g.fillStyle = shade(phraseLean(place.leanSeed, bars * BAR, purpose), cool, warm, mid);
        g.fillRect(LABEL_W + col * colW, y2 + row * ROW, colW + 0.5, ROW - 1);
      });
    }

    // The sections, as lines down both strips, named along the top.
    const bottom = y2 + CHOICES.length * ROW;
    g.strokeStyle = line;
    g.lineWidth = 1;
    for (const s of place.sections) {
      const x = LABEL_W + (s.startBar / place.bars) * w;
      g.beginPath();
      g.moveTo(x + 0.5, y1);
      g.lineTo(x + 0.5, bottom);
      g.stroke();
    }
    // Painted bars: a mark along the bottom, cool for tighter, warm for looser.
    for (const [bar, v] of NOISE_MAP.paint) {
      if (bar >= place.bars) continue;
      g.fillStyle = shade(v, cool, warm, mid);
      g.fillRect(LABEL_W + (bar / place.bars) * w, bottom + 2, w / place.bars, 4);
    }
    g.fillStyle = muted;
    g.textAlign = 'right';
    g.fillText(`${place.bars} bars`, width - 2, GAP / 2);
    return out;
  }
}
