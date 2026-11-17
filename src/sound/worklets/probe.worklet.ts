// Onset probe: watches the audio actually being rendered and reports the frame at which each sound starts.
// A sound "starts" when the signal crosses the threshold after at least `gap` seconds below it.

class ProbeProcessor extends AudioWorkletProcessor {
  private threshold = 0.05;
  private gapFrames = Math.round(0.02 * sampleRate);
  private quiet = Infinity;

  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0];
    if (!channel) {
      this.quiet += 128;
      return true;
    }
    let found: number[] | null = null;
    for (let i = 0; i < channel.length; i++) {
      if (Math.abs(channel[i]!) > this.threshold) {
        if (this.quiet >= this.gapFrames) (found ??= []).push(currentFrame + i);
        this.quiet = 0;
      } else {
        this.quiet += 1;
      }
    }
    if (found) this.port.postMessage(found);
    return true;
  }
}

registerProcessor('kumobeat-probe', ProbeProcessor);
