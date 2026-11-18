// Reactions: five ways to say more than "like". Each has its own colour, symbol and word, so they can be told apart
// at a glance (the author found faces hard to tell apart). The same badge marks the moment on the timeline.

export type Reaction = 'love' | 'groove' | 'calm' | 'samey' | 'wrong';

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
  groove: {
    label: 'Groove', title: 'This makes me move', colour: '#f08c00', key: '2',
    path: 'M13.5 2 5 13.5h5.5L9.5 22 19 9.5h-5.5z',
  },
  calm: {
    label: 'Calm', title: 'Lovely and calm', colour: '#0ca678', key: '3', stroke: true,
    path: 'M3 9.5c2.2-2.6 4.3-2.6 6.5 0s4.3 2.6 6.5 0 3.6-2.4 5-1.4M3 15.5c2.2-2.6 4.3-2.6 6.5 0s4.3 2.6 6.5 0 3.6-2.4 5-1.4',
  },
  samey: {
    label: 'Samey', title: 'A bit samey: change something', colour: '#868e96', key: '4', stroke: true,
    path: 'M4 6.5h7l-7 8h7M13.5 11.5h6l-6 7h6',
  },
  wrong: {
    label: 'Wrong', title: 'That sounds wrong (a jarring note)', colour: '#e03131', key: '5', stroke: true,
    path: 'M12 5v9M12 18.5v0.5',
  },
};

export const REACTION_ORDER: Reaction[] = ['love', 'groove', 'calm', 'samey', 'wrong'];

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
