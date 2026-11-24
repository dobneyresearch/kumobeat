// Turning a dial by going round it (24 Nov, from the author's own dial code): the pointer's angle round the centre, its
// turns added up, so the hand moves as it does on a real knob. By how far it has turned, not where it points: taking
// hold of a dial anywhere doesn't move it, and crossing the top or bottom doesn't jump it; past an end, the knob stays at
// its stop and comes away from it at once when turned back. Also the wheel, the arrow keys, Home and End.

export interface Turn {
  /** 0–1. */
  get(): number;
  set(v: number): void;
  /** Degrees from one end to the other. */
  sweep: number;
  /** One notch of the wheel or an arrow key. */
  step: number;
  /** Where the knob's centre is, in the element's own box, 0–1. */
  centre?: [number, number];
}

/** The change in angle from `a` to `b`, degrees, the short way round: −180 to 180. */
export function turned(a: number, b: number): number {
  return ((((b - a + 180) % 360) + 360) % 360) - 180;
}

export function makeTurnable(el: HTMLElement, t: Turn): void {
  el.style.touchAction = 'none';
  let last: { angle: number; v: number } | null = null;
  const angleAt = (e: PointerEvent): number | null => {
    const box = el.getBoundingClientRect();
    const [cx, cy] = t.centre ?? [0.5, 0.5];
    const dx = e.clientX - (box.left + cx * box.width);
    const dy = e.clientY - (box.top + cy * box.height);
    // Right at the middle an angle means nothing.
    return Math.hypot(dx, dy) < 6 ? null : (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    last = { angle: angleAt(e) ?? NaN, v: t.get() };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // (Turned without capture.)
    }
    e.preventDefault();
    el.focus({ preventScroll: true });
  });
  el.addEventListener('pointermove', (e) => {
    if (!last) return;
    const angle = angleAt(e);
    if (angle === null) return;
    if (!Number.isNaN(last.angle)) {
      // (Kept unrounded here, whatever the dial snaps to, so a slow turn still gets somewhere.)
      last.v = clamp(last.v + turned(last.angle, angle) / t.sweep);
      t.set(last.v);
    }
    last.angle = angle;
  });
  const end = () => (last = null);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      t.set(clamp(t.get() - Math.sign(e.deltaY) * t.step));
    },
    { passive: false },
  );
  el.addEventListener('keydown', (e) => {
    const by = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? t.step : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -t.step : e.key === 'Home' ? -1 : e.key === 'End' ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    t.set(clamp(t.get() + by));
  });
}

const SVG = 'http://www.w3.org/2000/svg';

/** A knob's face: a notched edge (so it is seen to turn) and a dot to hold it by. Turn it with `point`. */
export function knobFace(size: number): { svg: SVGSVGElement; point: (degrees: number) => void } {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('knob-face');
  const g = document.createElementNS(SVG, 'g');
  const edge = document.createElementNS(SVG, 'path');
  const teeth = 24;
  let d = '';
  for (let i = 0; i <= teeth * 4; i++) {
    const a = (2 * Math.PI * i) / (teeth * 4);
    const r = 45 + 1.8 * Math.cos(teeth * a);
    d += `${i ? 'L' : 'M'} ${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)} `;
  }
  edge.setAttribute('d', `${d}Z`);
  edge.setAttribute('class', 'knob-edge');
  const cap = document.createElementNS(SVG, 'circle');
  cap.setAttribute('r', '34');
  cap.setAttribute('class', 'knob-cap');
  const dot = document.createElementNS(SVG, 'circle');
  dot.setAttribute('cy', '-24');
  dot.setAttribute('r', '6');
  dot.setAttribute('class', 'knob-dot');
  g.append(edge, cap, dot);
  svg.append(g);
  return { svg, point: (degrees) => g.setAttribute('transform', `rotate(${degrees.toFixed(1)})`) };
}
