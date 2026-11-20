// The road view at chosen moments (step 26): each scene, the elements, a build into a drop, signs ahead. With
// ?report= it posts each picture as a PNG for checking by eye.

import type { Scene } from '../src/compose/scenery.ts';
import type { Phase } from '../src/engine/build-drop.ts';
import { AHEAD, drawRoad, type RoadBar, type RoadSign, type RoadState } from '../src/ui/road.ts';
import type { Look } from '../src/ui/looks.ts';

interface Moment {
  name: string;
  caption: string;
  at: number;
  scenes: (bar: number) => Scene;
  phases?: (bar: number) => Phase;
  weather: { energy: number; mood: number; warmth: number; space: number; grit: number };
  signs?: RoadSign[];
  steer?: number;
  beats?: number;
  seed?: number;
  look?: Look;
}

const MOMENTS: Moment[] = [
  { name: 'motorway', caption: 'The motorway by day, a chorus signposted ahead', at: 8.3, scenes: () => 'motorway', weather: { energy: 0.6, mood: 0.7, warmth: 0.5, space: 0.5, grit: 0 }, signs: [{ bar: 12, text: 'Chorus', kind: 'section' }] },
  { name: 'build', caption: 'Climbing a build, the drop over the crest', at: 20.2, scenes: () => 'motorway', phases: (b) => (b >= 20 && b < 22 ? 'build' : b >= 22 ? 'drop' : 'groove'), weather: { energy: 0.8, mood: 0.6, warmth: 0.5, space: 0.5, grit: 0 }, signs: [{ bar: 22, text: 'Drop', kind: 'section' }] },
  { name: 'drop', caption: 'Over the crest: the drop', at: 22.15, scenes: () => 'motorway', phases: (b) => (b >= 20 && b < 22 ? 'build' : b >= 22 ? 'drop' : 'groove'), weather: { energy: 0.9, mood: 0.65, warmth: 0.6, space: 0.5, grit: 0 } },
  { name: 'exit', caption: 'The motorway, the lake coming: an exit signposted', at: 30.5, scenes: (b) => (b >= 35 ? 'lake' : 'motorway'), weather: { energy: 0.5, mood: 0.6, warmth: 0.45, space: 0.55, grit: 0 }, signs: [{ bar: 33, text: 'Lake ▸', kind: 'exit' }, { bar: 35, text: 'Verse', kind: 'section' }] },
  { name: 'lake', caption: 'The lake at dusk', at: 41.4, scenes: () => 'lake', weather: { energy: 0.35, mood: 0.35, warmth: 0.7, space: 0.75, grit: 0 } },
  { name: 'backroad', caption: 'The back road, a new piece asked for', at: 12.6, scenes: () => 'backroad', weather: { energy: 0.45, mood: 0.6, warmth: 0.6, space: 0.4, grit: 0.1 }, signs: [{ bar: 15, text: '▸ Next piece', kind: 'ask' }], steer: -0.5 },
  { name: 'hills', caption: 'The hills, bright and cool', at: 5.1, scenes: () => 'hills', weather: { energy: 0.55, mood: 0.85, warmth: 0.3, space: 0.6, grit: 0 } },
  { name: 'castle', caption: 'The castle, a grand evening', at: 50.7, scenes: () => 'castle', weather: { energy: 0.5, mood: 0.45, warmth: 0.6, space: 0.7, grit: 0 }, signs: [{ bar: 53, text: 'Middle eight', kind: 'section' }] },
  { name: 'clouds', caption: 'The clouds: air, wide and pale', at: 18.9, scenes: () => 'clouds', weather: { energy: 0.3, mood: 0.75, warmth: 0.4, space: 0.95, grit: 0 } },
  { name: 'quarry', caption: 'The quarry: earth, dusty and close', at: 27.3, scenes: () => 'quarry', weather: { energy: 0.6, mood: 0.45, warmth: 0.6, space: 0.3, grit: 0.4 } },
  { name: 'forge', caption: 'The forge at night', at: 9.8, scenes: () => 'forge', weather: { energy: 0.8, mood: 0.15, warmth: 0.8, space: 0.3, grit: 0.5 }, signs: [{ bar: 12, text: 'Chorus', kind: 'section' }] },
  { name: 'rest', caption: 'At rest, before Play', at: 0.001, scenes: () => 'motorway', weather: { energy: 0.3, mood: 0.45, warmth: 0.65, space: 0.6, grit: 0 }, signs: [{ bar: 3, text: 'Press Play', kind: 'section' }], seed: 7 },
  { name: 'jig', caption: 'A jig: two beats a bar, posts passing quicker', at: 6.4, beats: 2, scenes: () => 'backroad', weather: { energy: 0.75, mood: 0.7, warmth: 0.65, space: 0.4, grit: 0.3 } },
  // Each style's own country on the motorway.
  { name: 'look-neon', caption: 'House and disco: the city at night', look: 'neon', at: 3.2, scenes: () => 'motorway', weather: { energy: 0.75, mood: 0.3, warmth: 0.5, space: 0.5, grit: 0 } },
  { name: 'look-nightcity', caption: 'Drum & bass: the city, darker', look: 'nightcity', at: 4.6, scenes: () => 'motorway', weather: { energy: 0.85, mood: 0.2, warmth: 0.3, space: 0.5, grit: 0 } },
  { name: 'look-blocks', caption: 'Hip-hop: blocks and water towers', look: 'blocks', at: 7.1, scenes: () => 'motorway', weather: { energy: 0.55, mood: 0.45, warmth: 0.5, space: 0.4, grit: 0.2 } },
  { name: 'look-palms', caption: 'Bossa, reggaeton, amapiano: the coast with palms', look: 'palms', at: 2.4, scenes: () => 'motorway', weather: { energy: 0.5, mood: 0.75, warmth: 0.75, space: 0.6, grit: 0 } },
  { name: 'look-coast', caption: 'Euro pop: the sea', look: 'coast', at: 5.5, scenes: () => 'motorway', weather: { energy: 0.65, mood: 0.85, warmth: 0.6, space: 0.6, grit: 0 } },
  { name: 'look-roofs', caption: 'Café jazz, the waltz, the crooner: roofs and chimney pots', look: 'roofs', at: 9.3, scenes: () => 'motorway', weather: { energy: 0.4, mood: 0.5, warmth: 0.7, space: 0.5, grit: 0 } },
  { name: 'look-fields', caption: 'Folk: fields, stone walls, a village', look: 'fields', at: 1.7, scenes: () => 'motorway', weather: { energy: 0.6, mood: 0.7, warmth: 0.55, space: 0.55, grit: 0.2 } },
  { name: 'look-terraces', caption: 'British beat and ska: terraced streets', look: 'terraces', at: 6.2, scenes: () => 'motorway', weather: { energy: 0.6, mood: 0.6, warmth: 0.45, space: 0.45, grit: 0.1 } },
  { name: 'look-peaks', caption: 'Grunge and metal: dark peaks', look: 'peaks', at: 8.8, scenes: () => 'motorway', weather: { energy: 0.8, mood: 0.3, warmth: 0.35, space: 0.4, grit: 0.5 } },
  { name: 'look-downtown', caption: 'Soul and funk: downtown neon', look: 'downtown', at: 3.9, scenes: () => 'motorway', weather: { energy: 0.65, mood: 0.35, warmth: 0.7, space: 0.45, grit: 0.1 } },
];

function stateOf(m: Moment): RoadState {
  const bars: RoadBar[] = [];
  for (let b = Math.floor(m.at) - 1; b <= Math.floor(m.at) + AHEAD + 1; b++) bars.push({ bar: b, scene: m.scenes(b), phase: m.phases?.(b) ?? 'groove', ...m.weather, ...(m.look ? { look: m.look } : {}) });
  return { at: m.at, beats: m.beats ?? 4, bars, signs: m.signs ?? [], steer: m.steer ?? 0, seed: m.seed ?? 3 };
}

const box = document.getElementById('roads')!;
const port = new URLSearchParams(location.search).get('report');
const canvases = MOMENTS.map((m) => {
  const fig = document.createElement('figure');
  const c = document.createElement('canvas');
  const cap = document.createElement('figcaption');
  cap.textContent = m.caption;
  fig.append(c, cap);
  box.append(fig);
  return c;
});

async function run(): Promise<void> {
  const results: { name: string; ok: boolean; detail: string }[] = [];
  for (const [i, m] of MOMENTS.entries()) {
    const c = canvases[i]!;
    // Timed on a second draw: a frame's steady cost, not a first draw's one-off setting up.
    drawRoad(c, stateOf(m));
    const t0 = performance.now();
    drawRoad(c, stateOf({ ...m, at: m.at + 0.01 }));
    const ms = performance.now() - t0;
    results.push({ name: `${m.name}: drawn`, ok: c.width > 0 && ms < 40, detail: `${ms.toFixed(1)} ms` });
    if (port) {
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
      if (blob) await fetch(`http://127.0.0.1:${port}/file/road-${m.name}.png`, { method: 'POST', body: blob, mode: 'no-cors' });
    }
  }
  if (port) void fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
}
void run();

// Without a report, the road moves: each picture drives on at 120 bpm.
if (!port) {
  const start = performance.now();
  const loop = () => {
    const bars = ((performance.now() - start) / 1000) * (120 / 60 / 4);
    MOMENTS.forEach((m, i) => drawRoad(canvases[i]!, stateOf({ ...m, at: m.at + (bars % 6) })));
    requestAnimationFrame(loop);
  };
  setTimeout(loop, 500);
}
