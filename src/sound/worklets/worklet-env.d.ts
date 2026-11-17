// Minimal typings for the AudioWorklet global scope, which TypeScript's DOM library doesn't include.
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor(options?: unknown);
}
declare function registerProcessor(name: string, ctor: new (options?: any) => AudioWorkletProcessor): void;
declare const sampleRate: number;
declare const currentFrame: number;
