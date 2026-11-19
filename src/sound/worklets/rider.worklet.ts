// The hook rider: keeps the tune a steady amount above the band, as a mix engineer rides a vocal fader. Input 0 is the
// tune (passed through, with gain); input 1 is the rest of the band (measured only). Both are measured with the low
// end taken out (a one-pole high-pass near 150 Hz), so the kick and bass don't decide the balance. The band is
// averaged over about half a second; the tune is heard as the ear hears a melody, by how loud its notes are when they
// sound: a short (0.1 s) level held at its peaks and falling 6 dB a second, so the gaps between struck notes (a
// marimba, a kalimba) don't count as quietness. The gain moves slowly (about 1.5 s), never more than ±6 dB, and holds while the tune rests.

class RiderProcessor extends AudioWorkletProcessor {
  private hookPower = 0;
  private hookHeld = -120;
  private bandPower = 0;
  private gainDb = 0;
  private hpHook = { x: 0, y: 0 };
  private hpBand = { x: 0, y: 0 };
  /** The tune's level above the band to keep, dB, and the tune channel's fader (the tune is measured before it). */
  private target: number;
  private fader: number;
  /** For calibration: the measured difference while the tune plays. */
  private sum = 0;
  private rawSum = 0;
  private count = 0;
  private frames = 0;
  /** How long the tune has sounded so far, seconds: the rider finds its level quickly at first, then rides slowly. */
  private heard = 0;

  constructor(options?: { processorOptions?: { target?: number; fader?: number } }) {
    super();
    this.target = options?.processorOptions?.target ?? -6;
    this.fader = options?.processorOptions?.fader ?? 0;
    this.port.onmessage = (e: MessageEvent<string>) => {
      if (e.data === 'report') this.port.postMessage(this.report());
    };
  }

  /** The tune above the band, on average while it played: as ridden, and as it would have been unridden. */
  private report() {
    return { mean: this.count ? this.sum / this.count : null, raw: this.count ? this.rawSum / this.count : null, gain: this.gainDb };
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const hook = inputs[0] ?? [];
    const band = inputs[1] ?? [];
    const out = outputs[0] ?? [];
    const n = out[0]?.length ?? 128;
    const hpA = Math.exp((-2 * Math.PI * 150) / sampleRate);
    const avg = 1 - Math.exp(-1 / (0.5 * sampleRate));
    const short = 1 - Math.exp(-1 / (0.1 * sampleRate));
    const mono = (chs: Float32Array[], i: number) => (chs.length ? ((chs[0]![i] ?? 0) + (chs[1]?.[i] ?? chs[0]![i] ?? 0)) / 2 : 0);
    for (let i = 0; i < n; i++) {
      const h = mono(hook, i);
      const b = mono(band, i);
      const hy = hpA * (this.hpHook.y + h - this.hpHook.x);
      this.hpHook = { x: h, y: hy };
      const by = hpA * (this.hpBand.y + b - this.hpBand.x);
      this.hpBand = { x: b, y: by };
      this.hookPower += short * (hy * hy - this.hookPower);
      this.bandPower += avg * (by * by - this.bandPower);
    }
    const db = (p: number) => 10 * Math.log10(p + 1e-12);
    this.hookHeld = Math.max(db(this.hookPower), this.hookHeld - (6 * n) / sampleRate);
    const hookDb = this.hookHeld + this.fader;
    const bandDb = db(this.bandPower);
    // Ride only while a tune note is sounding (near its held peak) and the band is there to be measured against.
    const sounding = db(this.hookPower) > this.hookHeld - 4;
    if (sounding && hookDb > -60 && bandDb > -60) {
      const diff = hookDb + this.gainDb - bandDb;
      this.sum += diff;
      this.rawSum += hookDb - bandDb;
      this.count++;
      const want = Math.max(-6, Math.min(6, this.target - (hookDb - bandDb)));
      // A new piece starts with the tune unbalanced, just when a listener is deciding whether they like it: find the
      // level within about a second, then ride gently.
      this.heard += n / sampleRate;
      const settle = this.heard < 2 ? 0.25 : 1.5;
      this.gainDb += (want - this.gainDb) * (1 - Math.exp(-n / (settle * sampleRate)));
    }
    // Every two seconds of audio, say how it's going (read by checks; offline renders deliver these afterwards).
    this.frames += n;
    if (this.frames >= 2 * sampleRate) {
      this.frames = 0;
      this.port.postMessage(this.report());
    }
    const g = 10 ** (this.gainDb / 20);
    for (let c = 0; c < out.length; c++) {
      const src = hook[c] ?? hook[0];
      const dst = out[c]!;
      if (!src) dst.fill(0);
      else for (let i = 0; i < n; i++) dst[i] = src[i]! * g;
    }
    return true;
  }
}

registerProcessor('kumobeat-rider', RiderProcessor);
