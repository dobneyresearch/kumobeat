// Reactions: ways to say more than "like". Each has its own colour, symbol and word, so they can be told apart
// at a glance (the author found faces hard to tell apart). The same badge marks the moment on the timeline.
//
// Five became three after the author played with them (19 Nov): Samey was the main complaint, Groove and Love were
// rare, Calm and Wrong unused ("it's almost more about the feeling being 'off' than being wrong"). Samey and Ugh
// both change the music at once; Love says keep doing this. (Ugh was "Off" for a day: it read as a power switch.)

export type Reaction = 'love' | 'samey' | 'ugh';

export interface ReactionInfo {
  /** The word on the button. */
  label: string;
  /** What it means, for the tooltip. */
  title: string;
  colour: string;
  /** A 24 × 24 path drawn in white on the coloured badge; `stroke` paths are drawn as lines. */
  path: string;
  stroke?: boolean;
  key: string;
}

export const REACTIONS: Record<Reaction, ReactionInfo> = {
  love: {
    label: 'Love', title: 'Love this', colour: '#e64980', key: '1',
    path: 'M12 20.5s-7-4.3-8.9-8.6C1.8 8.9 3.6 5.5 6.9 5.5c2 0 3.4 1.1 5.1 3.1 1.7-2 3.1-3.1 5.1-3.1 3.3 0 5.1 3.4 3.8 6.4-1.9 4.3-8.9 8.6-8.9 8.6z',
  },
  samey: {
    label: 'Samey', title: 'A bit samey: take a detour', colour: '#f08c00', key: '2', stroke: true,
    path: 'M4 6.5h7l-7 8h7M13.5 11.5h6l-6 7h6',
  },
  ugh: {
    label: 'Ugh', title: 'Ugh, not this: change the colour', colour: '#7048e8', key: '3', stroke: true,
    // Two arrows passing: swap it for something else.
    path: 'M4 8.5h14m-3.5-3.5 3.5 3.5-3.5 3.5M20 15.5H6m3.5-3.5L6 15.5 9.5 19',
  },
};

export const REACTION_ORDER: Reaction[] = ['love', 'samey', 'ugh'];

/** The badge as inline SVG, for buttons. */
export function badgeSvg(r: Reaction, size = 22): string {
  const info = REACTIONS[r];
  const paint = info.stroke
    ? `fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`
    : `fill="#fff"`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${info.colour}"/><g transform="translate(3.6 3.6) scale(0.7)"><path d="${info.path}" ${paint}/></g></svg>`;
}

/** Draws the badge on a canvas, centred at (x, y). */
export function drawBadge(g: CanvasRenderingContext2D, r: Reaction, x: number, y: number, size = 20, ring = '#fff'): void {
  const info = REACTIONS[r];
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 24, size / 24);
  // A ring in the background colour keeps neighbouring badges and the blocks behind them apart.
  g.fillStyle = ring;
  g.beginPath();
  g.arc(12, 12, 14, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = info.colour;
  g.beginPath();
  g.arc(12, 12, 12, 0, Math.PI * 2);
  g.fill();
  g.translate(3.6, 3.6);
  g.scale(0.7, 0.7);
  const p = new Path2D(info.path);
  if (info.stroke) {
    g.strokeStyle = '#fff';
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke(p);
  } else {
    g.fillStyle = '#fff';
    g.fill(p);
  }
  g.restore();
}
