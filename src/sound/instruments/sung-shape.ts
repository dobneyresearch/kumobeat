// The sung voice's pulse, shared by its worklet (sung.worklet.ts) and the voice that levels it (voice.ts). LEADS 22.

/** How long the folds stay open in a cycle, by effort. */
export const openQuotient = (effort: number): number => 0.85 - 0.5 * Math.min(1, Math.max(0, effort));
/** The closing's softness: dB lost at 3 kHz, by effort. */
export const tiltDb = (effort: number): number => 30 * (1 - Math.min(1, Math.max(0, effort))) ** 1.3;
/** The tilt's one-pole corner, Hz (Infinity: none). */
export const tiltCorner = (effort: number): number => {
  const db = tiltDb(effort);
  return db < 0.05 ? Infinity : 3000 / Math.sqrt(10 ** (db / 10) - 1);
};
