// Simple synthesised drums for the timing lab. The real drum synth comes in step 0.3.

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // A fixed pseudo-random sequence, so renders are reproducible.
    let s = 0x2545f491;
    for (let i = 0; i < data.length; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      data[i] = ((s >>> 0) / 0xffffffff) * 2 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** A closed hi-hat: high-passed noise with a short decay. */
export function playHat(ctx: BaseAudioContext, destination: AudioNode, time: number, velocity: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const peak = ctx.createBiquadFilter();
  peak.type = 'peaking';
  peak.frequency.value = 10000;
  peak.gain.value = 6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.6 * velocity, time);
  gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.035);
  src.connect(hp).connect(peak).connect(gain).connect(destination);
  src.start(time);
  src.stop(time + 0.05);
}

/** A sine kick with a falling pitch. */
export function playKick(ctx: BaseAudioContext, destination: AudioNode, time: number, velocity: number): void {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(45, time + 0.08);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.9 * velocity, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);
  osc.connect(gain).connect(destination);
  osc.start(time);
  osc.stop(time + 0.42);
}
