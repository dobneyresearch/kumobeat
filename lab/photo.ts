// Scene matching (1 Dec; step 34, a photo to a style, read again): drop a photo, see the look it has, its rhythms, its ninths,
// and three styles with reasons.
import { lookName, readScene, rhythmWords, stylesForScene, type Scene, type StyleMatch } from '../src/app/scene.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
let url = '';
/** The last scene read (for the check). */
export let last: Scene | null = null;

export async function read(file: Blob): Promise<StyleMatch[] | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    $('#said').textContent = 'That isn’t a picture this browser can read.';
    return null;
  }
  $('#said').textContent = '';
  const k = 128 / Math.max(bitmap.width, bitmap.height);
  const [w, h] = [Math.max(1, Math.round(bitmap.width * k)), Math.max(1, Math.round(bitmap.height * k))];
  const canvas = new OffscreenCanvas(w, h);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  // (A clear picture is seen on white.)
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const s = readScene(g.getImageData(0, 0, w, h).data, w, h);
  last = s;
  const matches = stylesForScene(s);
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  const img = $<HTMLImageElement>('#photo');
  img.src = url;
  img.onload = () => drawOverlay(s);
  $('#palette').replaceChildren(
    ...s.reading.palette.map((p) => {
      const d = document.createElement('span');
      d.style.background = `rgb(${p.rgb.join()})`;
      d.style.flex = String(p.share);
      d.title = `${Math.round(100 * p.share)}%`;
      return d;
    }),
  );
  const [first, second] = s.looks;
  $('#look').textContent = first!.name;
  $('#look-says').textContent = `${first!.says[0]!.toUpperCase()}${first!.says.slice(1)}. Chosen as ${s.because}.`;
  const also: string[] = [];
  if (second && second.near > 0.75 * first!.near) also.push(`With something of ${second.name} (${second.says}).`);
  also.push(s.agree > 0.8 ? 'All of a piece: the ninths agree.' : s.agree < 0.45 ? 'A picture of parts: the ninths differ.' : 'Mostly of a piece.');
  if (s.centre) also.push(`The middle is ${lookName(s.centre)}.`);
  $('#also').textContent = also.join(' ');
  $('#rhythm').replaceChildren(...rhythmWords(s).map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  const dials: [string, number, string, string][] = [
    ['Pace', s.pace, 'slow', 'quick'],
    ['Feel', s.loose, 'straight', 'loose'],
    ['Mood', s.steer.mood, 'dark', 'bright'],
    ['Richness', s.steer.richness, 'stripped', 'rich'],
    ['Earth ↔ Air', s.steer.element, 'earth', 'air'],
  ];
  $('#spot').replaceChildren(
    ...dials.flatMap(([name, v, lo, hi]) => {
      const n = document.createElement('span');
      n.textContent = name;
      const m = document.createElement('meter');
      m.value = v;
      const word = document.createElement('span');
      word.textContent = v < 0.38 ? lo : v > 0.62 ? hi : 'between';
      return [n, m, word];
    }),
  );
  $('#matches').replaceChildren(
    ...matches.map((x) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `/?style=${x.id}&mood=${s.steer.mood.toFixed(2)}&richness=${s.steer.richness.toFixed(2)}&element=${s.steer.element.toFixed(2)}`;
      a.textContent = x.name;
      a.title = 'Open it in Kumobeat, in the picture’s light';
      li.append(a, `: ${x.why}.`);
      return li;
    }),
  );
  $('#seen').hidden = false;
  return matches;
}

/** The ninths with their looks, and the horizon. */
function drawOverlay(s: Scene): void {
  const img = $<HTMLImageElement>('#photo');
  const c = $<HTMLCanvasElement>('#overlay');
  const [w, h] = [img.clientWidth, img.clientHeight];
  c.width = w * devicePixelRatio;
  c.height = h * devicePixelRatio;
  const g = c.getContext('2d')!;
  g.scale(devicePixelRatio, devicePixelRatio);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    g.beginPath();
    g.moveTo((i * w) / 3, 0);
    g.lineTo((i * w) / 3, h);
    g.moveTo(0, (i * h) / 3);
    g.lineTo(w, (i * h) / 3);
    g.stroke();
  }
  g.font = '600 11px system-ui, sans-serif';
  g.textBaseline = 'top';
  s.cells.forEach((cell, i) => {
    const [x, y] = [((i % 3) * w) / 3 + 5, (Math.floor(i / 3) * h) / 3 + 5];
    const t = lookName(cell.look);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x - 3, y - 2, g.measureText(t).width + 6, 15);
    g.fillStyle = cell.look === s.looks[0]!.id ? '#fff' : '#ffd36b';
    g.fillText(t, x, y);
  });
  if (s.rhythms.horizonStrength > 0.35) {
    g.setLineDash([6, 4]);
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, s.rhythms.horizon * h);
    g.lineTo(w, s.rhythms.horizon * h);
    g.stroke();
  }
}
addEventListener('resize', () => last && drawOverlay(last));

$<HTMLInputElement>('#file').addEventListener('change', (e) => {
  const f = (e.currentTarget as HTMLInputElement).files?.[0];
  if (f) void read(f);
});
const drop = $('#drop');
for (const kind of ['dragenter', 'dragover'] as const) document.addEventListener(kind, (e) => (e.preventDefault(), drop.classList.add('over')));
for (const kind of ['dragleave', 'drop'] as const) document.addEventListener(kind, (e) => (e.preventDefault(), drop.classList.remove('over')));
document.addEventListener('drop', (e) => {
  const f = e.dataTransfer?.files[0];
  if (f) void read(f);
});
document.addEventListener('paste', (e) => {
  const f = [...(e.clipboardData?.files ?? [])][0];
  if (f) void read(f);
});

// The check (?auto=1): pictures made here, read as files, and the toy opened on a style by its address.
const params = new URLSearchParams(location.search);
const port = params.get('report');
if (params.get('auto') === '1' && port) {
  void (async () => {
    const results: { name: string; ok: boolean; detail: string }[] = [];
    const check = (name: string, ok: unknown, detail: unknown = '') => results.push({ name, ok: !!ok, detail: String(detail) });
    try {
      const make = async (paint: (g: OffscreenCanvasRenderingContext2D) => void) => {
        const c = new OffscreenCanvas(900, 600);
        paint(c.getContext('2d')!);
        return c.convertToBlob({ type: 'image/png' });
      };
      const fade = (a: string, b: string) => (g: OffscreenCanvasRenderingContext2D) => {
        const f = g.createLinearGradient(0, 0, 0, 600);
        f.addColorStop(0, a);
        f.addColorStop(1, b);
        g.fillStyle = f;
        g.fillRect(0, 0, 900, 600);
      };
      const snow = await read(await make(fade('#dfe8f2', '#f7fafd')));
      check('a pale, still picture: a look named, three styles', snow?.length === 3 && !$('#seen').hidden && $('#palette').children.length > 0 && /Scandi calm|Misty/.test($('#look').textContent!), `${$('#look').textContent}: ${snow?.map((m) => `${m.name}: ${m.why}`).join('; ')}`);
      const fair = await read(await make((g) => {
        for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) (g.fillStyle = ['#e62e3c', '#fac81e', '#28b450', '#2860e6', '#e63cc8'][(x * 3 + y * 2) % 5]!), g.fillRect(x * 100, y * 100, 100, 100);
      }));
      check('a bright, many-coloured one is another look, with other styles', fair && snow && $('#look').textContent === 'Carnival' && !fair.some((m) => snow.some((s) => s.id === m.id)), `${$('#look').textContent}: ${fair?.map((m) => `${m.name}: ${m.why}`).join('; ')}`);
      check('something that isn’t a picture is said', (await read(new Blob(['hello']))) === null && /isn’t a picture/.test($('#said').textContent!));
      const frame = document.createElement('iframe');
      frame.src = '/?style=nocturne&mood=0.2&richness=0.8&element=0.25';
      frame.style.cssText = 'width:900px;height:600px';
      document.body.append(frame);
      await new Promise((r) => frame.addEventListener('load', r, { once: true }));
      const win = frame.contentWindow as unknown as { kumobeat?: { state: () => { familyId: string; playing: boolean } } };
      for (let i = 0; i < 200 && !win.kumobeat; i++) await new Promise((r) => setTimeout(r, 50));
      frame.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
      for (let i = 0; i < 300 && !win.kumobeat!.state().playing; i++) await new Promise((r) => setTimeout(r, 50));
      check('its link opens the toy in that style, in that light', win.kumobeat!.state().familyId === 'nocturne' && win.kumobeat!.state().playing && frame.contentDocument!.querySelector<HTMLInputElement>('#mood')!.value === '0.2' && frame.contentDocument!.querySelector<HTMLInputElement>('#richness')!.value === '0.8' && frame.contentDocument!.querySelector<HTMLInputElement>('#element')!.value === '0.25', win.kumobeat!.state().familyId);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
