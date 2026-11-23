// Tune notes on the beat that aren't chord tones (the composer's own rule). Usage: npx vite-node tools/probe-strong.ts <family> <seed>
import { compose } from '../src/compose/compose.ts';
import { chordAt } from '../src/compose/plan.ts';
import { family } from '../src/families/index.ts';
import { PPQ } from '../src/core/time.ts';
import { isChordTone } from '../src/theory/chords.ts';
const [id, seed] = process.argv.slice(-2);
const c = compose(family(id!), Number(seed));
const BAR = 4 * PPQ;
for (const e of c.all().filter((e) => e.role === 'hook' && (e.tick % BAR) % PPQ === 0)) {
  const ch = chordAt(c.sketch, Math.floor(e.tick / BAR));
  if (!isChordTone(ch, e.pitch)) console.log(Math.floor(e.tick / BAR), (e.tick % BAR) / (PPQ / 4), e.pitch, e.voice ?? '', e.length, ch.symbol);
}
