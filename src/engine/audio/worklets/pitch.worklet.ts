// Pitch shifter (audio-engine.md, section 10): a delay line read by two heads half a window apart.
// Each head's delay sweeps through a 50 ms window at a rate set by the pitch ratio; the heads are
// crossfaded with a Hann curve, so their gains always add up to one.
// processorOptions.ratio = 2^(semitones / 12).

declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  constructor(options?: { processorOptions?: Record<string, unknown> });
  readonly port: MessagePort;
}

class PitchShiftProcessor extends AudioWorkletProcessor {
  private readonly window = Math.round(sampleRate * 0.05);
  private readonly size: number;
  private readonly buf: Float32Array;
  private write = 0;
  private phase = 0;
  private readonly step: number;

  constructor(options?: { processorOptions?: Record<string, unknown> }) {
    super(options);
    const ratio = Number(options?.processorOptions?.ratio ?? 1);
    // The delay changes by (1 - ratio) samples per sample; as a share of the window:
    this.step = (1 - ratio) / this.window;
    this.size = this.window * 2 + 4;
    this.buf = new Float32Array(this.size);
  }

  private read(delay: number): number {
    let pos = this.write - delay;
    while (pos < 0) pos += this.size;
    const i = Math.floor(pos);
    const f = pos - i;
    const a = this.buf[i % this.size]!;
    const b = this.buf[(i + 1) % this.size]!;
    return a + (b - a) * f;
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0];
    const output = outputs[0]?.[0];
    if (!output) return true;
    const w = this.window;
    for (let i = 0; i < output.length; i++) {
      this.buf[this.write] = input ? input[i]! : 0;
      this.phase += this.step;
      this.phase -= Math.floor(this.phase);
      const p1 = this.phase;
      const p2 = (p1 + 0.5) % 1;
      // Delay from 2 samples to a whole window; the Hann gains are 0 where a head jumps.
      const g1 = Math.sin(Math.PI * p1) ** 2;
      const g2 = Math.sin(Math.PI * p2) ** 2;
      output[i] = this.read(2 + p1 * w) * g1 + this.read(2 + p2 * w) * g2;
      this.write = (this.write + 1) % this.size;
    }
    return true;
  }
}

registerProcessor('cue-pitch', PitchShiftProcessor);

// A module, so its declarations stay local to this file.
export {};
