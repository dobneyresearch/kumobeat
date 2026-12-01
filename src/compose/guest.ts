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
 * Heard blind (two-styles-v1, 1 Dec): the groove smooth in every pair rated, best in three of six; the band at once noticeable in five.
 * So, the groove with some of the guest's own sound (1 Dec, the author: "We can try it"), its patterns throughout:
 * - kit: the groove, its drums on the guest's own kit;
 * - rhythm: the groove, its drums and bass on the guest's own instruments;
 * - arrive: the groove, the guest's instruments arriving in turn over it (its kit from the second bar, its bass from the third, the rest
 *   from the fourth), the host's drums back for the bar before the chorus.
 */
export type GuestMode = 'band' | 'handover' | 'groove' | 'drums' | 'kit' | 'rhythm' | 'arrive';
export const GUEST_MODES: readonly GuestMode[] = ['band', 'handover', 'groove', 'drums', 'kit', 'rhythm', 'arrive'];
/**
 * How a picture's or a fusion's second style takes over, as the blind listens chose: round one the groove; round two (two-styles-v2) the
 * groove on the guest's own kit, best in three of six and never snatching (the groove alone best in two, noticeable in four).
 */
export const FUSION_WAY: GuestMode = 'kit';
/** The ways that write the guest's patterns throughout and choose only where they sound: these keep the host's feel (its swing). */
const GROOVES = new Set<GuestMode>(['groove', 'kit', 'rhythm', 'arrive']);
export const keepsFeel = (mode: GuestMode = 'band'): boolean => GROOVES.has(mode);
/** Does this way sound anything on the guest's own instruments? */
export const guestSounds = (mode: GuestMode = 'band'): boolean => mode !== 'groove';
const DELAY: Partial<Record<Role, number>> = { drums: 0, bass: 1, chords: 2, texture: 2, accents: 2 };

/**
 * A lead-out (1 Dec, the author: "the transitions between tracks on the drive… I'd still be expecting the drive to feel more jerky as you
 * get the sense of moving from one track to another, compared to the smoothness of two fused styles in one track"): a track ending on the
 * drive takes the next track's groove on its own instruments for its last phrase, from `from` on in whatever section (the chorus too),
 * at its own tempo; then the blend brings in the next track's own drums playing that groove, and its sound. The tune stays its own.
 */
/** Does the guest write this part at this bar of the piece? */
export function guestWrites(host: Family, s: PlannedSection, role: Role, bar: number, mode: GuestMode = 'band', from?: number): boolean {
  if (from !== undefined) return GUEST_ROLES.includes(role) && bar >= from;
  if (!GUEST_ROLES.includes(role) || !guestSection(host, s)) return false;
  if (mode === 'drums') return role === 'drums';
  if (mode !== 'handover') return true;
  return inTurn(s, role, bar, 0);
}

/** Handed over in turn: drums, then the bass a bar later, the rest a bar after; the host's drums back for the bar before the chorus. */
function inTurn(s: PlannedSection, role: Role, bar: number, later: number): boolean {
  const into = bar - s.startBar;
  const left = s.startBar + s.bars - 1 - bar;
  // (Its drums hand back a bar before the chorus, where the section is long enough to hand over at all.)
  if (role === 'drums' && left === 0 && s.bars >= 4) return false;
  return into >= Math.min((DELAY[role] ?? 0) + (s.bars >= 4 ? later : 0), s.bars - 1);
}

/** Does this note sound on the guest's own instruments? */
export function guestNote(host: Family, s: PlannedSection, role: Role, bar: number, mode: GuestMode = 'band', from?: number): boolean {
  // (A lead-out is always on the host's own instruments: the next track's arrive with it, through the blend.)
  if (from !== undefined || !guestWrites(host, s, role, bar, mode)) return false;
  switch (mode) {
    case 'groove':
      return false;
    case 'kit':
      return role === 'drums';
    case 'rhythm':
      return role === 'drums' || role === 'bass';
    case 'arrive':
      return inTurn(s, role, bar, 1);
    default:
      return true;
  }
}

/** Can two styles take turns in one song: both in four, their tempos meeting (a little stretch allowed), not the same style. */
export function canInterleave(host: Family, guest: Family): boolean {
  if (host.id === guest.id || host.meter || guest.meter) return false;
  return Math.max(host.tempo[0], guest.tempo[0] * 0.92) <= Math.min(host.tempo[1], guest.tempo[1] * 1.08);
}
