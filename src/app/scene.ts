// Scene matching (1 Dec, the author: "possibly to avoid the face and object hurdle we could describe it as 'scene matching'
// and perhaps borrow from ideas about mood and colour from things like interior design or movie art direction"). A picture is
// read as a set is lit and dressed, never for what is in it: its light, its palette's shape, its lines, and two rhythms ("the
// horizontal rhythm will show horizons…, while the vertical rhythm will show space or busy-ness and imply something around
// time"), over the whole and in ninths. It lands on a named look (Golden hour, Neon night, Industrial…), and each look leads to
// styles chosen by hand, so every style can be reached and none takes over (the colour-only match had a few styles winning:
// the jig, Grunge, Britpop). The picture's rhythm picks among the look's styles (busy and quick, steady or loose), and the
// look sets where the music starts on the dials. The picture never leaves the page.

import { FAMILIES } from '../families/index.ts';
import { oklab, readPhoto, spotOf, type Reading, type Spot } from './photo.ts';
import { canInterleave } from '../compose/guest.ts';

/** Each 0–1: what a set designer or a colourist would see. */
export interface Features {
  light: number;
  contrast: number;
  colour: number;
  warm: number;
  variety: number;
  busy: number;
  open: number;
  /** Shares of the picture: plain greys, leaf greens, earth (ochre, terracotta, wood), pastel, sky. */
  grey: number;
  green: number;
  earth: number;
  pastel: number;
  sky: number;
  /** Sand: pale, warm yellow-beige (the author, 1 Dec: "I'd code the sand colour as 'sandy' to lean towards Bossa Nova -
   * summer rather than earth and celtic"). */
  sand: number;
  /** A bright red or orange accent: a small, strongly coloured warm patch (a helmet, a canoe, lit roofs), 1 when it stands
   * out against a muted picture (the author, 1 Dec: "bright highlights (reds) which lifts them out towards things like funk"). */
  accent: number;
  /** Blue and teal anywhere: sea, lake, sky. */
  water: number;
  /** Real blacks: the share of deep shadow (Noir has them; a pale, muted beach doesn't). */
  shadow: number;
  /** A pale, colourless top third: an overcast sky, or a white wall (only a sky with a horizon under it). */
  paleTop: number;
  /** Saturated pinks, violets and cyans in a dark picture. */
  neon: number;
  /** Many different colours in small patches (a crowd, a market, bunting): how many hues the strong colours take. */
  confetti: number;
  /** Teal against orange, the blockbuster grade. */
  tealOrange: number;
  /** Straight lines along the level and the upright, as built things are; nature's edges go every way. */
  straight: number;
}

/** The two rhythms, over the whole picture. */
export interface Rhythms {
  /** Where the strongest band boundary is, 0 at the top; and how strong it is. A low horizon is a big sky. */
  horizon: number;
  horizonStrength: number;
  /** Bands one above another (sky, sea, sand): how many. */
  bands: number;
  /** Uprights across the picture (trunks, posts, windows, people): how many, 0–1. */
  uprights: number;
  /** How evenly spaced they are: 1 a row of windows, 0 a wood. */
  steady: number;
}

export interface Look {
  id: string;
  name: string;
  /** What it reads, in words. */
  says: string;
  /** What the picture is matched on: the feature, where the look has it, how much it counts. */
  wants: [keyof Features, number, number][];
  /** Its styles, the likeliest first. */
  styles: string[];
  /** Styles never suggested with it, from another look (the author: "Metal doesn't go with Wide Open"). */
  avoid?: string[];
}

export const LOOKS: Look[] = [
  { id: 'golden', name: 'Golden hour', says: 'warm, soft light, a low sun', wants: [['warm', 0.88, 2], ['light', 0.55, 1], ['colour', 0.5, 1], ['neon', 0, 1], ['grey', 0.1, 0.5], ['busy', 0.15, 1.5]], styles: ['bossa-nova', 'soul', 'motown', 'amapiano', 'nu-disco', 'g-funk', 'soul-ballad'] },
  { id: 'blue-hour', name: 'Blue hour', says: 'deep cool blue, a few lights', wants: [['warm', 0.18, 2], ['light', 0.3, 2], ['colour', 0.45, 1], ['pastel', 0, 0.5], ['neon', 0, 1.5], ['sky', 0.1, 1]], styles: ['liquid-dnb', 'deep-house', 'nocturne', 'lo-fi', 'dilla'] },
  { id: 'neon', name: 'Neon night', says: 'dark, with saturated pinks and cyans', wants: [['neon', 1, 3], ['light', 0.22, 1], ['contrast', 0.7, 1]], styles: ['euro-disco', 'nu-disco', 'uk-garage', 'euro-house', 'reggaeton', 'dance-anthem', 'trap', 'disco'] },
  { id: 'noir', name: 'Noir', says: 'high contrast, near black and white, hard shadows', wants: [['colour', 0, 2], ['contrast', 0.9, 1.5], ['shadow', 0.75, 2], ['light', 0.35, 0.5], ['busy', 0.3, 0.5]], styles: ['cafe-jazz', 'boom-bap', 'classic-chanson', 'trap', 'swing-crooner'] },
  { id: 'blockbuster', name: 'Blockbuster', says: 'teal against orange, the big-screen grade', wants: [['tealOrange', 1, 4], ['contrast', 0.6, 1], ['colour', 0.55, 1]], styles: ['anthem', 'dance-anthem', 'wall-of-sound'] },
  { id: 'scandi', name: 'Scandi calm', says: 'bright, pale neutrals, room to breathe', wants: [['light', 0.88, 2], ['colour', 0.08, 1.5], ['busy', 0.12, 1], ['contrast', 0.12, 1], ['sky', 0, 0.5], ['straight', 0.7, 1], ['grey', 0.2, 0.5]], styles: ['minimal', 'furniture', 'french-chanson'] },
  { id: 'industrial', name: 'Industrial', says: 'greys, straight lines, rough edges', wants: [['grey', 0.75, 2], ['colour', 0.08, 1], ['straight', 0.65, 0.75], ['busy', 0.45, 0.5], ['light', 0.42, 1.5]], styles: ['britpop', 'grunge', 'uk-garage', 'boom-bap', 'minimal', 'metal'] },
  { id: 'mid-century', name: 'Mid-century', says: 'mustard, teal and walnut, clean lines', wants: [['warm', 0.66, 1], ['colour', 0.45, 1], ['straight', 0.7, 1.5], ['earth', 0.35, 1], ['sky', 0, 1], ['variety', 0.55, 0.5]], styles: ['motown', 'british-beat', 'cafe-jazz', 'pop-funk', 'chanson', 'disco-funk', 'bossa-nova', 'soul'] },
  { id: 'pastel', name: 'Pastel', says: 'light, soft colours', avoid: ['metal', 'grunge', 'trap', 'dance-anthem'], wants: [['pastel', 0.9, 3], ['light', 0.8, 1], ['colour', 0.28, 1], ['sky', 0, 1.5], ['contrast', 0.12, 0.5]], styles: ['french-chanson', 'soul-ballad', 'chanson', 'bossa-nova'] },
  { id: 'earthy', name: 'Earthy', says: 'terracotta, ochre and wood, textured', wants: [['earth', 0.9, 2.5], ['warm', 0.75, 1], ['light', 0.45, 0.5], ['busy', 0.5, 1.5], ['straight', 0.3, 0.5]], styles: ['afro-house', 'amapiano', 'funk', 'dilla', 'reggae', 'voices'] },
  { id: 'wild', name: 'Green and wild', says: 'greens, edges going every way', wants: [['green', 0.8, 3], ['straight', 0.15, 0.5], ['busy', 0.5, 0.5]], styles: ['celtic-air', 'irish-jig', 'country', 'voices'] },
  { id: 'carnival', name: 'Carnival', says: 'saturated, many colours, busy', wants: [['confetti', 0.85, 2.5], ['colour', 0.75, 1], ['variety', 0.75, 1], ['busy', 0.65, 1]], styles: ['disco', 'dance-anthem', 'euro-house', 'disco-funk', 'funk', 'reggaeton', 'pop-funk', 'afro-house', 'ska'] },
  { id: 'candlelit', name: 'Candlelit', says: 'dark and warm, rich shadows', wants: [['light', 0.2, 2], ['warm', 0.85, 2], ['colour', 0.4, 1], ['contrast', 0.5, 0.5], ['neon', 0, 1]], styles: ['crescendo', 'nocturne', 'soul-ballad', 'classic-chanson', 'swing-crooner'] },
  { id: 'misty', name: 'Misty', says: 'soft and grey, low contrast', avoid: ['metal'], wants: [['contrast', 0.08, 2], ['colour', 0.1, 1.5], ['busy', 0.08, 1], ['light', 0.72, 2.5], ['grey', 0.8, 1], ['straight', 0.4, 0.5]], styles: ['lo-fi', 'minimal', 'furniture', 'nocturne', 'swing-crooner'] },
  { id: 'wide', name: 'Wide open', says: 'a big sky over a long horizon', avoid: ['metal', 'grunge', 'wall-of-sound'], wants: [['sky', 0.8, 2.5], ['open', 0.55, 1], ['light', 0.68, 0.5], ['green', 0.15, 0.3], ['busy', 0.25, 1], ['confetti', 0.2, 1]], styles: ['deep-house', 'liquid-dnb', 'anthem', 'crescendo', 'minimal'] },
  // (The author, 1 Dec, of a demonstration with flags: "too noisy and chaotic to be crooner. Chaotic moves towards Wall of Sound,
  // Metal.")
  { id: 'commotion', name: 'Commotion', says: 'noisy and crowded, everything at once', wants: [['busy', 0.75, 2], ['confetti', 0.9, 2], ['colour', 0.3, 0.5], ['open', 0, 1], ['straight', 0.3, 1], ['green', 0, 1], ['sand', 0, 1]], styles: ['wall-of-sound', 'metal', 'grunge', 'anthem'] },
  { id: 'sandy', name: 'Sandy', says: 'sand and sea in summer light', avoid: ['metal', 'grunge'], wants: [['sand', 1, 3], ['sky', 0.8, 1.5], ['light', 0.68, 1], ['warm', 0.6, 0.5], ['green', 0, 0.5]], styles: ['bossa-nova', 'reggae', 'afro-house', 'reggaeton', 'amapiano', 'euro-pop', 'ska'] },
  { id: 'bright-day', name: 'Bright day', says: 'clear daylight, plenty of colour', wants: [['light', 0.68, 1.5], ['colour', 0.6, 1.5], ['contrast', 0.45, 0.5], ['variety', 0.55, 0.5], ['neon', 0, 1], ['pastel', 0.15, 0.5], ['tealOrange', 0, 1]], styles: ['euro-pop', 'britpop', 'afro-house', 'nu-disco', 'reggae', 'euro-house', 'ska', 'british-beat', 'g-funk'] },
];

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a));

type Lab = [number, number, number];
const hueOf = (p: Lab) => ((Math.atan2(p[2], p[1]) * 180) / Math.PI + 360) % 360;
const chromaOf = (p: Lab) => Math.hypot(p[1], p[2]);

/** The set-dresser's shares and the lines, from a picture's OKLab spots; with the colour reading it adds to. */
function featuresOf(lab: Lab[], w: number, h: number, r: Reading): Features {
  const n = Math.max(1, lab.length);
  let [accent, water, shadow, grey, green, earth, sand, pastel, neon, teal, orange, skyTop, paleTop, top] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const hues = new Array<number>(12).fill(0);
  let [warmSum, warmOf] = [0, 0];
  for (let i = 0; i < lab.length; i++) {
    const p = lab[i]!;
    const c0 = chromaOf(p);
    const hue = hueOf(p);
    const L = p[0];
    // Colour as the eye takes it, against how light the spot is: a dim photo's greens are still green (the author, 1 Dec: misty
    // "being used for 'unexposed' where 'green' might come out more").
    const cr = c0 * Math.min(2, 0.6 / Math.max(0.3, L));
    const c = c0;
    // (Calibrated on real photos, 1 Dec: most of a photo's pixels are only a little coloured.)
    if (c < 0.03 && L > 0.2 && L < 0.88) grey++;
    if (cr > 0.025 && hue > 105 && hue < 185 && L > 0.12) green++;
    if (c > 0.045) hues[Math.floor(hue / 30)]!++;
    if (c > 0.03) {
      warmSum += 0.45 * p[1] + 0.9 * p[2];
      warmOf += c;
    }
    if (L < 0.22) shadow++;
    if (c0 > 0.13 && (hue < 75 || hue > 335) && L > 0.35) accent++;
    if (c0 > 0.03 && hue > 190 && hue < 275) water++;
    if (c0 > 0.012 && c0 < 0.1 && hue > 55 && hue < 110 && L > 0.55 && L < 0.92) sand++;
    else if (cr > 0.03 && c < 0.15 && hue > 30 && hue < 95 && L > 0.25 && L < 0.78) earth++;
    const inTop = Math.floor(i / w) < h / 3;
    const skyBlue = c > 0.03 && hue > 205 && hue < 275 && L > 0.5;
    // (A pale blue at the top is sky, not pastel.)
    if (L > 0.78 && c0 > 0.04 && c < 0.11 && !(inTop && skyBlue)) pastel++;
    if (c > 0.13 && (hue < 18 || hue > 285 || (hue > 180 && hue < 280))) neon++;
    if (c > 0.04 && hue > 185 && hue < 245) teal++;
    if (c > 0.08 && hue > 38 && hue < 88) orange++;
    if (inTop) {
      top++;
      if (skyBlue) skyTop++;
      else if (L > 0.82 && c < 0.04) paleTop++;
    }
  }
  // Lines: the brightness's edges (Sobel), the strong ones by their direction.
  let [edges, level, upright] = [0, 0, 0];
  const L = (x: number, y: number) => lab[y * w + x]![0];
  for (let y = 1; y + 1 < h; y++) {
    for (let x = 1; x + 1 < w; x++) {
      const gx = L(x + 1, y - 1) + 2 * L(x + 1, y) + L(x + 1, y + 1) - L(x - 1, y - 1) - 2 * L(x - 1, y) - L(x - 1, y + 1);
      const gy = L(x - 1, y + 1) + 2 * L(x, y + 1) + L(x + 1, y + 1) - L(x - 1, y - 1) - 2 * L(x, y - 1) - L(x + 1, y - 1);
      const m = Math.hypot(gx, gy);
      if (m < 0.12) continue;
      edges += m;
      // The edge runs across the gradient: a gradient straight up and down is a level edge.
      const a = (Math.atan2(Math.abs(gy), Math.abs(gx)) * 180) / Math.PI;
      if (a > 80) level += m;
      else if (a < 10) upright += m;
    }
  }
  // (Edges every way put about a fifth near the two axes.)
  // (Few edges, a soft picture, say little either way.)
  const straight = edges > 0 ? 0.5 + (ramp((level + upright) / edges, 0.3, 0.68) - 0.5) * ramp(edges / n, 0.01, 0.08) : 0.5;
  const share = (k: number) => k / n;
  const darkness = ramp(0.55 - r.light, 0, 0.3);
  return {
    light: r.light,
    contrast: r.contrast,
    // (A photo's mean colour is far below a painted picture's: the reading's scale, stretched.)
    colour: r.colour,
    // Warm by the coloured part, so a lit pumpkin in the dark is warm; a picture with little colour leans to neutral.
    warm: warmOf > 0 ? clamp(0.5 + 0.55 * (warmSum / warmOf) * (0.4 + 0.6 * ramp(warmOf / n, 0, 0.05))) : r.warm,
    variety: r.variety,
    busy: r.busy,
    open: r.open,
    grey: ramp(share(grey), 0.15, 0.85),
    green: ramp(share(green), 0.05, 0.35),
    earth: ramp(share(earth), 0.08, 0.55),
    pastel: ramp(share(pastel), 0.08, 0.5),
    sand: ramp(share(sand), 0.06, 0.35),
    shadow: ramp(share(shadow), 0.04, 0.3),
    water: ramp(share(water), 0.05, 0.4),
    // (A patch, not the whole picture: from half a percent, gone once it is a fifth; stands out more where the rest is muted.)
    accent: ramp(share(accent), 0.004, 0.025) * (1 - ramp(share(accent), 0.12, 0.25)) * (1 - 0.5 * ramp(r.colour, 0.3, 0.6)),
    sky: top ? ramp(skyTop / top, 0.15, 0.75) : 0,
    paleTop: top ? ramp(paleTop / top, 0.15, 0.75) : 0,
    neon: ramp(share(neon), 0.01, 0.1) * darkness,
    confetti: ramp(hues.filter((k) => k > 0.004 * n).length, 2, 7),
    tealOrange: ramp(Math.min(share(teal), share(orange)), 0.04, 0.2),
    straight,
  };
}

/** The two rhythms: bands going down the picture, uprights going across. */
function rhythmsOf(lab: Lab[], w: number, h: number): Rhythms {
  const rows = Array.from({ length: h }, (_, y) => {
    const s: Lab = [0, 0, 0];
    for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) s[k]! += lab[y * w + x]![k]! / w;
    return s;
  });
  const dist = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], 1.5 * (a[1] - b[1]), 1.5 * (a[2] - b[2]));
  const meanOf = (from: number, to: number): Lab => {
    const s: Lab = [0, 0, 0];
    for (let y = from; y < to; y++) for (let k = 0; k < 3; k++) s[k]! += rows[y]![k]! / Math.max(1, to - from);
    return s;
  };
  // The horizon: the row with the most difference between a stretch above and one below.
  let [horizon, strongest] = [0.5, 0];
  const reach = Math.max(1, Math.round(h / 4));
  for (let y = Math.round(0.12 * h); y <= Math.round(0.88 * h); y++) {
    if (y < 1 || y >= h) continue;
    const d = dist(meanOf(Math.max(0, y - reach), y), meanOf(y, Math.min(h, y + reach)));
    if (d > strongest) [horizon, strongest] = [y / h, d];
  }
  // Bands: where one row differs from the next by enough.
  const step = rows.map((_, y) => (y > 0 && y + 1 < h ? dist(rows[y - 1]!, rows[y + 1]!) : 0));
  const top = Math.max(...step, 0);
  let bands = 0;
  for (let y = 1; y + 1 < h; y++) if (step[y]! > Math.max(0.03, 0.35 * top) && step[y]! >= step[y - 1]! && step[y]! > step[y + 1]!) bands++;
  // Uprights: across the picture, the strength of the edges that stand up, column by column.
  const cols = Array.from({ length: w }, (_, x) => {
    if (x === 0 || x + 1 >= w) return 0;
    let s = 0;
    for (let y = 0; y < h; y++) s += Math.abs(lab[y * w + x + 1]![0] - lab[y * w + x - 1]![0]);
    return s / h;
  });
  const mean = cols.reduce((a, b) => a + b, 0) / Math.max(1, w);
  const sd = Math.sqrt(cols.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, w));
  let peaks = 0;
  let last = -9;
  for (let x = 1; x + 1 < w; x++) {
    if (cols[x]! > mean + 0.5 * sd && cols[x]! > 0.015 && cols[x]! >= cols[x - 1]! && cols[x]! > cols[x + 1]! && x - last >= 2) {
      peaks++;
      last = x;
    }
  }
  // Evenly spaced: the column strengths repeat at some spacing (the first peak of their autocorrelation).
  const dev = cols.map((c) => c - mean);
  const power = dev.reduce((a, b) => a + b * b, 0);
  const ac = (lag: number) => (power > 0 ? dev.slice(0, w - lag).reduce((a, b, i) => a + b * dev[i + lag]!, 0) / power : 0);
  let repeat = 0;
  for (let lag = 3; lag <= Math.floor(w / 3); lag++) {
    const r = ac(lag);
    if (r > ac(lag - 1) && r >= ac(lag + 1)) repeat = Math.max(repeat, r);
  }
  const uprights = ramp((peaks * 100) / Math.max(1, w), 2, 13);
  return {
    horizon,
    horizonStrength: ramp(strongest, 0.03, 0.25),
    bands: Math.min(6, bands),
    uprights,
    // (With hardly any uprights, neither steady nor loose.)
    steady: peaks < 3 ? 0.5 : ramp(repeat, 0.1, 0.5),
  };
}

/** How near a picture is to a look: 1 there, falling away. */
export function nearness(f: Features, look: Look): number {
  let [sum, weight] = [0, 0];
  for (const [k, at, w] of look.wants) {
    sum += w * (f[k] - at) ** 2;
    weight += w;
  }
  return Math.exp(-6 * (sum / weight));
}

/**
 * The look decided in steps (1 Dec, the author: "see what fixing the matching in steps does"): first a clear kind of scene (a
 * crowd of colours, a commotion, a beach, greenery, neon, the big-screen grade, a big sky), then by light (dark), then muted or
 * colourful. Each step is a plain test against the picture's readings; the thresholds were set looking at the author's 47 photos.
 * The soft nearness still orders the looks after it.
 */
export function stepLook(f: Features, r: Rhythms, chaos: number): { id: string; because: string } {
  const say = (id: string, because: string) => ({ id, because });
  // 1. A clear kind of scene.
  if (f.tealOrange >= 0.6) return say('blockbuster', 'teal against orange');
  if ((chaos >= 0.7 && f.colour >= 0.35) || (f.colour >= 0.7 && f.confetti >= 0.55)) return say('carnival', 'many colours, everything moving');
  if ((chaos >= 0.7 || (chaos >= 0.5 && f.confetti >= 0.75 && f.contrast >= 0.8)) && f.sand < 0.3) return say('commotion', 'busy and crowded');
  if (f.sand >= 0.5 && (f.water >= 0.3 || f.sky >= 0.6) && (f.warm >= 0.5 || f.water >= 0.25) && f.green < 0.5 && f.earth < 0.5 && (f.straight < 0.5 || f.water >= 0.5)) return say('sandy', 'sand by sea or sky');
  if (f.green >= 0.75) return say('wild', 'mostly green');
  if (f.neon >= 0.5) return say('neon', 'saturated lights in the dark');
  if ((f.sky >= 0.6 || f.water >= 0.6) && r.horizonStrength >= 0.6 && f.busy < 0.4 && chaos < 0.45 && !(f.warm >= 0.75 && f.water < 0.2)) return say('wide', 'a big sky or sea and a long horizon');
  // 2. Dark.
  if (f.light < 0.33) {
    if (f.neon >= 0.3) return say('neon', 'dark, with saturated lights');
    if (f.busy >= 0.35 || f.contrast >= 0.6) return say('noir', 'dark, hard light');
    if (f.warm >= 0.55) return say('candlelit', 'dark and warm');
    return say('blue-hour', 'dark and cool');
  }
  // 3. Warm stone and earth, a warm glow.
  if (f.warm >= 0.8 && f.busy < 0.2 && f.colour >= 0.3) return say('golden', 'a warm, smooth glow');
  if (f.warm >= 0.8 && (f.earth >= 0.35 || f.sand >= 0.45)) return say('earthy', 'warm stone and earth');
  // 4. Muted.
  if (f.colour < 0.185) {
    if (f.contrast >= 0.75 && f.shadow >= 0.3) return say('noir', 'little colour, deep shadows');
    if (f.shadow >= 0.5 && f.contrast >= 0.6) return say('noir', 'little colour, deep shadows');
    if (f.light >= 0.85) return say('scandi', 'pale and clean');
    if (f.light >= 0.62 && f.contrast < 0.45) return say('misty', 'pale, soft and grey');
    if (f.light >= 0.65) return say('scandi', 'pale and clean');
    // (Dim, soft or out of focus drifts to Industrial: the author, 1 Dec.)
    return say('industrial', 'muted and dim');
  }
  // 5. Colourful.
  if (f.pastel >= 0.5) return say('pastel', 'soft, light colours');
  if (f.earth >= 0.7 && f.warm >= 0.8) return say('earthy', 'warm earth colours');
  if (f.warm >= 0.8 && f.busy < 0.3) return say('golden', 'warm, soft light');
  if (f.straight >= 0.6 && f.sky < 0.2 && f.warm >= 0.55) return say('mid-century', 'warm colours, clean lines');
  return say('bright-day', 'clear daylight colours');
}

const lookOf = (f: Features) => LOOKS.map((l) => ({ look: l, near: nearness(f, l) })).sort((a, b) => b.near - a.near);

export interface Cell {
  look: string;
  light: number;
  colour: number;
  busy: number;
}

export interface Scene {
  features: Features;
  rhythms: Rhythms;
  reading: Reading;
  /** The looks nearest, best first, with how near (0–1). */
  looks: { id: string; name: string; says: string; near: number }[];
  /** The ninths, row by row from the top left. */
  cells: Cell[];
  /** How many of the ninths have the picture's look: 1 all of a piece, low a picture of parts. */
  agree: number;
  /** The middle's look, where it differs from the surround (a face, a doorway, a lamp). */
  centre: string | null;
  /** What it reads into: the pace (0 slow, 1 quick), how loose (0 straight, 1 swung), and where the dials start. */
  pace: number;
  loose: number;
  /** How noisy and chaotic: busy, and many colours in small patches. */
  chaos: number;
  /** Why the look, in words (the step that decided it). */
  because: string;
  /** The picture's grain read left to right, twelve columns, −1 (calmer than the rest) to 1 (busier): the noise map's paint. */
  grain: number[];
  steer: { mood: number; richness: number; element: number };
}

/** Pixels (RGBA) of a part of the picture. */
function part(data: Uint8ClampedArray, w: number, x0: number, y0: number, x1: number, y1: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray((x1 - x0) * (y1 - y0) * 4);
  for (let y = y0; y < y1; y++) out.set(data.subarray(4 * (y * w + x0), 4 * (y * w + x1)), 4 * (y - y0) * (x1 - x0));
  return out;
}

function featuresFor(data: Uint8ClampedArray, w: number, h: number): { f: Features; r: Reading; lab: Lab[] } {
  const r = readPhoto(data, w, h);
  const lab = Array.from({ length: w * h }, (_, i) => oklab(data[4 * i]!, data[4 * i + 1]!, data[4 * i + 2]!));
  return { f: featuresOf(lab, w, h, r), r, lab };
}

/** Read a picture as a scene (RGBA pixels; about 128 across is plenty). */
export function readScene(data: Uint8ClampedArray, w: number, h: number): Scene {
  const { f, r, lab } = featuresFor(data, w, h);
  const rhythms = rhythmsOf(lab, w, h);
  // A low, clear horizon is a big sky even where the sky isn't blue.
  f.sky = clamp(Math.max(f.sky, 0.8 * f.paleTop * rhythms.horizonStrength, f.sky * 0.5 + rhythms.horizonStrength * ramp(0.62 - rhythms.horizon, 0, 0.35) * ramp(r.light, 0.35, 0.6)));
  const chaos = clamp(0.65 * f.busy + 0.45 * f.confetti - 0.1);
  const soft = lookOf(f);
  let ranked = soft;
  const cells: Cell[] = [];
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const [x0, x1, y0, y1] = [Math.floor((gx * w) / 3), Math.floor(((gx + 1) * w) / 3), Math.floor((gy * h) / 3), Math.floor(((gy + 1) * h) / 3)];
      if (x1 - x0 < 2 || y1 - y0 < 2) {
        cells.push({ look: soft[0]!.look.id, light: f.light, colour: f.colour, busy: f.busy });
        continue;
      }
      const c = featuresFor(part(data, w, x0, y0, x1, y1), x1 - x0, y1 - y0).f;
      // (The sky is the top row's; and a ninth is read with the whole picture's sky behind it.)
      c.sky = gy === 0 ? Math.max(c.sky, f.sky) : f.sky * 0.5;
      cells.push({ look: lookOf(c)[0]!.look.id, light: c.light, colour: c.colour, busy: c.busy });
    }
  }
  // (Action in the middle, a canoeist in white water, was tried on 1 Dec and taken out: most photos have their subject in the middle,
  // busier than the rest, so the middle's busyness couldn't tell action from an ordinary subject.)
  const step = stepLook(f, rhythms, chaos);
  const first = soft.find((x) => x.look.id === step.id)!;
  // The stepped look first (as near as the nearest, at least), then the rest by nearness.
  ranked = [{ look: first.look, near: Math.max(first.near, soft[0]!.near) }, ...soft.filter((x) => x !== first)];
  const main = ranked[0]!.look.id;
  const agree = cells.filter((c) => c.look === main).length / 9;
  const around = cells.filter((_, i) => i !== 4).map((c) => c.look);
  const usual = around.sort((a, b) => around.filter((x) => x === b).length - around.filter((x) => x === a).length)[0];
  const centre = cells[4]!.look !== usual ? cells[4]!.look : null;
  // The second look: the next nearest, or the parts' commonest other look when the picture is of parts.
  const looks = ranked.slice(0, 3).map(({ look, near }) => ({ id: look.id, name: look.name, says: look.says, near }));
  const counts = new Map<string, number>();
  for (const c of cells) if (c.look !== main) counts.set(c.look, (counts.get(c.look) ?? 0) + 1);
  const other = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (other && other[1] >= 3 && looks[1]?.id !== other[0]) {
    const l = LOOKS.find((x) => x.id === other[0])!;
    const near = ranked.find((x) => x.look.id === other[0])!.near;
    looks.splice(1, 0, { id: l.id, name: l.name, says: l.says, near });
    if (looks.length > 3) looks.length = 3;
  }
  const spot: Spot = spotOf(r);
  return {
    features: f,
    rhythms,
    reading: r,
    looks,
    cells,
    agree,
    centre,
    // Uprights close together and a busy picture are quick; a long, clean horizon slows it.
    chaos,
    because: step.because,
    grain: grainOf(lab, w, h),
    // The noise level sets the pace (the author, 1 Dec: "Tempo should reflect the 'noise' level in the image").
    pace: clamp(ramp(f.busy, 0.3, 0.9) + 0.1 * rhythms.uprights - 0.1 * rhythms.horizonStrength * f.sky),
    // Uprights all over the place, and nature's edges, are loose; evenly spaced and built, straight.
    loose: clamp(0.5 + 0.45 * (0.5 - rhythms.steady) * (rhythms.uprights > 0.1 ? 1.6 : 0.6) + 0.25 * (0.5 - f.straight)),
    steer: {
      mood: spot.mood,
      richness: clamp(0.2 + 0.6 * spot.richness),
      // Air is a big sky and open space; earth is rough, close and built.
      element: clamp(0.5 + 0.45 * (f.sky - 0.3) + 0.35 * (spot.space - 0.5) - 0.6 * spot.grit - 0.15 * f.grey * f.straight),
    },
  };
}

/** How busy each of twelve columns is against the picture's own average, −1 to 1. */
function grainOf(lab: Lab[], w: number, h: number, n = 12): number[] {
  const cols = Array.from({ length: n }, (_, i) => {
    const [x0, x1] = [Math.floor((i * w) / n), Math.max(Math.floor((i * w) / n) + 1, Math.floor(((i + 1) * w) / n))];
    let [sum, count] = [0, 0];
    for (let y = 0; y + 1 < h; y++) {
      for (let x = x0; x < x1 && x + 1 < w; x++) {
        sum += Math.abs(lab[y * w + x + 1]![0] - lab[y * w + x]![0]) + Math.abs(lab[(y + 1) * w + x]![0] - lab[y * w + x]![0]);
        count++;
      }
    }
    return count ? sum / count : 0;
  });
  const mean = cols.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(cols.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  return cols.map((c) => Math.round(100 * clamp((c - mean) / (2 * sd + 0.004), -1, 1)) / 100);
}

/** A track made from the picture: its style, a second style to take turns with it (where the picture has two looks and the two can),
 * and how it is played. */
export interface PictureTrack {
  style: string;
  /** The style taking the verses, and from which look. */
  guest?: { id: string; name: string; look: string };
  /** Where in the style's tempo range, 0–1. */
  tempoAt: number;
  /** The Variation dial for it. */
  variation: number;
  grain: number[];
  steer: Scene['steer'];
}

/**
 * Where the dials start for a style from this picture: no added roughness except for the guitar bands, and bright, colourful pictures
 * cleaner still (the author, 1 Dec: "exclude extra fuzz except for the guitar bands - keep the sound fresh"; "bright highlights point to
 * cleaner sounds").
 */
export function steerFor(s: Scene, styleId: string): Scene['steer'] {
  const guitars = FAMILIES[styleId]?.group === 'Guitar bands';
  const bright = s.features.colour >= 0.4 || s.features.accent >= 0.3 || (s.features.light >= 0.65 && s.features.colour >= 0.25);
  return { ...s.steer, element: guitars ? s.steer.element : Math.max(s.steer.element, bright ? 0.6 : 0.5) };
}

/** The track for a picture: the first style, the picture's rhythm as its playing, and a guest from its other look. */
export function trackFor(s: Scene, matches: StyleMatch[] = stylesForScene(s)): PictureTrack {
  const host = FAMILIES[matches[0]!.id]!;
  // (Only where the picture clearly has two: by the author's rule, what every track does becomes a watermark.)
  // Two clear cases: a subject on a background (the middle its own look, the rest mostly one other), or a picture in two parts (a
  // second look filling three ninths or more).
  const ninths = (id: string) => s.cells.filter((c) => c.look === id).length;
  const around = s.cells.filter((_, i) => i !== 4);
  const surround = around.length ? Math.max(...around.map((c) => around.filter((x) => x.look === c.look).length)) : 0;
  const twoParts = s.looks.slice(1).find((l) => ninths(l.id) >= 3 && ninths(s.looks[0]!.id) >= 3);
  const otherId = s.centre && s.centre !== s.looks[0]!.id && surround >= 5 ? s.centre : twoParts ? twoParts.id : null;
  const other = otherId ? LOOKS.find((l) => l.id === otherId) : undefined;
  const never = (s.features?.sand ?? 0) >= 0.4 ? SANDY_NEVER : [];
  const gid = other?.styles.find((id) => FAMILIES[id] && !never.includes(id) && canInterleave(host, FAMILIES[id]!));
  return {
    style: host.id,
    ...(gid && other ? { guest: { id: gid, name: FAMILIES[gid]!.name, look: other.name } } : {}),
    tempoAt: Math.round(100 * s.pace) / 100,
    // Loose pictures play looser; never below 0.45 nor above 0.9 (the usual is 0.7).
    variation: Math.round(100 * (0.45 + 0.45 * s.loose)) / 100,
    grain: s.grain,
    steer: steerFor(s, host.id),
  };
}

/** The app's address for a picture's track (the photo page's link). */
export function trackLink(t: PictureTrack, base = '/'): string {
  const q = new URLSearchParams({
    style: t.style,
    mood: t.steer.mood.toFixed(2),
    richness: t.steer.richness.toFixed(2),
    element: t.steer.element.toFixed(2),
    tempo: t.tempoAt.toFixed(2),
    loose: t.variation.toFixed(2),
    grain: t.grain.map((g) => Math.round(9 * g)).join(','),
    ...(t.guest ? { with: t.guest.id } : {}),
  });
  return `${base}?${q.toString()}`;
}

export interface StyleMatch {
  id: string;
  name: string;
  look: string;
  why: string;
}

/** A style's own pace and looseness: its tempo (in quarters a minute), how much it swings. */
/** How lively and noisy a style is, against a picture's chaos (the author, 1 Dec: "Reggae over Ska if the scene is less chaotic
 * - Ska for more noisy"). By hand where it matters; else its group's. */
const CHAOS: Record<string, number> = { ska: 0.85, reggae: 0.2, metal: 0.95, grunge: 0.85, 'wall-of-sound': 0.8, 'dance-anthem': 0.75, 'euro-disco': 0.7, reggaeton: 0.7, disco: 0.65, funk: 0.65, 'pop-funk': 0.6, 'swing-crooner': 0.3, 'soul-ballad': 0.15, nocturne: 0.05, minimal: 0.2, furniture: 0.05, 'celtic-air': 0.15, 'irish-jig': 0.6, 'bossa-nova': 0.2, 'lo-fi': 0.2, 'deep-house': 0.35, 'liquid-dnb': 0.55 };
const GROUP_CHAOS: Record<string, number> = { Dance: 0.55, 'Hip-hop': 0.45, Mellow: 0.2, 'Pop & global': 0.5, 'Guitar bands': 0.65, 'Soul & funk': 0.5, Folk: 0.35, Classical: 0.15 };
const chaosOf = (id: string) => CHAOS[id] ?? GROUP_CHAOS[FAMILIES[id]!.group] ?? 0.5;

function paceOfStyle(id: string): { pace: number; loose: number } {
  const f = FAMILIES[id]!;
  let bpm = (f.tempo[0] + f.tempo[1]) / 2;
  // (A six-eight's tempo is in dotted quarters: as felt, a beat and a half.)
  if (f.meter === '6/8') bpm *= 1.5;
  const swing = (f.swing[0] + f.swing[1]) / 2;
  return { pace: ramp(bpm, 70, 150), loose: ramp(swing, 0.02, 0.3) };
}

/** Never with sand in the picture (the author, 1 Dec: "Britpop never feels 'Sandy'"). */
const SANDY_NEVER = ['britpop', 'metal', 'grunge'];

/** A bright red accent in a calm or muted scene lifts it towards funk (the author, 1 Dec). */
const FUNKY = ['funk', 'pop-funk', 'soul', 'disco-funk', 'motown'];
const LIFTED = ['noir', 'industrial', 'misty', 'scandi', 'wide', 'blue-hour', 'bright-day', 'golden', 'earthy', 'wild', 'sandy', 'pastel', 'mid-century'];

/** The styles for a scene: two from its look, the ones whose pace and looseness are nearest the picture's rhythm, and a third
 * from a second look when there is one near enough (a picture of parts), else the look's next. */
export function stylesForScene(s: Scene, many = 3): StyleMatch[] {
  const ranked = (l: Scene['looks'][number]) =>
    (l.id === 'accent' ? FUNKY : LOOKS.find((x) => x.id === l.id)!.styles)
      .filter((id) => FAMILIES[id])
      .map((id, si) => {
        const p = paceOfStyle(id);
        const fit = Math.exp(-(((p.pace - s.pace) / 0.35) ** 2) - (((p.loose - s.loose) / 0.5) ** 2) - (((chaosOf(id) - s.chaos) / 0.3) ** 2));
        // The look's own order counts (its first styles are its own); the rhythm picks among them.
        return { id, look: l.name, score: (0.6 + 0.4 * fit) * (1 - 0.06 * si) };
      })
      .sort((a, b) => b.score - a.score);
  const avoid = [...(LOOKS.find((x) => x.id === s.looks[0]!.id)!.avoid ?? []), ...((s.features?.sand ?? 0) >= 0.4 ? SANDY_NEVER : [])];
  const main = ranked(s.looks[0]!).filter((x) => !avoid.includes(x.id));
  const out = main.slice(0, many - 1);
  const second = s.looks[1];
  const from = second && second.near > 0.75 * s.looks[0]!.near ? ranked(second).filter((x) => !out.some((o) => o.id === x.id) && !avoid.includes(x.id)) : [];
  out.push(...(from.length ? from : main.slice(many - 1)).slice(0, many - out.length));
  if ((s.features?.accent ?? 0) >= 0.3 && LIFTED.includes(s.looks[0]!.id) && !out.some((x) => FUNKY.includes(x.id))) {
    const lift = ranked({ id: 'accent', name: 'A bright red accent', says: '', near: 1 }).filter((x) => !avoid.includes(x.id))[0];
    if (lift) out.splice(1, 0, lift), (out.length = many);
  }
  return out.map(({ id, look }) => {
    const p = paceOfStyle(id);
    const words = [p.pace > 0.6 ? 'quick' : p.pace < 0.35 ? 'unhurried' : 'mid-paced', p.loose > 0.5 ? 'swung' : 'straight'];
    const fits = Math.abs(p.pace - s.pace) < 0.25 && Math.abs(p.loose - s.loose) < 0.35;
    return { id, name: FAMILIES[id]!.name, look, why: `${look}${fits ? `, and ${words.join(' and ')} like the picture’s rhythm` : ''}` };
  });
}

/** The picture's rhythms in words. */
export function rhythmWords(s: Scene): string[] {
  const r = s.rhythms;
  const out: string[] = [];
  if (r.horizonStrength > 0.35) out.push(r.horizon < 0.42 ? 'a high horizon: close, more ground than sky' : r.horizon > 0.58 ? 'a low horizon: a big sky' : 'a horizon through the middle');
  if (r.bands >= 3) out.push(`${r.bands} bands one above another, layered`);
  if (r.uprights > 0.55) out.push(r.steady > 0.6 ? 'many uprights, evenly spaced: a quick, steady pulse' : r.steady < 0.35 ? 'many uprights, unevenly spaced: quick and loose' : 'many uprights: busy');
  else if (r.uprights > 0.2) out.push(r.steady > 0.6 ? 'uprights evenly spaced: a steady pulse' : r.steady < 0.35 ? 'uprights here and there: loose' : 'a few uprights');
  else out.push('hardly any uprights: room and time');
  out.push(s.features.straight > 0.6 ? 'straight lines: built' : s.features.straight < 0.3 ? 'edges every way: natural' : 'lines of both kinds');
  return out;
}

export const lookName = (id: string): string => LOOKS.find((l) => l.id === id)?.name ?? id;
