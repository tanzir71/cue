// Mic meter (audio-engine.md, section 8): RMS and peak of the input every 20 ms, posted to the page.
// Passes its input through unchanged, so it can sit inline or as a tap.

declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

class MeterProcessor extends AudioWorkletProcessor {
  private readonly frame = Math.round(sampleRate * 0.02);
  private sum = 0;
  private peak = 0;
  private count = 0;

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    const output = outputs[0]?.[0];
    if (input && output) output.set(input);
    const n = output?.length ?? 128;
    for (let i = 0; i < n; i++) {
      const x = input ? input[i]! : 0;
      this.sum += x * x;
      const a = Math.abs(x);
      if (a > this.peak) this.peak = a;
      if (++this.count >= this.frame) {
        const rms = Math.sqrt(this.sum / this.count);
        this.port.postMessage({ rms: rms > 0 ? 20 * Math.log10(rms) : -120, peak: this.peak > 0 ? 20 * Math.log10(this.peak) : -120 });
        this.sum = 0;
        this.peak = 0;
        this.count = 0;
      }
    }
    return true;
  }
}

registerProcessor('cue-meter', MeterProcessor);

// A module, so its declarations stay local to this file.
export {};
