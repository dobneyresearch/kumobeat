// What changed when a piece comes round again, in words, so the "Each time round" lever shows what it does.

import { SCENES } from '../compose/scenery.ts';
import type { Sketch } from '../compose/types.ts';

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
export const ordinal = (n: number) => ORDINALS[n - 1] ?? `${n}th`;

/** The chords relative to the key, so a lift in key alone doesn't count as new chords. */
const chordsOf = (k: Sketch) => k.progression.chords.map((c) => `${(c.root - k.scale.tonic + 12) % 12}${c.symbol.replace(/^[A-G][♯♭#b]?/, '')}`).join(' ');
const shapeOf = (k: Sketch) => k.sections.map((x) => `${x.template}${x.bars}`).join(' ');
const ADDED: Record<string, string> = { bridge: 'a middle eight', strip: 'a breakdown', drumbreak: 'a drum break' };

export function describeRound(before: Sketch, after: Sketch): string {
  // A change of scenery says where it has gone; coming back says so.
  if (after.scene && after.scene !== before.scene) return `A change of scenery: ${SCENES[after.scene].words}.`;
  if (before.scene && !after.scene) return 'Back on the motorway: the piece’s own groove.';
  const changes: string[] = [];
  if (chordsOf(before) !== chordsOf(after)) changes.push('new chords');
  if (shapeOf(before) !== shapeOf(after)) {
    const added = after.sections.find((x) => ADDED[x.template] && !before.sections.some((y) => y.template === x.template));
    changes.push(added ? `a new shape with ${ADDED[added.template]}` : 'a new shape');
  }
  if ((before.motifVariant ?? 0) !== (after.motifVariant ?? 0)) changes.push('the tune developed');
  if (before.scale.tonic !== after.scale.tonic) changes.push('up a key');
  const round = `${ordinal((after.chapter ?? 0) + 1)} time round`;
  const text =
    changes.length === 0 ? 'much the same, still varying' : changes.length === 1 ? changes[0]! : `${changes.slice(0, -1).join(', ')} and ${changes.at(-1)}`;
  return `${round[0]!.toUpperCase()}${round.slice(1)}: ${text}.`;
}
