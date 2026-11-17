import { BOOM_BAP, LO_FI } from './hiphop.ts';
import { DEEP_HOUSE, EURO_HOUSE } from './house.ts';
import type { Family } from './types.ts';

export const FAMILIES: Record<string, Family> = {
  [EURO_HOUSE.id]: EURO_HOUSE,
  [DEEP_HOUSE.id]: DEEP_HOUSE,
  [BOOM_BAP.id]: BOOM_BAP,
  [LO_FI.id]: LO_FI,
};

export function family(id: string): Family {
  const f = FAMILIES[id];
  if (!f) throw new Error(`No such family: ${id}`);
  return f;
}

export type { Family, Palette, Progression, SectionTemplate } from './types.ts';
