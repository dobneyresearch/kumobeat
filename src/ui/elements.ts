// The four elements on the drive (24 Nov, the author): a small compass in the road's corner, fire at the top, air on the
// right, water at the bottom, earth on the left, as on the colour map, whose steering it shares. The dot is where the
// music is; drag it, or press an element to go a step its way.

export interface ElementsOptions {
  /** Go there: x dark (earth) to bright (air), y calm (water) to intense (fire), 0–1. */
  steer(at: { x: number; y: number }): void;
  /** Where the music is now. */
  now(): { x: number; y: number } | null;
}
const ELEMENTS = [
  { id: 'fire', by: [0, 1], title: 'Fire: more intense' },
  { id: 'air', by: [1, 0], title: 'Air: brighter, more open' },
  { id: 'water', by: [0, -1], title: 'Water: calmer' },
  { id: 'earth', by: [-1, 0], title: 'Earth: darker, closer' },
] as const;

export class Elements {
  private readonly dot: HTMLElement;
  private readonly pad: HTMLElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private aim: { x: number; y: number } | null = null;

  constructor(
    private readonly element: HTMLElement,
    private readonly o: ElementsOptions,
  ) {
    this.pad = document.createElement('div');
    this.pad.className = 'elements-pad';
    this.dot = document.createElement('span');
    this.dot.className = 'elements-dot';
    this.pad.append(this.dot);
    element.append(this.pad);
    for (const x of ELEMENTS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `element element-${x.id}`;
      b.dataset.element = x.id;
      b.title = x.title;
      b.setAttribute('aria-label', x.title);
      // (Drawn, not written: the alchemists' signs, a triangle up or down, with a bar for air and earth.)
      const up = x.id === 'fire' || x.id === 'air';
      const bar = x.id === 'air' || x.id === 'earth';
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${up ? 'M12 4 L21 20 H3 Z' : 'M12 20 L21 4 H3 Z'}${bar ? (up ? ' M6 14.5 H18' : ' M6 9.5 H18') : ''}"/></svg>`;
      b.addEventListener('click', () => {
        const at = this.o.now() ?? { x: 0.5, y: 0.5 };
        this.o.steer({ x: Math.max(0.04, Math.min(0.96, at.x + 0.2 * x.by[0])), y: Math.max(0.04, Math.min(0.96, at.y + 0.2 * x.by[1])) });
      });
      this.buttons.set(x.id, b);
      element.append(b);
    }
    const at = (e: PointerEvent) => {
      const r = this.pad.getBoundingClientRect();
      return { x: Math.max(0.04, Math.min(0.96, (e.clientX - r.left) / r.width)), y: Math.max(0.04, Math.min(0.96, 1 - (e.clientY - r.top) / r.height)) };
    };
    this.pad.addEventListener('pointerdown', (e) => {
      this.aim = at(e);
      try {
        this.pad.setPointerCapture(e.pointerId);
      } catch {
        // (Dragged without capture.)
      }
      e.preventDefault();
      this.draw();
    });
    this.pad.addEventListener('pointermove', (e) => {
      if (!this.aim) return;
      this.aim = at(e);
      this.draw();
    });
    this.pad.addEventListener('pointerup', () => {
      if (this.aim) this.o.steer(this.aim);
      this.aim = null;
    });
    this.pad.addEventListener('pointercancel', () => (this.aim = null));
  }

  draw(): void {
    const at = this.aim ?? this.o.now();
    this.element.classList.toggle('idle', !at);
    const { x, y } = at ?? { x: 0.5, y: 0.5 };
    this.dot.style.left = `${(100 * x).toFixed(1)}%`;
    this.dot.style.top = `${(100 * (1 - y)).toFixed(1)}%`;
    // Each element glows by how far the music is its way.
    const way: Record<string, number> = { fire: y - 0.5, water: 0.5 - y, air: x - 0.5, earth: 0.5 - x };
    for (const [id, b] of this.buttons) b.style.setProperty('--lit', Math.max(0, Math.min(1, 2.2 * way[id]!)).toFixed(2));
  }
}
