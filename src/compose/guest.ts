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

/** Does this note go to the guest? */
export const guestNote = (host: Family, s: PlannedSection, role: Role): boolean => GUEST_ROLES.includes(role) && guestSection(host, s);

/** Can two styles take turns in one song: both in four, their tempos meeting (a little stretch allowed), not the same style. */
export function canInterleave(host: Family, guest: Family): boolean {
  if (host.id === guest.id || host.meter || guest.meter) return false;
  return Math.max(host.tempo[0], guest.tempo[0] * 0.92) <= Math.min(host.tempo[1], guest.tempo[1] * 1.08);
}
