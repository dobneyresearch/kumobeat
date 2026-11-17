// Space effects: a convolution reverb from a generated impulse response, and a tempo-synced ping-pong delay.

/** A stereo reverb impulse: decaying noise that darkens as it decays, after a short pre-delay. */
export function reverbImpulse(ctx: BaseAudioContext, seconds = 1.8, preDelay = 0.02, seed = 7): AudioBuffer {
  const fs = ctx.sampleRate;
  const length = Math.round(fs * (seconds * 1.1 + preDelay));
  const buffer = ctx.createBuffer(2, length, fs);
  const start = Math.round(preDelay * fs);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let s = (seed * 2654435761 + ch * 40503) >>> 0 || 1;
    let y = 0;
    let energy = 0;
    for (let i = start; i < length; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      const noise = ((s >>> 0) / 0xffffffff) * 2 - 1;
      const t = (i - start) / fs;
      // One-pole low-pass whose coefficient rises with time: bright early reflections, dark tail.
      const a = 0.15 + 0.75 * Math.min(1, t / seconds);
      y = (1 - a) * noise + a * y;
      const v = y * Math.exp((-6.9 * t) / seconds);
      data[i] = v;
      energy += v * v;
    }
    const norm = 1 / Math.sqrt(energy || 1);
    for (let i = 0; i < length; i++) data[i]! *= norm;
  }
  return buffer;
}

export interface Reverb {
  input: GainNode;
  output: GainNode;
}

export function createReverb(ctx: BaseAudioContext, seconds = 1.8, preDelay = 0.02, seed = 7): Reverb {
  const input = ctx.createGain();
  const convolver = ctx.createConvolver();
  convolver.normalize = false;
  convolver.buffer = reverbImpulse(ctx, seconds, preDelay, seed);
  // Keep the low end out of the reverb, so it never muddies the kick and bass.
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 250;
  const output = ctx.createGain();
  input.connect(hp).connect(convolver).connect(output);
  return { input, output };
}

export interface Delay {
  input: GainNode;
  output: GainNode;
}

/** Ping-pong delay: left repeat, then right, with filters in the loop so repeats get softer and darker. */
export function createPingPong(ctx: BaseAudioContext, time: number, feedback = 0.38): Delay {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const left = ctx.createDelay(4);
  const right = ctx.createDelay(4);
  left.delayTime.value = time;
  right.delayTime.value = time;
  const fbL = ctx.createGain();
  const fbR = ctx.createGain();
  fbL.gain.value = feedback;
  fbR.gain.value = feedback;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 4500;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 350;
  const merger = ctx.createChannelMerger(2);

  input.connect(hp).connect(lp).connect(left);
  left.connect(fbL).connect(right);
  right.connect(fbR).connect(left);
  left.connect(merger, 0, 0);
  right.connect(merger, 0, 1);
  merger.connect(output);
  return { input, output };
}

export interface Chorus {
  input: GainNode;
  output: GainNode;
}

/**
 * Stereo chorus: two short delays, one per side, swept slowly by different LFOs, mixed with the dry signal.
 * Widens keys and pads without moving their centre.
 */
export function createChorus(ctx: BaseAudioContext, wet = 0.5): Chorus {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  dry.gain.value = 1 - wet * 0.5;
  input.connect(dry).connect(output);
  const merger = ctx.createChannelMerger(2);
  const mono = ctx.createGain();
  mono.channelCount = 1;
  mono.channelCountMode = 'explicit';
  mono.channelInterpretation = 'speakers';
  input.connect(mono);
  for (const [side, base, rate] of [
    [0, 0.014, 0.23],
    [1, 0.019, 0.31],
  ] as const) {
    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = base;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const depth = ctx.createGain();
    depth.gain.value = 0.0022;
    lfo.connect(depth).connect(delay.delayTime);
    lfo.start();
    const level = ctx.createGain();
    level.gain.value = wet;
    mono.connect(delay).connect(level).connect(merger, 0, side);
  }
  merger.connect(output);
  return { input, output };
}
