// Audio-thread clock: posts a tick every N render quanta (128 frames each), so the scheduler can be woken
// by the audio clock itself rather than a page timer.

class ClockProcessor extends AudioWorkletProcessor {
  private every = 8;
  private count = 0;
  private running = false;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ start?: number; stop?: boolean }>) => {
      if (e.data.start) {
        this.every = Math.max(1, Math.round((e.data.start / 1000) * sampleRate / 128));
        this.count = 0;
        this.running = true;
      }
      if (e.data.stop) this.running = false;
    };
  }

  process(): boolean {
    if (this.running && ++this.count >= this.every) {
      this.count = 0;
      this.port.postMessage(currentFrame);
    }
    return true;
  }
}

registerProcessor('kumobeat-clock', ClockProcessor);
