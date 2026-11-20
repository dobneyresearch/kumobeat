// The road view (step 26): driving into the music. The road runs ahead into the bars to come, a post at the roadside
// on every beat and a tall one at every bar line, so the posts pass in time. What's coming is seen before it's heard:
// the scenery of the bars ahead on the verges and on the horizon, signposts at the sections (a chorus, a build, the
// drop, the next piece) and at the exits into a change of scenery. The elements are the landscape: mood is the time
// of day, warmth the colour of the light, air the size of the sky and its clouds, earth the rough ground and the
// dust; a build climbs a crest and the drop goes over it.

import type { Scene } from '../compose/scenery.ts';
import type { Phase } from '../engine/build-drop.ts';
import type { Look } from './looks.ts';

export interface RoadBar {
  /** The bar of the run. */
  bar: number;
  scene: Scene;
  /** The style's own country, shown on the motorway (its home ground). */
  look?: Look;
  phase: Phase;
  energy: number;
  mood: number;
  warmth: number;
  space: number;
  grit: number;
}

export interface RoadSign {
  bar: number;
  text: string;
  /** A section ahead, a change of scenery, something asked for, or the next piece. */
  kind: 'section' | 'exit' | 'ask' | 'piece';
}

export interface RoadState {
  /** Where the music is, in bars of the run (fractional). */
  at: number;
  /** Beats in a bar (4; 3 in a waltz; 2 in a jig). */
  beats: number;
  /** The bars from just behind to the far distance, in order. */
  bars: RoadBar[];
  signs: RoadSign[];
  /** How the car drifts across, −1…1 (the music moving on the colour map). */
  steer: number;
  /** For the bends and the things by the road. */
  seed: number;
}

/** How many bars ahead the road shows. */
export const AHEAD = 10;
/** The depth scale: a bar this far ahead is drawn half the size of one at the car. */
const K = 0.9;

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, alpha = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

/** A repeatable random number for a place on the road. */
function hash(a: number, b: number, seed: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Each scene's ground, verge and far land. */
const LAND: Record<Scene, { grass: RGB; grass2: RGB; far: RGB; road: RGB; lanes: number }> = {
  motorway: { grass: [92, 128, 76], grass2: [84, 118, 70], far: [96, 108, 120], road: [74, 76, 82], lanes: 3 },
  backroad: { grass: [86, 140, 64], grass2: [78, 128, 58], far: [70, 110, 70], road: [92, 86, 78], lanes: 1 },
  hills: { grass: [104, 150, 80], grass2: [94, 138, 72], far: [84, 124, 92], road: [86, 84, 82], lanes: 2 },
  lake: { grass: [96, 142, 96], grass2: [88, 132, 90], far: [96, 120, 140], road: [84, 86, 92], lanes: 2 },
  castle: { grass: [98, 128, 78], grass2: [90, 118, 72], far: [108, 104, 112], road: [100, 96, 90], lanes: 2 },
  clouds: { grass: [196, 208, 216], grass2: [184, 198, 208], far: [220, 228, 236], road: [150, 156, 166], lanes: 2 },
  quarry: { grass: [150, 120, 92], grass2: [138, 110, 84], far: [160, 128, 100], road: [110, 100, 92], lanes: 2 },
  forge: { grass: [70, 62, 60], grass2: [62, 56, 54], far: [60, 52, 54], road: [56, 54, 56], lanes: 2 },
};

/** The style's country on the motorway: its verges. */
const LOOK_LAND: Partial<Record<Look, { grass: RGB; grass2: RGB; lanes?: number }>> = {
  neon: { grass: [58, 62, 74], grass2: [52, 56, 68], lanes: 3 },
  nightcity: { grass: [40, 42, 56], grass2: [36, 38, 50], lanes: 3 },
  blocks: { grass: [104, 110, 92], grass2: [96, 102, 86] },
  coast: { grass: [204, 188, 140], grass2: [194, 178, 132] },
  palms: { grass: [210, 190, 136], grass2: [200, 180, 128] },
  roofs: { grass: [112, 128, 92], grass2: [104, 120, 86] },
  fields: { grass: [78, 152, 68], grass2: [70, 140, 60] },
  terraces: { grass: [92, 124, 82], grass2: [86, 116, 76] },
  peaks: { grass: [66, 82, 70], grass2: [60, 76, 64] },
  downtown: { grass: [72, 72, 80], grass2: [66, 66, 74], lanes: 3 },
};

function landOf(b: RoadBar): (typeof LAND)[Scene] {
  const land = LAND[b.scene];
  const look = b.scene === 'motorway' && b.look ? LOOK_LAND[b.look] : undefined;
  return look ? { ...land, grass: look.grass, grass2: look.grass2, lanes: look.lanes ?? land.lanes } : land;
}

export function drawRoad(canvas: HTMLCanvasElement, s: RoadState): void {
  const dpr = window.devicePixelRatio || 1;
  const W = Math.max(240, canvas.clientWidth);
  const H = Math.max(140, canvas.clientHeight);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const first = s.bars[0]?.bar ?? Math.floor(s.at);
  const barAt = (p: number): RoadBar => s.bars[clamp(Math.floor(p) - first, 0, s.bars.length - 1)] ?? s.bars[0]!;
  // The weather now: blended from this bar to the next.
  const here = barAt(s.at);
  const next = barAt(s.at + 1);
  const f = s.at - Math.floor(s.at);
  const now = (k: 'energy' | 'mood' | 'warmth' | 'space' | 'grit') => here[k] + (next[k] - here[k]) * f;
  const mood = now('mood');
  const warmth = now('warmth');
  const space = now('space');
  const grit = now('grit');
  const energy = now('energy');

  // The drop: a flash of light as the road goes over the crest.
  let flash = 0;
  for (let b = Math.floor(s.at); b >= Math.floor(s.at) - 1; b--) {
    if (barAt(b).phase === 'drop' && (barAt(b - 1).phase === 'build' || barAt(b - 1).phase === 'gap')) flash = Math.max(flash, 1 - (s.at - b) / 1.5);
  }
  flash = clamp(flash);

  // ---- The sky: mood the time of day, warmth the light, air the size of the sky.
  const horizon = H * (0.44 - 0.08 * (space - 0.5));
  const night: RGB = [24, 30, 58];
  const dusk: RGB = [92, 72, 120];
  const day: RGB = [92, 150, 214];
  const top = mood < 0.5 ? mix(night, dusk, mood * 2) : mix(dusk, day, (mood - 0.5) * 2);
  const glowWarm: RGB = [250, 170, 96];
  const glowCool: RGB = [200, 220, 240];
  let low = mix(mix(top, [230, 236, 240], 0.45), mix(glowCool, glowWarm, warmth), 0.35 + 0.3 * warmth);
  // Earth: a dusty haze; air: paler and wider.
  low = mix(low, [176, 150, 120], 0.35 * grit);
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, css(mix(top, [255, 255, 255], 0.15 * space)));
  sky.addColorStop(1, css(low));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizon + 1);
  // Stars at night.
  if (mood < 0.4) {
    g.fillStyle = css([255, 255, 255], (0.4 - mood) * 2);
    for (let i = 0; i < 40; i++) g.fillRect(hash(i, 1, 7) * W, hash(i, 2, 7) * horizon * 0.8, 1.2, 1.2);
  }
  // The sun (or the moon), low and warm or high and pale.
  const sunX = W * (0.72 - 0.1 * s.steer);
  const sunY = horizon * (0.75 - 0.45 * mood);
  const sunC: RGB = mood < 0.35 ? [236, 236, 220] : mix([255, 244, 210], [255, 160, 80], warmth);
  const halo = g.createRadialGradient(sunX, sunY, 2, sunX, sunY, 60 + 50 * warmth);
  halo.addColorStop(0, css(sunC, 0.9));
  halo.addColorStop(0.25, css(sunC, 0.35));
  halo.addColorStop(1, css(sunC, 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, W, horizon);
  g.fillStyle = css(sunC);
  g.beginPath();
  g.arc(sunX, sunY, mood < 0.35 ? 7 : 10, 0, Math.PI * 2);
  g.fill();
  // Clouds drifting: more and bigger as the air opens.
  const clouds = Math.round(2 + 9 * space);
  for (let i = 0; i < clouds; i++) {
    const cx = ((hash(i, 3, s.seed) * 1.4 - 0.2 + s.at * 0.004 * (1 + hash(i, 4, s.seed))) % 1.4) * W - 0.2 * W;
    const cy = horizon * (0.12 + 0.6 * hash(i, 5, s.seed));
    const r = (14 + 30 * hash(i, 6, s.seed)) * (0.7 + space);
    g.fillStyle = css(mix([255, 255, 255], low, 0.25 + 0.3 * (1 - mood)), 0.55 + 0.3 * space);
    for (let p = 0; p < 4; p++) {
      g.beginPath();
      g.ellipse(cx + (p - 1.5) * r * 0.7, cy + (p % 2) * r * 0.15, r * (0.7 + 0.3 * hash(i, p, 9)), r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  // ---- The far land: the scene at the end of the road, fading into the next as it nears.
  const farBar = barAt(s.at + AHEAD - 1);
  const nearBar = barAt(s.at + 2);
  const country = (b: RoadBar, alpha: number) => {
    if (b.scene === 'motorway' && b.look && b.look !== 'town') lookLand(g, W, horizon, b.look, low, s.seed, alpha, mood);
    else horizonLand(g, W, horizon, b.scene, low, s.seed, alpha);
  };
  country(nearBar, 1);
  if (farBar.scene !== nearBar.scene || farBar.look !== nearBar.look) country(farBar, 0.85);

  // ---- The road, far to near.
  // Bends: a gentle curvature drifting bar to bar; the road's shape relative to where the car points.
  const curve = (p: number) => 0.9 * Math.sin(p * 0.37 + s.seed) * Math.sin(p * 0.13 + 2 * s.seed);
  // The ground's rise: up through a build, over the crest at the drop.
  const rise = (p: number) => {
    const b = barAt(p);
    if (b.phase === 'build') return 0.9;
    if (b.phase === 'drop' && barAt(p - 1).phase !== 'drop') return -0.6;
    return 0;
  };
  const step = 1 / (s.beats * 4);
  const depths: number[] = [];
  for (let d = 0; d <= AHEAD; d += step) depths.push(d);
  const xs: number[] = [];
  const hs: number[] = [];
  let x = 0;
  let dx = 0;
  let h = 0;
  for (const d of depths) {
    xs.push(x);
    hs.push(h);
    dx += curve(s.at + d) * step * 0.35;
    x += dx * step;
    h += rise(s.at + d) * step;
  }
  const roadW = W * 0.46;
  const project = (i: number) => {
    const d = depths[i]!;
    const scale = K / (d + K);
    return {
      y: horizon + (H - horizon) * scale - hs[i]! * H * 0.55 * scale,
      cx: W / 2 + (xs[i]! * W * 1.6 - s.steer * W * 0.08) * scale + s.steer * W * 0.08,
      w: roadW * scale,
      scale,
    };
  };
  const proj = depths.map((_, i) => project(i));
  // The land between the horizon and the end of the road, lost in the haze.
  g.fillStyle = css(mix(landOf(farBar).grass, low, 0.5 + 0.4 * space));
  g.fillRect(0, horizon, W, H - horizon);
  const props: (() => void)[] = [];
  for (let i = depths.length - 2; i >= 0; i--) {
    const near = proj[i]!;
    const far = proj[i + 1]!;
    if (near.y <= far.y + 0.01) continue;
    const p = s.at + depths[i]!;
    const b = barAt(p);
    const land = landOf(b);
    const beat = Math.floor(p * s.beats);
    const shade = beat % 2 === 0;
    // Earth roughens the verge.
    let grass = shade ? land.grass : land.grass2;
    if (b.grit > 0.2) grass = mix(grass, [140, 112, 84], 0.4 * b.grit * hash(Math.floor(p * 16), 1, s.seed));
    // Later bars fade into the haze.
    const fog = clamp(depths[i]! / AHEAD) ** 1.5 * (0.5 + 0.4 * space);
    g.fillStyle = css(mix(grass, low, fog));
    g.fillRect(0, far.y - 0.5, W, near.y - far.y + 1.5);
    // Water beside the road at the lake.
    if (b.scene === 'lake') {
      g.fillStyle = css(mix(mix([70, 120, 170], top, 0.4), low, fog));
      quad(g, 0, far.y, far.cx - far.w * 1.6, far.y, near.cx - near.w * 1.6, near.y, 0, near.y);
      if (hash(Math.floor(p * 8), 3, s.seed) > 0.7) {
        g.fillStyle = css([255, 255, 255], 0.35 * (1 - fog));
        g.fillRect(near.cx - near.w * (2 + 4 * hash(beat, 4, s.seed)), near.y - 1, 12 * near.scale, 1);
      }
    }
    // The rumble strip, the road, the lane lines.
    const rumble = shade ? [210, 210, 210] as RGB : [190, 64, 56] as RGB;
    g.fillStyle = css(mix(rumble, low, fog));
    quad(g, far.cx - far.w * 1.08, far.y - 0.5, far.cx + far.w * 1.08, far.y - 0.5, near.cx + near.w * 1.08, near.y + 0.5, near.cx - near.w * 1.08, near.y + 0.5);
    g.fillStyle = css(mix(shade ? land.road : mix(land.road, [0, 0, 0], 0.06), low, fog));
    quad(g, far.cx - far.w, far.y - 0.5, far.cx + far.w, far.y - 0.5, near.cx + near.w, near.y + 0.5, near.cx - near.w, near.y + 0.5);
    if ((p * s.beats) % 1 < 0.5) {
      g.fillStyle = css(mix([236, 232, 214], low, fog));
      for (let l = 1; l < land.lanes + 1; l++) {
        const u = (2 * l) / (land.lanes + 1) - 1;
        const lw = 0.03;
        quad(g, far.cx + far.w * (u - lw), far.y, far.cx + far.w * (u + lw), far.y, near.cx + near.w * (u + lw), near.y, near.cx + near.w * (u - lw), near.y);
      }
    }
    // At each beat: the posts, the things by the road, a sign. Drawn after the ground in front of them.
    const beatStart = Math.abs(p * s.beats - Math.round(p * s.beats)) < step * s.beats * 0.5;
    if (beatStart) {
      const bp = Math.round(p * s.beats);
      const atBar = bp % s.beats === 0;
      const barNo = Math.round(bp / s.beats);
      const fogNow = fog;
      props.push(() => {
        post(g, near.cx - near.w * 1.2, near.y, near.scale, H, atBar, energy, fogNow, low);
        post(g, near.cx + near.w * 1.2, near.y, near.scale, H, atBar, energy, fogNow, low);
        if (b.scene === 'motorway' && b.look && b.look !== 'town') lookProps(g, b.look, near.cx, near.y, near.w, near.scale, H, bp, s.seed, fogNow, low, s.beats);
        else scenery(g, b.scene, near.cx, near.y, near.w, near.scale, H, bp, s.seed, fogNow, low);
        if (atBar) for (const sign of s.signs.filter((x) => x.bar === barNo)) board(g, sign, near.cx + near.w * 1.35, near.y, near.scale, H, fogNow, low, W);
      });
      // Drawn far to near with the ground: each beat's props right after its strip.
      props.pop()!();
    }
  }

  // ---- Speed: streaks at the sides as the energy rises; the drop's flash.
  if (energy > 0.6) {
    g.strokeStyle = css([255, 255, 255], (energy - 0.6) * 0.5);
    g.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const t = (hash(i, 8, s.seed) + s.at * 2) % 1;
      const y = horizon + (H - horizon) * (0.3 + 0.7 * t);
      const x0 = W / 2 + side * W * (0.25 + 0.3 * t);
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x0 + side * 30 * t, y + 18 * t);
      g.stroke();
    }
  }
  car(g, W, H, s.steer, here.phase, energy);
  if (flash > 0) {
    g.fillStyle = css([255, 248, 230], 0.45 * flash);
    g.fillRect(0, 0, W, H);
  }
}

function quad(g: CanvasRenderingContext2D, ...p: number[]): void {
  g.beginPath();
  g.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
  g.closePath();
  g.fill();
}

/** A post at the roadside: a small one on each beat, a tall one at the bar line, its lamp brighter as energy rises. */
function post(g: CanvasRenderingContext2D, x: number, y: number, scale: number, H: number, bar: boolean, energy: number, fog: number, low: RGB): void {
  const h = (bar ? 0.34 : 0.12) * H * scale;
  const w = Math.max(1, (bar ? 0.012 : 0.008) * H * scale * 2);
  g.fillStyle = css(mix(bar ? [240, 240, 236] : [228, 228, 222], low, fog));
  g.fillRect(x - w / 2, y - h, w, h);
  g.fillStyle = css(mix([30, 30, 30], low, fog));
  g.fillRect(x - w / 2, y - h * (bar ? 0.4 : 0.75), w, h * 0.12);
  if (bar && fog < 0.35) {
    const r = Math.max(1, 0.02 * H * scale);
    const glow = g.createRadialGradient(x, y - h, 0, x, y - h, r * (3 + 5 * energy));
    glow.addColorStop(0, `rgba(255,220,150,${(0.5 + 0.5 * energy) * (1 - fog / 0.35)})`);
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = glow;
    g.fillRect(x - r * 8, y - h - r * 8, r * 16, r * 16);
  }
}

/** A signpost: green for the sections, brown for a change of scenery, blue for something asked for. */
function board(g: CanvasRenderingContext2D, sign: RoadSign, roadX: number, y: number, scale: number, H: number, fog: number, low: RGB, W: number): void {
  const font = Math.min(18, 0.2 * H * scale);
  if (font < 6) return;
  g.font = `600 ${font}px system-ui, sans-serif`;
  const tw = g.measureText(sign.text).width;
  const pad = font * 0.45;
  const bw = tw + 2 * pad;
  const bh = font * 1.5;
  const legH = Math.min(0.42 * H * scale, font * 3);
  // On a bend the roadside can be out of view: the sign stays in it.
  const x = Math.max(bw * 0.15 + 4, Math.min(roadX, W - bw * 0.85 - 4));
  const colour: RGB = sign.kind === 'exit' ? [122, 76, 40] : sign.kind === 'ask' ? [36, 78, 160] : sign.kind === 'piece' ? [120, 50, 120] : [24, 104, 64];
  g.fillStyle = css(mix([90, 90, 90], low, fog));
  g.fillRect(x - 1, y - legH, Math.max(1.5, 2 * scale * 4), legH);
  g.fillStyle = css(mix(colour, low, fog * 0.7));
  g.strokeStyle = css(mix([250, 250, 250], low, fog), 0.9);
  g.lineWidth = Math.max(1, font * 0.08);
  g.beginPath();
  g.roundRect(x - bw * 0.15, y - legH - bh, bw, bh, font * 0.2);
  g.fill();
  g.stroke();
  g.fillStyle = css(mix([255, 255, 255], low, fog));
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(sign.text, x - bw * 0.15 + pad, y - legH - bh / 2);
}

/** The things by the road, one scene to the next. */
function scenery(g: CanvasRenderingContext2D, scene: Scene, cx: number, y: number, w: number, scale: number, H: number, beat: number, seed: number, fog: number, low: RGB): void {
  const r = (k: number) => hash(beat, k, seed);
  const side = r(1) < 0.5 ? -1 : 1;
  const out = cx + side * w * (1.6 + 1.6 * r(2));
  const u = H * scale;
  const c = (rgb: RGB, a = 1) => css(mix(rgb, low, fog), a);
  switch (scene) {
    case 'motorway':
      // Lamp posts in pairs at the bar lines, a gantry now and then.
      if (beat % 8 === 0) {
        g.fillStyle = c([150, 154, 160]);
        for (const sd of [-1, 1]) {
          const lx = cx + sd * w * 1.5;
          g.fillRect(lx - u * 0.006, y - u * 0.6, u * 0.012, u * 0.6);
          g.fillRect(sd < 0 ? lx : lx - u * 0.12, y - u * 0.6, u * 0.12, u * 0.012);
          g.fillStyle = c([255, 230, 170]);
          g.fillRect(sd < 0 ? lx + u * 0.1 : lx - u * 0.12, y - u * 0.595, u * 0.03, u * 0.012);
          g.fillStyle = c([150, 154, 160]);
        }
      }
      break;
    case 'backroad':
    case 'hills':
      // Trees: round tops on trunks, more by the back road.
      if (r(3) < (scene === 'backroad' ? 0.7 : 0.3)) {
        const th = u * (0.25 + 0.2 * r(4));
        g.fillStyle = c([84, 60, 40]);
        g.fillRect(out - u * 0.01, y - th, u * 0.02, th);
        g.fillStyle = c(scene === 'backroad' ? [52, 104, 52] : [70, 120, 60]);
        g.beginPath();
        g.arc(out, y - th, u * (0.08 + 0.05 * r(5)), 0, Math.PI * 2);
        g.fill();
      }
      break;
    case 'lake':
      // Reeds on the bank.
      if (r(3) < 0.5) {
        g.strokeStyle = c([90, 120, 70]);
        g.lineWidth = Math.max(1, u * 0.004);
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.moveTo(cx + w * (1.35 + 0.08 * k), y);
          g.lineTo(cx + w * (1.35 + 0.08 * k) + u * 0.02 * (r(10 + k) - 0.5), y - u * (0.08 + 0.06 * r(20 + k)));
          g.stroke();
        }
      }
      break;
    case 'castle':
      // A stone wall along the road, crenellated.
      g.fillStyle = c([140, 134, 128]);
      for (const sd of [-1, 1]) {
        const wx = cx + sd * w * 1.45;
        g.fillRect(wx - u * 0.04, y - u * 0.1, u * 0.08, u * 0.1);
        if (beat % 2 === 0) g.fillRect(wx - u * 0.04, y - u * 0.14, u * 0.03, u * 0.04);
      }
      break;
    case 'clouds':
      // Mist lying on the ground.
      g.fillStyle = css([255, 255, 255], 0.35 * (1 - fog));
      g.beginPath();
      g.ellipse(out, y - u * 0.03, u * 0.3, u * 0.05, 0, 0, Math.PI * 2);
      g.fill();
      break;
    case 'quarry':
      // Rocks.
      if (r(3) < 0.6) {
        g.fillStyle = c([120, 100, 84]);
        const rw = u * (0.05 + 0.08 * r(4));
        quad(g, out - rw, y, out - rw * 0.6, y - rw * 0.8, out + rw * 0.3, y - rw, out + rw, y);
      }
      break;
    case 'forge':
      // Braziers glowing by the road.
      if (beat % 4 === 0) {
        for (const sd of [-1, 1]) {
          const bx = cx + sd * w * 1.5;
          const glow = g.createRadialGradient(bx, y - u * 0.08, 0, bx, y - u * 0.08, u * 0.15);
          glow.addColorStop(0, 'rgba(255,140,40,0.9)');
          glow.addColorStop(1, 'rgba(255,90,20,0)');
          g.fillStyle = glow;
          g.fillRect(bx - u * 0.15, y - u * 0.23, u * 0.3, u * 0.3);
          g.fillStyle = c([40, 36, 36]);
          g.fillRect(bx - u * 0.02, y - u * 0.07, u * 0.04, u * 0.07);
        }
      }
      break;
  }
}

/** The land along the horizon, scene by scene. */
function horizonLand(g: CanvasRenderingContext2D, W: number, y: number, scene: Scene, low: RGB, seed: number, alpha: number): void {
  const land = LAND[scene].far;
  const c = (rgb: RGB, a = alpha) => css(mix(rgb, low, 0.45), a);
  const r = (i: number, k: number) => hash(i, k, seed + 31);
  g.save();
  switch (scene) {
    case 'motorway': {
      // A distant town: blocks of different heights.
      g.fillStyle = c(land);
      let x = 0;
      for (let i = 0; x < W; i++) {
        const bw = 10 + 26 * r(i, 1);
        const bh = 6 + 26 * r(i, 2) * (Math.abs(x - W * 0.35) < W * 0.2 ? 1 : 0.4);
        g.fillRect(x, y - bh, bw, bh + 1);
        x += bw + 2 * r(i, 3);
      }
      break;
    }
    case 'backroad':
    case 'hills':
    case 'lake':
    case 'castle': {
      // Hills, layered: big and rolling in the hills, gentler elsewhere, mountains across the lake.
      const big = scene === 'hills' ? 1 : scene === 'lake' ? 1.4 : 0.55;
      for (let layer = 0; layer < 2; layer++) {
        g.fillStyle = c(mix(land, low, layer ? 0 : 0.35));
        g.beginPath();
        g.moveTo(0, y + 1);
        for (let x = 0; x <= W; x += 6) {
          const t = x / W;
          const hgt = scene === 'lake'
            ? big * (20 + 18 * Math.abs(Math.sin(t * 7 + layer + seed)) + 10 * Math.sin(t * 19 + seed))
            : big * (14 + 12 * Math.sin(t * 5 + layer * 2 + seed) + 7 * Math.sin(t * 13 + seed));
          g.lineTo(x, y - Math.max(2, hgt * (layer ? 0.7 : 1)));
        }
        g.lineTo(W, y + 1);
        g.fill();
      }
      if (scene === 'lake') {
        // The water at the foot of the mountains.
        g.fillStyle = c([110, 150, 190]);
        g.fillRect(0, y - 3, W, 4);
      }
      if (scene === 'castle') {
        // A castle on the hill: a keep, towers, battlements.
        const cx = W * 0.3;
        const base = y - 22;
        g.fillStyle = c([84, 78, 86]);
        g.fillRect(cx - 30, base - 22, 60, 24);
        for (const tx of [-34, 26]) {
          g.fillRect(cx + tx, base - 36, 10, 38);
          for (let k = 0; k < 3; k++) g.fillRect(cx + tx + k * 4 - 1, base - 40, 3, 4);
        }
        g.fillRect(cx - 8, base - 44, 16, 22);
        for (let k = 0; k < 4; k++) g.fillRect(cx - 9 + k * 5, base - 48, 3, 4);
      }
      break;
    }
    case 'clouds':
      // A bank of cloud on the horizon, the land lost in it.
      g.fillStyle = css([255, 255, 255], 0.8 * alpha);
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.ellipse((i / 13) * W, y - 4, 50 + 30 * r(i, 1), 16 + 14 * r(i, 2), 0, 0, Math.PI * 2);
        g.fill();
      }
      break;
    case 'quarry': {
      // Stepped faces of cut stone.
      g.fillStyle = c(land);
      g.beginPath();
      g.moveTo(0, y + 1);
      let hgt = 8;
      for (let x = 0; x <= W; x += 40) {
        g.lineTo(x, y - hgt);
        hgt = 8 + 30 * r(x, 1);
        g.lineTo(x + 10, y - hgt);
      }
      g.lineTo(W, y + 1);
      g.fill();
      break;
    }
    case 'forge': {
      // Chimneys, smoke and the glow of the furnaces.
      const glow = g.createLinearGradient(0, y - 40, 0, y);
      glow.addColorStop(0, 'rgba(255,110,40,0)');
      glow.addColorStop(1, `rgba(255,110,40,${0.45 * alpha})`);
      g.fillStyle = glow;
      g.fillRect(0, y - 40, W, 40);
      g.fillStyle = c(land);
      for (let i = 0; i < 7; i++) {
        const x = W * (0.08 + 0.13 * i + 0.04 * r(i, 1));
        const ch = 18 + 26 * r(i, 2);
        g.fillRect(x - 12, y - 12, 24, 13);
        g.fillRect(x - 3, y - ch, 6, ch);
        g.fillStyle = css([120, 110, 110], 0.35 * alpha);
        g.beginPath();
        g.ellipse(x + 8, y - ch - 8, 12, 6, -0.3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = c(land);
      }
      break;
    }
  }
  g.restore();
}

/** The car, from behind: drifting with the steering, its tail lights brighter in the drop. */
function car(g: CanvasRenderingContext2D, W: number, H: number, steer: number, phase: Phase, energy: number): void {
  const cw = Math.min(W * 0.2, H * 0.42);
  const ch = cw * 0.42;
  const x = W / 2 + steer * W * 0.06;
  const y = H - 6;
  g.save();
  g.translate(x, y);
  g.rotate(steer * 0.03);
  // Shadow, body, roof, window.
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(0, 0, cw * 0.55, ch * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2f3a8f';
  g.beginPath();
  g.roundRect(-cw / 2, -ch * 0.62, cw, ch * 0.55, ch * 0.12);
  g.fill();
  g.beginPath();
  g.roundRect(-cw * 0.36, -ch, cw * 0.72, ch * 0.45, ch * 0.14);
  g.fill();
  g.fillStyle = 'rgba(180,200,230,0.75)';
  g.beginPath();
  g.roundRect(-cw * 0.31, -ch * 0.93, cw * 0.62, ch * 0.32, ch * 0.08);
  g.fill();
  // Tail lights.
  const bright = phase === 'drop' ? 1 : 0.55 + 0.3 * energy;
  for (const sd of [-1, 1]) {
    const lx = sd * cw * 0.38;
    const glow = g.createRadialGradient(lx, -ch * 0.42, 0, lx, -ch * 0.42, cw * 0.12 * (0.6 + bright));
    glow.addColorStop(0, `rgba(255,60,50,${bright})`);
    glow.addColorStop(1, 'rgba(255,60,50,0)');
    g.fillStyle = glow;
    g.fillRect(lx - cw * 0.2, -ch * 0.62, cw * 0.4, ch * 0.4);
    g.fillStyle = '#e03131';
    g.fillRect(lx - cw * 0.06, -ch * 0.48, cw * 0.12, ch * 0.1);
  }
  // Wheels.
  g.fillStyle = '#16181d';
  for (const sd of [-1, 1]) g.fillRect(sd * cw * 0.42 - cw * 0.06, -ch * 0.1, cw * 0.12, ch * 0.12);
  g.restore();
}

/** A style's country along the horizon (on the motorway). */
function lookLand(g: CanvasRenderingContext2D, W: number, y: number, look: Look, low: RGB, seed: number, alpha: number, mood: number): void {
  const r = (i: number, k: number) => hash(i, k, seed + 57);
  const c = (rgb: RGB, a = alpha) => css(mix(rgb, low, 0.4), a);
  const lit = clamp(1.2 - mood * 1.1); // windows lit as the light goes
  g.save();
  const skyline = (dark: RGB, tall: number, colours: RGB[], glow: RGB | null) => {
    if (glow) {
      const gl = g.createLinearGradient(0, y - tall * 1.6, 0, y);
      gl.addColorStop(0, css(glow, 0));
      gl.addColorStop(1, css(glow, (0.25 + 0.35 * lit) * alpha));
      g.fillStyle = gl;
      g.fillRect(0, y - tall * 1.6, W, tall * 1.6);
    }
    let x = -4;
    for (let i = 0; x < W; i++) {
      const bw = 12 + 22 * r(i, 1);
      const bh = tall * (0.3 + 0.7 * r(i, 2) * (0.6 + 0.4 * Math.sin((x / W) * Math.PI)));
      g.fillStyle = c(dark);
      g.fillRect(x, y - bh, bw, bh + 1);
      // Lit windows.
      for (let wy = y - bh + 3; wy < y - 2; wy += 4) {
        for (let wx = x + 2; wx < x + bw - 2; wx += 4) {
          if (r(Math.floor(wx * 7 + wy), i) < 0.35 * lit) {
            g.fillStyle = css(colours[Math.floor(r(Math.floor(wx), Math.floor(wy)) * colours.length)]!, 0.9 * alpha);
            g.fillRect(wx, wy, 1.6, 1.6);
          }
        }
      }
      x += bw + 1 + 3 * r(i, 3);
    }
  };
  switch (look) {
    case 'neon':
      skyline([40, 40, 58], 46, [[255, 220, 140], [255, 90, 200], [90, 220, 255]], [255, 80, 190]);
      break;
    case 'nightcity':
      skyline([26, 28, 46], 64, [[120, 220, 255], [150, 160, 255]], [70, 110, 255]);
      // Red lights on the tallest roofs.
      g.fillStyle = css([255, 60, 60], 0.9 * alpha);
      for (let i = 0; i < 5; i++) g.fillRect(W * (0.1 + 0.2 * i + 0.05 * r(i, 9)), y - 58 - 8 * r(i, 8), 2, 2);
      break;
    case 'downtown':
      skyline([58, 46, 50], 40, [[255, 210, 140]], [255, 120, 60]);
      // Neon signs on the fronts.
      for (let i = 0; i < 6; i++) {
        const sx = W * (0.08 + 0.16 * i + 0.04 * r(i, 4));
        const col: RGB = [[255, 70, 110], [80, 230, 200], [255, 180, 60]][i % 3] as RGB;
        g.fillStyle = css(col, (0.5 + 0.5 * lit) * alpha);
        g.fillRect(sx, y - 14 - 12 * r(i, 5), 10, 3);
      }
      break;
    case 'blocks': {
      // Tower blocks with rows of windows, water towers on the roofs.
      for (let i = 0; i < 9; i++) {
        const bx = W * (i / 9) + 8 * r(i, 1);
        const bw = W / 11;
        const bh = 26 + 22 * r(i, 2);
        g.fillStyle = c([112, 100, 96]);
        g.fillRect(bx, y - bh, bw, bh + 1);
        g.fillStyle = css([40, 40, 46], 0.5 * alpha);
        for (let wy = y - bh + 4; wy < y - 3; wy += 5) for (let wx = bx + 3; wx < bx + bw - 3; wx += 5) g.fillRect(wx, wy, 2, 2);
        if (r(i, 3) < 0.5) {
          g.fillStyle = c([90, 70, 60]);
          g.fillRect(bx + bw * 0.6, y - bh - 8, 7, 6);
          g.fillRect(bx + bw * 0.6 + 1, y - bh - 2, 1, 2);
          g.fillRect(bx + bw * 0.6 + 5, y - bh - 2, 1, 2);
          quad(g, bx + bw * 0.6 - 1, y - bh - 8, bx + bw * 0.6 + 3.5, y - bh - 11, bx + bw * 0.6 + 8, y - bh - 8);
        }
      }
      break;
    }
    case 'coast':
    case 'palms': {
      // The sea to the horizon, glittering under the sun; a headland, a sail.
      g.fillStyle = c([60, 130, 180]);
      g.fillRect(0, y - 6, W, 7);
      g.fillStyle = css([255, 255, 255], 0.5 * alpha);
      for (let i = 0; i < 30; i++) g.fillRect(W * (0.55 + 0.35 * r(i, 1)), y - 5 + 4 * r(i, 2), 4 + 6 * r(i, 3), 1);
      g.fillStyle = c([90, 120, 90]);
      g.beginPath();
      g.moveTo(0, y - 5);
      g.quadraticCurveTo(W * 0.12, y - 26, W * 0.26, y - 5);
      g.fill();
      g.fillStyle = css([250, 250, 250], 0.85 * alpha);
      quad(g, W * 0.4, y - 7, W * 0.4 + 6, y - 7, W * 0.4 + 2, y - 18);
      if (look === 'palms') for (const px of [0.06, 0.84, 0.93]) palm(g, W * px, y, 34 + 10 * r(Math.round(px * 100), 1), c([40, 60, 40]));
      break;
    }
    case 'roofs': {
      // Mansard roofs and chimney pots, a dome among them.
      let x = 0;
      for (let i = 0; x < W; i++) {
        const bw = 26 + 14 * r(i, 1);
        const bh = 14 + 8 * r(i, 2);
        g.fillStyle = c([150, 136, 124]);
        g.fillRect(x, y - bh, bw, bh + 1);
        g.fillStyle = c([84, 92, 108]);
        quad(g, x - 1, y - bh, x + bw + 1, y - bh, x + bw - 4, y - bh - 8, x + 4, y - bh - 8);
        g.fillStyle = c([120, 80, 64]);
        for (let k = 0; k < 2; k++) g.fillRect(x + 6 + k * (bw - 14), y - bh - 13, 3, 5);
        x += bw + 1;
      }
      g.fillStyle = c([170, 160, 140]);
      g.beginPath();
      g.arc(W * 0.66, y - 26, 12, Math.PI, 0);
      g.fill();
      g.fillRect(W * 0.66 - 1, y - 44, 2, 7);
      break;
    }
    case 'fields': {
      // A patchwork of fields over gentle hills, a hedge between them, a village with its spire.
      const greens: RGB[] = [[96, 160, 80], [120, 170, 90], [84, 140, 70], [150, 170, 90]];
      for (let band = 0; band < 3; band++) {
        g.fillStyle = c(greens[band % greens.length]!);
        g.beginPath();
        g.moveTo(0, y + 1);
        for (let x = 0; x <= W; x += 8) g.lineTo(x, y - (6 + band * 6) - 6 * Math.sin((x / W) * 4 + band + seed));
        g.lineTo(W, y + 1);
        g.fill();
      }
      g.fillStyle = c([230, 224, 210]);
      for (let k = 0; k < 4; k++) {
        const hx = W * 0.62 + k * 9;
        g.fillRect(hx, y - 22, 7, 5);
        g.fillStyle = c([120, 70, 60]);
        quad(g, hx - 1, y - 22, hx + 8, y - 22, hx + 3.5, y - 26);
        g.fillStyle = c([230, 224, 210]);
      }
      g.fillStyle = c([200, 196, 186]);
      g.fillRect(W * 0.6, y - 30, 4, 12);
      quad(g, W * 0.6 - 1, y - 30, W * 0.6 + 5, y - 30, W * 0.6 + 2, y - 42);
      break;
    }
    case 'terraces': {
      // Rows of terraced houses stepping down a hill, a chimney on each.
      const n = 16;
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < n; i++) {
          const hx = (i / n) * W;
          const hw = W / n + 0.5;
          const step = row * 12 + 14 * Math.sin((i / n) * Math.PI + seed);
          const base = y - step;
          g.fillStyle = c(row ? [158, 100, 82] : [132, 86, 72]);
          g.fillRect(hx, base - 16, hw, 16 + step);
          g.fillStyle = c([226, 214, 190]);
          g.fillRect(hx + hw * 0.2, base - 12, hw * 0.18, 4);
          g.fillRect(hx + hw * 0.6, base - 12, hw * 0.18, 4);
          g.fillStyle = c([70, 66, 72]);
          quad(g, hx, base - 16, hx + hw, base - 16, hx + hw / 2, base - 24);
          g.fillRect(hx + hw * 0.7, base - 27, 3, 7);
        }
      }
      break;
    }
    case 'peaks': {
      // Jagged dark mountains, snow on the tops, pines at their feet.
      g.fillStyle = c([62, 66, 80]);
      g.beginPath();
      g.moveTo(0, y + 1);
      let x = 0;
      for (let i = 0; x < W; i++) {
        const peak = 30 + 30 * r(i, 1);
        g.lineTo(x + 14, y - peak);
        g.lineTo(x + 26 + 10 * r(i, 2), y - 8 - 10 * r(i, 3));
        x += 28 + 10 * r(i, 2);
      }
      g.lineTo(W, y + 1);
      g.fill();
      g.fillStyle = css([40, 60, 48], alpha);
      for (let i = 0; i < 40; i++) {
        const px = (i / 40) * W + 4 * r(i, 5);
        quad(g, px - 3, y, px + 3, y, px, y - 8 - 4 * r(i, 6));
      }
      break;
    }
    case 'town':
      break;
  }
  g.restore();
}

function palm(g: CanvasRenderingContext2D, x: number, y: number, h: number, colour: string): void {
  g.strokeStyle = colour;
  g.fillStyle = colour;
  g.lineWidth = Math.max(1, h * 0.05);
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + h * 0.15, y - h * 0.6, x + h * 0.08, y - h);
  g.stroke();
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + (k - 2.5) * 0.55;
    g.beginPath();
    g.moveTo(x + h * 0.08, y - h);
    g.quadraticCurveTo(x + h * 0.08 + Math.cos(a) * h * 0.3, y - h + Math.sin(a) * h * 0.2 - h * 0.05, x + h * 0.08 + Math.cos(a) * h * 0.45, y - h + Math.sin(a) * h * 0.1 + h * 0.15);
    g.lineWidth = Math.max(1, h * 0.04);
    g.stroke();
  }
}

/** A style's things by the road (on the motorway). */
function lookProps(g: CanvasRenderingContext2D, look: Look, cx: number, y: number, w: number, scale: number, H: number, beat: number, seed: number, fog: number, low: RGB, beats: number): void {
  const r = (k: number) => hash(beat, k, seed + 91);
  const u = H * scale;
  const side = r(1) < 0.5 ? -1 : 1;
  const out = cx + side * w * (1.6 + 1.4 * r(2));
  const c = (rgb: RGB, a = 1) => css(mix(rgb, low, fog), a);
  switch (look) {
    case 'neon':
    case 'nightcity':
    case 'downtown': {
      // Street lamps in colour at the bar lines.
      if (beat % beats !== 0) break;
      const col: RGB = look === 'neon' ? (Math.floor(beat / beats) % 2 ? [255, 80, 200] : [80, 220, 255]) : look === 'nightcity' ? [110, 170, 255] : [255, 170, 80];
      for (const sd of [-1, 1]) {
        const lx = cx + sd * w * 1.45;
        g.fillStyle = c([60, 60, 70]);
        g.fillRect(lx - u * 0.005, y - u * 0.5, u * 0.01, u * 0.5);
        const glow = g.createRadialGradient(lx, y - u * 0.5, 0, lx, y - u * 0.5, u * 0.12);
        glow.addColorStop(0, css(col, 0.9 * (1 - fog)));
        glow.addColorStop(1, css(col, 0));
        g.fillStyle = glow;
        g.fillRect(lx - u * 0.12, y - u * 0.62, u * 0.24, u * 0.24);
      }
      break;
    }
    case 'palms':
      if (r(3) < 0.45) palm(g, out, y, u * (0.35 + 0.2 * r(4)), c([60, 80, 50]));
      break;
    case 'coast':
      if (r(3) < 0.4) {
        g.strokeStyle = c([150, 160, 90]);
        g.lineWidth = Math.max(1, u * 0.004);
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.moveTo(out + k * u * 0.01, y);
          g.lineTo(out + k * u * 0.01 + u * 0.02 * (r(10 + k) - 0.5), y - u * 0.06);
          g.stroke();
        }
      }
      break;
    case 'roofs':
      // Plane trees.
      if (r(3) < 0.5) {
        g.fillStyle = c([110, 96, 80]);
        g.fillRect(out - u * 0.008, y - u * 0.22, u * 0.016, u * 0.22);
        g.fillStyle = c([96, 130, 70]);
        g.beginPath();
        g.ellipse(out, y - u * 0.26, u * 0.1, u * 0.07, 0, 0, Math.PI * 2);
        g.fill();
      }
      break;
    case 'fields':
      // A dry-stone wall along the road, sheep now and then.
      g.fillStyle = c([150, 146, 136]);
      for (const sd of [-1, 1]) g.fillRect(cx + sd * w * 1.5 - u * 0.05, y - u * 0.05, u * 0.1, u * 0.05);
      if (r(3) < 0.2) {
        g.fillStyle = c([240, 240, 232]);
        g.beginPath();
        g.ellipse(out, y - u * 0.03, u * 0.035, u * 0.022, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = c([40, 40, 40]);
        g.fillRect(out + side * u * 0.03, y - u * 0.045, u * 0.012, u * 0.012);
      }
      break;
    case 'terraces':
    case 'blocks':
      // Plain lamp posts at the bar lines.
      if (beat % beats === 0) {
        g.fillStyle = c([120, 120, 126]);
        for (const sd of [-1, 1]) g.fillRect(cx + sd * w * 1.45 - u * 0.005, y - u * 0.45, u * 0.01, u * 0.45);
      }
      break;
    case 'peaks':
      // Pines.
      if (r(3) < 0.55) {
        g.fillStyle = c([36, 60, 44]);
        const ph = u * (0.25 + 0.2 * r(4));
        quad(g, out - ph * 0.22, y, out + ph * 0.22, y, out, y - ph);
      }
      break;
    case 'town':
      break;
  }
}

