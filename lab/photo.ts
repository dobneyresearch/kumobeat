// A photo to a style (step 34): drop a photo, see its palette, where it lands, and three styles with reasons.
import { readPhoto, SPOT, spotOf, stylesFor, wordFor } from '../src/app/photo.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const NAMES: Record<(typeof SPOT)[number], string> = { mood: 'Mood', energy: 'Energy', warmth: 'Warmth', space: 'Space', grit: 'Grit', richness: 'Richness' };
let url = '';

export async function read(file: Blob): Promise<ReturnType<typeof stylesFor> | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    $('#said').textContent = 'That isn’t a picture this browser can read.';
    return null;
  }
  $('#said').textContent = '';
  const k = 96 / Math.max(bitmap.width, bitmap.height);
  const [w, h] = [Math.max(1, Math.round(bitmap.width * k)), Math.max(1, Math.round(bitmap.height * k))];
  const canvas = new OffscreenCanvas(w, h);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  // (A clear picture is seen on white.)
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const r = readPhoto(g.getImageData(0, 0, w, h).data, w, h);
  const spot = spotOf(r);
  const matches = stylesFor(spot);
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  $<HTMLImageElement>('#photo').src = url;
  $('#palette').replaceChildren(
    ...r.palette.map((s) => {
      const d = document.createElement('span');
      d.style.background = `rgb(${s.rgb.join()})`;
      d.style.flex = String(s.share);
      d.title = `${Math.round(100 * s.share)}%`;
      return d;
    }),
  );
  $('#spot').replaceChildren(
    ...SPOT.flatMap((key) => {
      const name = document.createElement('span');
      name.textContent = NAMES[key];
      const m = document.createElement('meter');
      m.value = spot[key];
      const word = document.createElement('span');
      word.textContent = wordFor(key, spot[key]);
      return [name, m, word];
    }),
  );
  $('#matches').replaceChildren(
    ...matches.map((x) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `/?style=${x.id}&mood=${spot.mood.toFixed(2)}`;
      a.textContent = x.name;
      a.title = 'Open it in Kumobeat, in the photo’s light';
      li.append(a, `: ${x.why}.`);
      return li;
    }),
  );
  $('#seen').hidden = false;
  return matches;
}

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
      check('a pale, still picture', snow?.length === 3 && !$('#seen').hidden && $('#palette').children.length > 0, snow?.map((m) => `${m.name}: ${m.why}`).join('; '));
      const fair = await read(await make((g) => {
        for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) (g.fillStyle = ['#e62e3c', '#fac81e', '#28b450', '#2860e6', '#e63cc8'][(x * 3 + y * 2) % 5]!), g.fillRect(x * 100, y * 100, 100, 100);
      }));
      check('a bright, many-coloured one finds other styles', fair && snow && !fair.some((m) => snow.some((s) => s.id === m.id)), fair?.map((m) => `${m.name}: ${m.why}`).join('; '));
      check('something that isn’t a picture is said', (await read(new Blob(['hello']))) === null && /isn’t a picture/.test($('#said').textContent!));
      const frame = document.createElement('iframe');
      frame.src = '/?style=nocturne&mood=0.2';
      frame.style.cssText = 'width:900px;height:600px';
      document.body.append(frame);
      await new Promise((r) => frame.addEventListener('load', r, { once: true }));
      const win = frame.contentWindow as unknown as { kumobeat?: { state: () => { familyId: string; playing: boolean } } };
      for (let i = 0; i < 200 && !win.kumobeat; i++) await new Promise((r) => setTimeout(r, 50));
      frame.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
      for (let i = 0; i < 300 && !win.kumobeat!.state().playing; i++) await new Promise((r) => setTimeout(r, 50));
      check('its link opens the toy in that style, in that light', win.kumobeat!.state().familyId === 'nocturne' && win.kumobeat!.state().playing && frame.contentDocument!.querySelector<HTMLInputElement>('#mood')!.value === '0.2', win.kumobeat!.state().familyId);
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
