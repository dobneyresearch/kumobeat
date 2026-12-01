// Interleaving (1 Dec, the author: "setting tempo, interleaving and interpolating to try to make a track for the picture… let's get
// all the way to the interleaving stage"). A picture of two looks makes one song in two styles taking turns: the host's key, tempo,
// chords, form and tune throughout, and in the sections that aren't the chorus a guest style plays the band (its drums, bass,
// rhythm, texture and the arrangement round the tune) on its own instruments. The chorus comes home to the host's band. Which
// sections are the guest's is decided from the section itself, so a saved piece needs nothing more than the guest's name.

import type { Family } from '../families/types.ts';
import type { PlannedSection } from './types.ts';
import type { Role } from '../core/project.ts';
import { templateOf } from './forms.ts';

/** The parts the guest plays in its sections; the tune and its singers stay the host's. */
export const GUEST_ROLES: readonly Role[] = ['drums', 'bass', 'chords', 'texture', 'accents'];

/** The sections that stay the host's: the chorus and whatever closes on it. */
const HOME = new Set(['hook', 'chorus', 'outro', 'tag', 'drop', 'drop2', 'finale']);

/** Does the guest play the band in this section? */
export function guestSection(host: Family, s: PlannedSection): boolean {
  if (HOME.has(s.template) || s.kind === 'drop') return false;
  try {
    return templateOf(host, s.template).kind !== 'drop';
  } catch {
    return true;
  }
}

/**
 * How the guest takes over (1 Dec, the author, of the whole band changing at once: "too big a change in tempo and sound… mid song it
 * snatches at the ear too much"; "focusing on the music with the transitions"):
 * - band: the guest's whole band, at once (as first built);
 * - handover: the guest's drums first, its bass a bar later, its chords and the rest a bar after that; the host's drums back for the
 *   last bar before the chorus, leading it in;
 * - groove: the guest's patterns, played on the host's own instruments (the sound stays, the groove changes);
 * - drums: only the guest's drums, on its own kit (the host's bass and chords carry on).
 */
export type GuestMode = 'band' | 'handover' | 'groove' | 'drums';
export const GUEST_MODES: readonly GuestMode[] = ['band', 'handover', 'groove', 'drums'];
const DELAY: Partial<Record<Role, number>> = { drums: 0, bass: 1, chords: 2, texture: 2, accents: 2 };

/** Does the guest write this part at this bar of the piece? */
export function guestWrites(host: Family, s: PlannedSection, role: Role, bar: number, mode: GuestMode = 'band'): boolean {
  if (!GUEST_ROLES.includes(role) || !guestSection(host, s)) return false;
  if (mode === 'drums') return role === 'drums';
  if (mode !== 'handover') return true;
  const into = bar - s.startBar;
  const left = s.startBar + s.bars - 1 - bar;
  // (Its drums hand back a bar before the chorus, where the section is long enough to hand over at all.)
  if (role === 'drums' && left === 0 && s.bars >= 4) return false;
  return into >= Math.min(DELAY[role] ?? 0, s.bars - 1);
}

/** Does this note sound on the guest's own instruments? */
export const guestNote = (host: Family, s: PlannedSection, role: Role, bar: number, mode: GuestMode = 'band'): boolean => mode !== 'groove' && guestWrites(host, s, role, bar, mode);

/** Can two styles take turns in one song: both in four, their tempos meeting (a little stretch allowed), not the same style. */
export function canInterleave(host: Family, guest: Family): boolean {
  if (host.id === guest.id || host.meter || guest.meter) return false;
  return Math.max(host.tempo[0], guest.tempo[0] * 0.92) <= Math.min(host.tempo[1], guest.tempo[1] * 1.08);
}
