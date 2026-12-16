// Scene matching (1 Dec; step 34, a photo to a style, read again): drop a photo, see the look it has, its rhythms, its ninths,
// and three styles with reasons.
import { lookName, readScene, rhythmWords, steerFor, stylesForScene, trackFor, trackLink, type Scene, type StyleMatch } from '../src/app/scene.ts';
import { FAMILIES } from '../src/families/index.ts';
import { canInterleave } from '../src/compose/guest.ts';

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
  // The track: the first style at the picture's pace and looseness, a second style taking the verses where there is one.
  const t = trackFor(s, matches);
  $<HTMLAnchorElement>('#track-link').href = trackLink(t);
  const pace = t.tempoAt < 0.35 ? 'at the slow end of its tempo' : t.tempoAt > 0.65 ? 'at the quick end of its tempo' : 'mid-tempo';
  $('#track-says').textContent = `${FAMILIES[t.style]!.name}, ${pace}, ${t.variation < 0.6 ? 'played tight' : t.variation > 0.8 ? 'played loose' : 'played as usual'}${t.guest ? `, with ${t.guest.name} taking the verses (${t.guest.look})` : ''}.`;
  $('#grain').replaceChildren(...t.grain.map((g) => Object.assign(document.createElement('span'), { style: `height:${Math.round(20 + 40 * (g + 1))}%`, title: g.toFixed(2) })));
  $('#matches').replaceChildren(
    ...matches.map((x) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `/?style=${x.id}&mood=${s.steer.mood.toFixed(2)}&richness=${s.steer.richness.toFixed(2)}&element=${steerFor(s, x.id).element.toFixed(2)}`;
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
      // A track made from a picture: the toy opened with a second style taking the verses, its tempo, looseness and grain; live,
      // then rendered ahead as on a phone.
      // (Rendered ahead, a session records what it is given: the guest's band has notes or rendered chunks.)
      const heard = (g: unknown) => { const x = (g as { session?: { notes?: unknown[]; rendered?: number } } | undefined)?.session; return !!x && ((x.notes?.length ?? 0) > 0 || (x.rendered ?? 0) > 0); };
      for (const ahead of ['', '&ahead=1']) {
        const f2 = document.createElement('iframe');
        f2.src = `/?style=bossa-nova&mood=0.6&tempo=0.2&loose=0.5&grain=-9,-5,0,5,9,9,5,0,-5,-9,0,0&with=deep-house&way=band${ahead}`;
        f2.style.cssText = 'width:900px;height:600px';
        document.body.append(f2);
        await new Promise((r) => f2.addEventListener('load', r, { once: true }));
        const w2 = f2.contentWindow as unknown as Pick<Window, "addEventListener"> & { kumobeat?: { state: () => { playing: boolean }; player: () => { position: () => { segment: { guest?: { family: { id: string } }; steering: { tempoAt?: number; grain?: number[]; variation: number } }; composition: { sketch: { bpm: number; guest?: string } } } | null } | null } };
        const errors: string[] = [];
        w2.addEventListener('error', (e) => errors.push(e.message));
        w2.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
        for (let i = 0; i < 200 && !w2.kumobeat; i++) await new Promise((r) => setTimeout(r, 50));
        f2.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
        for (let i = 0; i < 400 && !w2.kumobeat!.player()?.position(); i++) await new Promise((r) => setTimeout(r, 50));
        await new Promise((r) => setTimeout(r, 4000));
        const pos = w2.kumobeat!.player()?.position();
        const seg = pos?.segment;
        check(`a picture’s track: Bossa nova with Deep house taking the verses, at its tempo and grain${ahead ? ', rendered ahead' : ''}`, seg?.guest?.family.id === 'deep-house' && pos?.composition.sketch.guest === 'deep-house' && seg?.steering.tempoAt === 0.2 && seg?.steering.grain?.length === 12 && seg?.steering.variation === 0.5 && w2.kumobeat!.state().playing && !errors.length && (!ahead || heard(seg?.guest)), `${seg?.guest?.family.id} ${ahead ? `guest's band recorded: ${heard(seg?.guest)}` : ''} ${pos?.composition.sketch.bpm} bpm ${JSON.stringify(seg?.steering.grain)} ${errors.join(' | ')}`);
        f2.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
        f2.remove();
      }
      // Style fusion, by link (?fusion=1): with Surprise me on, the track takes a second style that can take turns with it, its groove.
      localStorage.removeItem('kumobeat.surpriseOff');
      const f3 = document.createElement('iframe');
      f3.src = '/?fusion=1';
      f3.style.cssText = 'width:900px;height:600px';
      document.body.append(f3);
      await new Promise((r) => f3.addEventListener('load', r, { once: true }));
      const w3 = f3.contentWindow as unknown as Pick<Window, 'addEventListener'> & { kumobeat?: { state: () => { playing: boolean; familyId: string }; player: () => { position: () => { segment: { steering: { guest?: string } }; composition: { sketch: { guest?: string; guestMode?: string } } } | null } | null } };
      const errs: string[] = [];
      w3.addEventListener('error', (e) => errs.push(e.message));
      w3.addEventListener('unhandledrejection', (e) => errs.push(String(e.reason)));
      for (let i = 0; i < 200 && !w3.kumobeat; i++) await new Promise((r) => setTimeout(r, 50));
      f3.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
      for (let i = 0; i < 400 && !w3.kumobeat!.player()?.position(); i++) await new Promise((r) => setTimeout(r, 50));
      await new Promise((r) => setTimeout(r, 3000));
      const fused = w3.kumobeat!.player()?.position()?.composition.sketch;
      check('Style fusion: a surprise track with a second style’s groove in its verses', !!fused?.guest && fused.guest !== w3.kumobeat!.state().familyId && fused.guestMode === 'kit' && w3.kumobeat!.state().playing && !errs.length, `${w3.kumobeat!.state().familyId} + ${fused?.guest} (${fused?.guestMode}), steered ${w3.kumobeat!.player()?.position()?.segment.steering.guest} ${errs.join(' | ')}`);
      f3.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
      f3.remove();
      // A lead-out on the drive (?leadout=1): a style chosen, the old track takes its groove for a phrase, then the blend.
      const f4 = document.createElement('iframe');
      f4.src = '/?style=bossa-nova&leadout=1&tracksec=300';
      f4.style.cssText = 'width:900px;height:600px';
      document.body.append(f4);
      await new Promise((r) => f4.addEventListener('load', r, { once: true }));
      type Seg = { piece: { family: { id: string } }; composition: { sketch: { guest?: string; guestFrom?: number; bpm: number } } };
      const w4 = f4.contentWindow as unknown as Pick<Window, 'addEventListener'> & { kumobeat?: { chooseStyle: (id: string) => void; state: () => { playing: boolean; familyId: string }; player: () => { lastSwitch: { leadFrom?: number } | null; runs: { segmentAt: (bar: number) => Seg }[]; position: () => { segment: Seg } | null } | null } };
      const errs4: string[] = [];
      w4.addEventListener('error', (e) => errs4.push(e.message));
      w4.addEventListener('unhandledrejection', (e) => errs4.push(String(e.reason)));
      for (let i = 0; i < 200 && !w4.kumobeat; i++) await new Promise((r) => setTimeout(r, 50));
      f4.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
      for (let i = 0; i < 400 && !w4.kumobeat!.player()?.position(); i++) await new Promise((r) => setTimeout(r, 50));
      await new Promise((r) => setTimeout(r, 1500));
      const p4 = w4.kumobeat!.player()!;
      const oldBpm = p4.position()!.segment.composition.sketch.bpm;
      w4.kumobeat!.chooseStyle('deep-house');
      for (let i = 0; i < 400 && !p4.lastSwitch; i++) await new Promise((r) => setTimeout(r, 50));
      const leadFrom = p4.lastSwitch?.leadFrom;
      const ledSeg = leadFrom !== undefined ? p4.runs[0]?.segmentAt(leadFrom) : undefined;
      check('a lead-out on the drive: the old track takes the new one’s groove for a phrase, at its own tempo', leadFrom !== undefined && ledSeg?.piece.family.id === 'bossa-nova' && ledSeg.composition.sketch.guest === 'deep-house' && ledSeg.composition.sketch.guestFrom !== undefined && ledSeg.composition.sketch.bpm === oldBpm && !errs4.length, `from bar ${leadFrom}: ${ledSeg?.piece.family.id} + ${ledSeg?.composition.sketch.guest} from ${ledSeg?.composition.sketch.guestFrom}, ${ledSeg?.composition.sketch.bpm} bpm (was ${oldBpm}) ${errs4.join(' | ')}`);
      for (let i = 0; i < 900 && p4.position()?.segment.piece.family.id !== 'deep-house'; i++) await new Promise((r) => setTimeout(r, 50));
      check('and the new track arrives', p4.position()?.segment.piece.family.id === 'deep-house' && w4.kumobeat!.state().playing && !errs4.length, `${p4.position()?.segment.piece.family.id} ${errs4.join(' | ')}`);
      f4.contentDocument!.querySelector<HTMLButtonElement>('#play')!.click();
      f4.remove();
      // Style fusion on the board (16 Dec): by the slider in More controls (60% at first), kept; at 0 never, at 1 every surprise track.
      const fusedAt = async (kept: string | null): Promise<{ value: string; shown: string; host?: string; guest?: string; leadOut: number; errors: string[] }> => {
        if (kept === null) localStorage.removeItem('kumobeat.fusion');
        else localStorage.setItem('kumobeat.fusion', kept);
        localStorage.removeItem('kumobeat.surpriseOff');
        const f5 = document.createElement('iframe');
        f5.src = '/';
        f5.style.cssText = 'width:900px;height:600px';
        document.body.append(f5);
        await new Promise((r) => f5.addEventListener('load', r, { once: true }));
        const w5 = f5.contentWindow as unknown as Pick<Window, 'addEventListener'> & { kumobeat?: { state: () => { familyId: string }; player: () => { leadOut: number; position: () => { composition: { sketch: { guest?: string } } } | null } | null } };
        const errors: string[] = [];
        w5.addEventListener('error', (e) => errors.push(e.message));
        for (let i = 0; i < 200 && !w5.kumobeat; i++) await new Promise((r) => setTimeout(r, 50));
        const doc = f5.contentDocument!;
        const value = doc.querySelector<HTMLInputElement>('#fusion')!.value;
        const shown = doc.querySelector('#fusion-now')!.textContent ?? '';
        doc.querySelector<HTMLButtonElement>('#play')!.click();
        for (let i = 0; i < 400 && !w5.kumobeat!.player()?.position(); i++) await new Promise((r) => setTimeout(r, 50));
        await new Promise((r) => setTimeout(r, 1500));
        const p5 = w5.kumobeat!.player()!;
        const out = { value, shown, host: w5.kumobeat!.state().familyId, guest: p5.position()?.composition.sketch.guest, leadOut: p5.leadOut, errors };
        doc.querySelector<HTMLButtonElement>('#play')!.click();
        f5.remove();
        return out;
      };
      const usual = await fusedAt(null);
      check('Style fusion’s slider: 60% at first', usual.value === '0.6' && usual.shown === '60%' && usual.leadOut === 0.6 && !usual.errors.length, `${usual.value} ${usual.shown} lead-out ${usual.leadOut} ${usual.errors.join(' | ')}`);
      const never = await fusedAt('0');
      const always = await fusedAt('1');
      check('at 0 never fused, no lead-out; at every track, fused (the slider kept)', never.value === '0' && !never.guest && never.leadOut === 0 && always.value === '1' && always.shown === '100%' && (!!always.guest || !Object.values(FAMILIES).some((g) => canInterleave(FAMILIES[always.host!]!, g))) && always.leadOut === 1 && !never.errors.length && !always.errors.length, `0: ${never.guest ?? 'alone'}, lead-out ${never.leadOut}; 1: ${always.host} + ${always.guest ?? 'none (no partner)'}, lead-out ${always.leadOut} ${[...never.errors, ...always.errors].join(' | ')}`);
      localStorage.removeItem('kumobeat.fusion');
    } catch (e) {
      check('completed', false, (e as Error).stack ?? e);
    }
    await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify(results), mode: 'no-cors' });
  })();
}
