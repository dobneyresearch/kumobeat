// Render the guitar's plucked string (src/sound/instruments/guitar.ts) for one note, outside the browser, for
// tools/bench-guitar.py. Usage: npx vite-node tools/render-string.ts <plain|learned> <midi pitch> <pluck> <ring> <seconds> <out.f32>
// (raw mono float32 at 48 kHz).
import { writeFileSync } from 'node:fs';
const [way, pitchS, pluckS, ringS, secsS, outPath] = process.argv.slice(-6);
const ctx = {
  sampleRate: 48000,
  createBuffer: (_c: number, length: number, sampleRate: number) => {
    const data = new Float32Array(length);
    return { length, sampleRate, duration: length / sampleRate, getChannelData: () => data };
  },
} as unknown as BaseAudioContext;
const { stringBuffer, learnedStringBuffer } = await import('../src/sound/instruments/guitar.ts');
const make = way === 'learned' ? learnedStringBuffer : stringBuffer;
const b = make(ctx, Number(pitchS), Number(pluckS), Number(secsS), Number(ringS), 0);
writeFileSync(outPath!, Buffer.from(b.getChannelData(0).buffer));
