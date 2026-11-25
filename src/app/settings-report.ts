// What this listener's Kumobeat has come to, as text to pass on (25 Nov, the author: "allow the system to save my settings to
// communicate them back to you. Like a 'copy settings' option in Advanced"). Nothing is sent anywhere: it is shown, and copied
// when asked. Left out on purpose: the names of kept pieces, files, recordings, and the browser's own description of itself.

import { GROUPS, type Dials } from './mix.ts';
import type { Rejection } from './rejections.ts';
import type { Response } from './store.ts';
import type { Trims } from '../sound/session.ts';

export interface SettingsToPassOn {
  build: string;
  at: Date;
  /** What is playing (or would be), and its dials, beyond what has been learned. */
  now: { style: string; seed: number; playing: boolean; lead?: string; trims: Trims; dials: Dials };
  /** The settings: name and value. */
  settings: readonly (readonly [string, string])[];
  mix: Readonly<Record<string, Trims>>;
  dials: Readonly<Record<string, Dials>>;
  rejections: readonly Rejection[];
  responses: readonly Response[];
  taste: string | null;
}

const signed = (n: number): string => `${n > 0 ? '+' : ''}${Math.round(10 * n) / 10}`;
const trimWords = (t: Trims): string => GROUPS.filter((g) => t[g]).map((g) => `${g} ${signed(t[g]!)}`).join(', ');
const dialNumbers = (d: Dials): string =>
  [d.tempo !== undefined ? `tempo ×${Math.round(1000 * d.tempo) / 1000}` : '', d.variation !== undefined ? `variation ${d.variation}` : '', d.range !== undefined ? `range ${d.range}` : ''].filter(Boolean).join(', ');

/** How many of each, the most first: "ocarina ×3, metal". */
function tally(list: readonly string[]): string {
  const n = new Map<string, number>();
  for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([x, k]) => (k > 1 ? `${x} ×${k}` : x)).join(', ');
}

/** The stars that count: a track's last, newest first; none if taken back. */
export function lastStars(responses: readonly Response[]): { style: string; seed: number; stars: number }[] {
  const last = new Map<string, { style: string; seed: number; stars: number }>();
  for (const r of responses) {
    if (r.kind !== 'stars') continue;
    const k = `${r.familyId} ${r.seed}`;
    last.delete(k);
    if (r.stars) last.set(k, { style: r.familyId, seed: r.seed, stars: r.stars });
  }
  return [...last.values()].reverse();
}

export function settingsReport(s: SettingsToPassOn): string {
  const out: string[] = ['Kumobeat settings', `Build ${s.build}, ${s.at.toISOString().slice(0, 16).replace('T', ' ')} UTC`, ''];
  const part = (title: string, lines: readonly string[]) => {
    if (lines.length) out.push(`${title}:`, ...lines.map((l) => `  ${l}`), '');
  };
  part('Now', [
    `${s.now.style} #${s.now.seed}${s.now.playing ? '' : ' (stopped)'}${s.now.lead ? `, lead ${s.now.lead}` : ''}`,
    ...[trimWords(s.now.trims), dialNumbers(s.now.dials)].filter(Boolean).map((x) => `this track: ${x}`),
  ]);
  part('Settings', s.settings.map(([k, v]) => `${k}: ${v}`));
  const styles = [...new Set([...Object.keys(s.mix), ...Object.keys(s.dials)])].sort();
  part(
    'Learned by style (volumes in dB over the style’s own)',
    styles.flatMap((id) => {
      const words = [trimWords(s.mix[id] ?? {}), dialNumbers(s.dials[id] ?? {})].filter(Boolean).join(', ');
      return words ? [`${id}: ${words}`] : [];
    }),
  );
  const what = ['lead', 'bass', 'rhythm', 'drums', 'style', 'scene'] as const;
  part(
    'Turned down (Change, thumbs, Change it)',
    what.flatMap((w) => {
      const mine = s.rejections.filter((r) => r.what === w);
      return mine.length ? [`${w}: ${tally(mine.map((r) => (w === 'style' || w === 'scene' ? r.value : `${r.value} in ${r.style}`)))}`] : [];
    }),
  );
  part('Stars, newest first', lastStars(s.responses).slice(0, 60).map((x) => `${x.style} #${x.seed}: ${x.stars}`));
  const others = s.responses.filter((r) => r.kind !== 'stars' && r.kind !== 'heard');
  part('Said (the last 200)', others.length ? [tally(others.slice(-200).map((r) => `${r.kind} in ${r.familyId}`))] : []);
  part('What it makes of them', s.taste ? [s.taste] : []);
  return `${out.join('\n').trimEnd()}\n`;
}
