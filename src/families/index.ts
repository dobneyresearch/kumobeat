import { BOOM_BAP, LO_FI } from './hiphop.ts';
import { DEEP_HOUSE, EURO_HOUSE } from './house.ts';
import { AFRO_HOUSE, EURO_POP, NU_DISCO } from './more.ts';
import type { Family } from './types.ts';
import { BOSSA_NOVA, CAFE_JAZZ, SKA } from './mellow.ts';
import { ANTHEM, BRITISH_BEAT, GRUNGE, METAL } from './guitar.ts';
import { FUNK, MOTOWN, SOUL, SOUL_BALLAD, SWING_CROONER, WALL_OF_SOUND } from './soul.ts';
import { MINIMAL, NOCTURNE } from './classical.ts';
import { DANCE_ANTHEM, CRESCENDO, DILLA, DISCO_FUNK, G_FUNK, POP_FUNK } from './producers.ts';
import { DISCO, EURO_DISCO } from './disco.ts';
import { CELTIC, FURNITURE } from './air.ts';
import { CHANSON, IRISH_JIG } from './folk.ts';
import { AMAPIANO, LIQUID_DNB, REGGAETON, TRAP, UK_GARAGE } from './wider.ts';
import { BRITPOP, CLASSIC_CHANSON, COUNTRY, FRENCH_CHANSON, REGGAE } from './newer.ts';
import { VOICES } from './voices.ts';

export const FAMILIES: Record<string, Family> = {
  [EURO_HOUSE.id]: EURO_HOUSE,
  [DEEP_HOUSE.id]: DEEP_HOUSE,
  [BOOM_BAP.id]: BOOM_BAP,
  [LO_FI.id]: LO_FI,
  [EURO_POP.id]: EURO_POP,
  [AFRO_HOUSE.id]: AFRO_HOUSE,
  [NU_DISCO.id]: NU_DISCO,
  [UK_GARAGE.id]: UK_GARAGE,
  [LIQUID_DNB.id]: LIQUID_DNB,
  [TRAP.id]: TRAP,
  [AMAPIANO.id]: AMAPIANO,
  [REGGAETON.id]: REGGAETON,
  [BOSSA_NOVA.id]: BOSSA_NOVA,
  [CAFE_JAZZ.id]: CAFE_JAZZ,
  [SKA.id]: SKA,
  [BRITISH_BEAT.id]: BRITISH_BEAT,
  [GRUNGE.id]: GRUNGE,
  [ANTHEM.id]: ANTHEM,
  [METAL.id]: METAL,
  [MOTOWN.id]: MOTOWN,
  [WALL_OF_SOUND.id]: WALL_OF_SOUND,
  [SOUL.id]: SOUL,
  [FUNK.id]: FUNK,
  [DISCO.id]: DISCO,
  [EURO_DISCO.id]: EURO_DISCO,
  [FURNITURE.id]: FURNITURE,
  [CELTIC.id]: CELTIC,
  [SWING_CROONER.id]: SWING_CROONER,
  [FRENCH_CHANSON.id]: FRENCH_CHANSON,
  [COUNTRY.id]: COUNTRY,
  [REGGAE.id]: REGGAE,
  [CLASSIC_CHANSON.id]: CLASSIC_CHANSON,
  [BRITPOP.id]: BRITPOP,
  [IRISH_JIG.id]: IRISH_JIG,
  [CHANSON.id]: CHANSON,
  [SOUL_BALLAD.id]: SOUL_BALLAD,
  [DILLA.id]: DILLA,
  [G_FUNK.id]: G_FUNK,
  [DISCO_FUNK.id]: DISCO_FUNK,
  [POP_FUNK.id]: POP_FUNK,
  [CRESCENDO.id]: CRESCENDO,
  [DANCE_ANTHEM.id]: DANCE_ANTHEM,
  [MINIMAL.id]: MINIMAL,
  [NOCTURNE.id]: NOCTURNE,
  [VOICES.id]: VOICES,
};

export function family(id: string): Family {
  const f = FAMILIES[id];
  if (!f) throw new Error(`No such family: ${id}`);
  return f;
}

export type { Family, Palette, PlayingStyle, Progression, ProgressionStep, SectionTemplate } from './types.ts';
