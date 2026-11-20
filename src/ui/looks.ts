// Each style's own country (the drive centre, 20 Nov: "perhaps starting to bring in different images for the styles
// too"): what the motorway, the piece's home ground, looks like in that style. The detours keep their own scenes.

export type Look = 'town' | 'neon' | 'nightcity' | 'blocks' | 'coast' | 'palms' | 'roofs' | 'fields' | 'terraces' | 'peaks' | 'downtown';

const LOOKS: Record<string, Look> = {
  // Dance: a city at night, its windows lit; drum & bass darker and faster.
  'euro-house': 'neon', 'deep-house': 'neon', 'nu-disco': 'neon', 'uk-garage': 'neon', disco: 'neon', 'liquid-dnb': 'nightcity',
  // The warm south: a coast with palms.
  'afro-house': 'palms', amapiano: 'palms', reggaeton: 'palms', 'bossa-nova': 'palms',
  // Sunny pop: the sea.
  'euro-pop': 'coast', 'euro-disco': 'coast',
  // Hip-hop: blocks of flats and water towers.
  'boom-bap': 'blocks', trap: 'blocks', 'lo-fi': 'blocks',
  // The café, the dance hall, the crooner: mansard roofs and chimney pots.
  'cafe-jazz': 'roofs', chanson: 'roofs', 'swing-crooner': 'roofs', furniture: 'roofs',
  // Folk: green fields, stone walls, a village spire.
  'celtic-air': 'fields', 'pub-folk': 'fields', 'irish-jig': 'fields',
  // Guitar bands: terraced streets; the heavy ones dark peaks.
  'british-beat': 'terraces', ska: 'terraces', grunge: 'peaks', metal: 'peaks',
  // Soul and funk: downtown, neon over the street.
  motown: 'downtown', soul: 'downtown', funk: 'downtown', 'soul-ballad': 'downtown',
};

export function lookOf(familyId: string): Look {
  return LOOKS[familyId] ?? 'town';
}
