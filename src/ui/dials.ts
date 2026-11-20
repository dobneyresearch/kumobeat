// The dashboard (the drive centre, 20 Nov: "some dials to act as controls"): round dials under the road, each working
// one of the levers. Drag up or down (or turn the wheel, or use the arrow keys) to turn one. A dial can also show the
// music's own value, a needle moving by itself, as a speedometer shows the speed: the energy dial does, while the
// piece follows its own shape.

export interface DialSpec {
  label: string;
  /** The words at the two ends. */
  ends: [string, string];
  get(): number;
  set(v: number): void;
  /** The music's own value, shown by the needle when the listener isn't steering it (null: the needle shows `get`). */
  live?(): number | null;
  title: string;
}

const SWEEP = 270;
const START = 135; // degrees, from the right, clockwise: the arc runs from bottom left round the top to bottom right

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function arc(cx: number, cy: number, r: number, from: number, to: number): string {
  const [x0, y0] = polar(cx, cy, r, from);
  const [x1, y1] = polar(cx, cy, r, to);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export class Dial {
  readonly element: HTMLElement;
  private readonly fill: SVGPathElement;
  private readonly needle: SVGLineElement;
  private shown = -1;
  private shownLive: number | null = -1;

  constructor(private readonly spec: DialSpec) {
    const el = document.createElement('div');
    el.className = 'gauge';
    el.tabIndex = 0;
    el.setAttribute('role', 'slider');
    el.setAttribute('aria-label', spec.label);
    el.setAttribute('aria-valuemin', '0');
    el.setAttribute('aria-valuemax', '100');
    el.title = spec.title;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 84');
    svg.setAttribute('aria-hidden', 'true');
    const path = (cls: string, d: string) => {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('class', cls);
      p.setAttribute('d', d);
      svg.append(p);
      return p;
    };
    path('gauge-track', arc(50, 50, 38, START, START + SWEEP));
    // Ticks: ten of them, round the arc.
    for (let i = 0; i <= 10; i++) {
      const deg = START + (SWEEP * i) / 10;
      const [x0, y0] = polar(50, 50, 30, deg);
      const [x1, y1] = polar(50, 50, i % 5 === 0 ? 24 : 27, deg);
      path('gauge-tick', `M ${x0.toFixed(2)} ${y0.toFixed(2)} L ${x1.toFixed(2)} ${y1.toFixed(2)}`);
    }
    this.fill = path('gauge-fill', '');
    this.needle = document.createElementNS(ns, 'line');
    this.needle.setAttribute('class', 'gauge-needle');
    this.needle.setAttribute('x1', '50');
    this.needle.setAttribute('y1', '50');
    svg.append(this.needle);
    const hub = document.createElementNS(ns, 'circle');
    hub.setAttribute('class', 'gauge-hub');
    hub.setAttribute('cx', '50');
    hub.setAttribute('cy', '50');
    hub.setAttribute('r', '4');
    svg.append(hub);
    const name = document.createElement('span');
    name.className = 'gauge-name';
    name.textContent = spec.label;
    const ends = document.createElement('span');
    ends.className = 'gauge-ends';
    ends.innerHTML = `<span>${spec.ends[0]}</span><span>${spec.ends[1]}</span>`;
    el.append(svg, ends, name);
    this.element = el;

    // Turning it: drag up or down, the wheel, the arrow keys.
    let drag: { y: number; v: number } | null = null;
    el.addEventListener('pointerdown', (e) => {
      drag = { y: e.clientY, v: this.spec.get() };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // (Turned without capture.)
      }
      e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (drag) this.turn(drag.v + (drag.y - e.clientY) / 140);
    });
    const end = () => (drag = null);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.turn(this.spec.get() - Math.sign(e.deltaY) * 0.05);
      },
      { passive: false },
    );
    el.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.05 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -0.05 : 0;
      if (!step) return;
      e.preventDefault();
      e.stopPropagation();
      this.turn(this.spec.get() + step);
    });
  }

  private turn(v: number): void {
    this.spec.set(Math.max(0, Math.min(1, Math.round(v * 40) / 40)));
    this.update();
  }

  /** Show the current value (and the music's own, if it has one). */
  update(): void {
    const v = this.spec.get();
    const live = this.spec.live?.() ?? null;
    if (Math.abs(v - this.shown) < 0.002 && (live === null) === (this.shownLive === null) && Math.abs((live ?? 0) - (this.shownLive ?? 0)) < 0.004) return;
    this.shown = v;
    this.shownLive = live;
    const needleAt = live ?? v;
    const deg = START + SWEEP * Math.max(0, Math.min(1, needleAt));
    this.fill.setAttribute('d', needleAt > 0.005 ? arc(50, 50, 38, START, deg) : '');
    const [x, y] = polar(50, 50, 33, deg);
    this.needle.setAttribute('x2', x.toFixed(2));
    this.needle.setAttribute('y2', y.toFixed(2));
    this.element.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    this.element.classList.toggle('following', live !== null);
  }
}
