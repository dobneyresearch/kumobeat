// Captures what the toy plays, sample for sample: copies its two input channels and posts them to the page in
// blocks of about 0.1 s while recording.

class CaptureProcessor extends AudioWorkletProcessor {
  private recording = false;
  private left: Float32Array[] = [];
  private right: Float32Array[] = [];
  private frames = 0;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ record: boolean }>) => {
      this.recording = e.data.record;
      if (!this.recording) this.flush();
    };
  }

  private flush(): void {
    if (!this.frames) return;
    const join = (parts: Float32Array[]) => {
      const out = new Float32Array(this.frames);
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.length;
      }
      return out;
    };
    const l = join(this.left);
    const r = join(this.right);
    this.port.postMessage({ left: l, right: r }, [l.buffer, r.buffer]);
    this.left = [];
    this.right = [];
    this.frames = 0;
  }

  process(inputs: Float32Array[][]): boolean {
    if (this.recording) {
      const input = inputs[0] ?? [];
      const l = input[0] ?? new Float32Array(128);
      const r = input[1] ?? l;
      this.left.push(l.slice());
      this.right.push(r.slice());
      this.frames += l.length;
      if (this.frames >= 4096) this.flush();
    }
    return true;
  }
}

registerProcessor('kumobeat-capture', CaptureProcessor);
