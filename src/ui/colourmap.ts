// The colour map (step 25): a free-form map of where the music is and where it could go, to drag across instead of
// sliders. Across: dark to bright (mood). Up: calm to intense (energy). The scenery's places sit where they belong;
// the music is a glowing dot with a fading trail, gliding as it moves. Drag to steer; tap a place to go there.

export interface MapPlace {
  id: string;
  name: string;
  colour: string;
  /** Where it sits, 0–1 across (mood) and up (energy). */
  x: number;
  y: number;
}

export interface MapState {
  places: MapPlace[];
  /** The place the music is in now (lit). */
  here: string | null;
  /** Where the music is now, and where it has been lately (oldest first). */
  position: { x: number; y: number } | null;
  trail: { x: number; y: number }[];
  /** Where it has been asked to go (the puck), if anywhere. */
  target: { x: number; y: number } | null;
}

export interface MapEvents {
  /** The puck is being dragged (not yet let go). */
  onAim(at: { x: number; y: number }): void;
  /** The puck was let go here: steer towards it. */
  onSteer(at: { x: number; y: number }): void;
  /** A place was tapped. */
  onPlace(id: string): void;
}

function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export class ColourMap {
  private state: MapState = { places: [], here: null, position: null, trail: [], target: null };
  private dragging = false;
  private pressedAt: { x: number; y: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly events: MapEvents,
  ) {
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', () => (this.dragging = false));
    canvas.addEventListener('keydown', (e) => this.key(e));
  }

  /** The map coordinates (0–1, y up) of a pointer event. */
  private at(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const pad = 18;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left - pad) / (r.width - 2 * pad))),
      y: Math.max(0, Math.min(1, 1 - (e.clientY - r.top - pad) / (r.height - 2 * pad))),
    };
  }

  private down(e: PointerEvent): void {
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // A synthetic pointer (in checks) can't be captured; dragging still works within the map.
    }
    this.dragging = true;
    this.pressedAt = this.at(e);
    this.state.target = this.pressedAt;
    this.events.onAim(this.pressedAt);
    this.draw();
  }

  private move(e: PointerEvent): void {
    if (!this.dragging) return;
    this.state.target = this.at(e);
    this.events.onAim(this.state.target);
    this.draw();
  }

  private up(e: PointerEvent): void {
    if (!this.dragging) return;
    this.dragging = false;
    const at = this.at(e);
    // A tap (not a drag) on a place goes there.
    const tapped = this.pressedAt && Math.hypot(at.x - this.pressedAt.x, at.y - this.pressedAt.y) < 0.03;
    const place = tapped ? this.placeNear(at) : null;
    if (place) {
      this.state.target = null;
      this.events.onPlace(place.id);
    } else {
      this.state.target = at;
      this.events.onSteer(at);
    }
    this.draw();
  }

  private key(e: KeyboardEvent): void {
    const step = 0.05;
    const t = this.state.target ?? this.state.position ?? { x: 0.5, y: 0.5 };
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    e.stopPropagation();
    const next = { x: Math.max(0, Math.min(1, t.x + m[0])), y: Math.max(0, Math.min(1, t.y + m[1])) };
    this.state.target = next;
    this.events.onSteer(next);
    this.draw();
  }

  private placeNear(at: { x: number; y: number }): MapPlace | null {
    let best: MapPlace | null = null;
    let d = 0.08;
    for (const p of this.state.places) {
      const dist = Math.hypot(p.x - at.x, p.y - at.y);
      if (dist < d) {
        d = dist;
        best = p;
      }
    }
    return best;
  }

  /** Whether the puck is being dragged (the caller keeps its target while it is). */
  get aiming(): boolean {
    return this.dragging;
  }

  update(state: Partial<MapState>): void {
    this.state = { ...this.state, ...state };
    this.draw();
  }

  draw(): void {
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const pad = 18;
    const px = (x: number) => pad + x * (w - 2 * pad);
    const py = (y: number) => pad + (1 - y) * (h - 2 * pad);

    // The ground: dark to bright across, calm to intense up, as a soft wash of colour.
    const ground = g.createLinearGradient(px(0), 0, px(1), 0);
    ground.addColorStop(0, token('--map-dark', '#2b2f4a'));
    ground.addColorStop(1, token('--map-bright', '#ffe8a3'));
    g.fillStyle = ground;
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, 12);
    g.fill();
    const heat = g.createLinearGradient(0, py(0), 0, py(1));
    heat.addColorStop(0, 'rgba(76, 110, 245, 0.25)');
    heat.addColorStop(1, 'rgba(240, 62, 62, 0.28)');
    g.fillStyle = heat;
    g.fill();

    // The elements at the edges, the old square of opposition turned 45° onto this map (the author, 20 Nov): fire at
    // the top (intense), water at the bottom (calm, flowing), air on the right (bright, open), earth on the left
    // (dark, grounded); their qualities in the corners: hot (fire and air), dry (fire and earth), cold (earth and
    // water), wet (water and air).
    const word = (main: string, sub: string, x: number, y: number, align: CanvasTextAlign, light: boolean) => {
      g.textAlign = align;
      g.fillStyle = light ? 'rgba(255,255,255,0.92)' : 'rgba(40,40,40,0.8)';
      g.font = '700 12px system-ui, sans-serif';
      g.textBaseline = 'middle';
      g.fillText(main, x, y);
      g.font = '500 10px system-ui, sans-serif';
      g.fillText(sub, x, y + 12);
    };
    word('Earth', 'dark', 10, h / 2 - 6, 'left', true);
    word('Air', 'bright', w - 10, h / 2 - 6, 'right', false);
    word('Fire', 'intense', w / 2, 12, 'center', true);
    word('Water', 'calm', w / 2, h - 24, 'center', true);
    g.font = 'italic 600 10px system-ui, sans-serif';
    g.globalAlpha = 0.6;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.fillText('dry', 10, 10);
    g.textBaseline = 'bottom';
    g.fillText('cold', 10, h - 8);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(40,40,40,0.9)';
    g.fillText('wet', w - 10, h - 8);
    g.textBaseline = 'top';
    g.fillText('hot', w - 10, 10);
    g.globalAlpha = 1;
    g.font = '600 12px system-ui, sans-serif';

    // The places.
    for (const p of this.state.places) {
      const here = p.id === this.state.here;
      g.globalAlpha = here ? 1 : 0.85;
      g.fillStyle = p.colour;
      g.beginPath();
      g.arc(px(p.x), py(p.y), here ? 9 : 7, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = here ? 3 : 1.5;
      g.stroke();
      g.globalAlpha = 1;
      g.font = `${here ? 700 : 600} 12px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.45)';
      g.strokeText(p.name, px(p.x), py(p.y) + 11);
      g.fillStyle = '#fff';
      g.fillText(p.name, px(p.x), py(p.y) + 11);
    }

    // The trail and the music's position.
    const trail = this.state.trail;
    for (let i = 1; i < trail.length; i++) {
      g.globalAlpha = (i / trail.length) * 0.6;
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(px(trail[i - 1]!.x), py(trail[i - 1]!.y));
      g.lineTo(px(trail[i]!.x), py(trail[i]!.y));
      g.stroke();
    }
    g.globalAlpha = 1;
    const pos = this.state.position;
    if (pos) {
      const glow = g.createRadialGradient(px(pos.x), py(pos.y), 0, px(pos.x), py(pos.y), 18);
      glow.addColorStop(0, 'rgba(255,255,255,0.9)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(px(pos.x), py(pos.y), 18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = token('--ink', '#1d1f24');
      g.beginPath();
      g.arc(px(pos.x), py(pos.y), 5, 0, Math.PI * 2);
      g.fill();
    }

    // The puck: where it has been asked to go, with a line from the music to it.
    const t = this.state.target;
    if (t) {
      if (pos) {
        g.setLineDash([4, 4]);
        g.strokeStyle = 'rgba(255,255,255,0.8)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(px(pos.x), py(pos.y));
        g.lineTo(px(t.x), py(t.y));
        g.stroke();
        g.setLineDash([]);
      }
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(px(t.x), py(t.y), 11, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = token('--ink', '#1d1f24');
      g.lineWidth = 1.5;
      g.stroke();
    }
  }
}
