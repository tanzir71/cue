// Phrase clean-up at decode time (audio-engine.md, section 7): trim silence, then one gain per clip.
// Pure functions over samples, so they can be tested without an AudioContext.

const db = (x: number) => Math.pow(10, x / 20);

export const TRIM_DB = -50;
export const TRIM_KEEP_S = 0.03;
export const TARGET_RMS_DB = -20;
export const PEAK_CEILING_DB = -1;

/** The sample range to keep: from the first to the last sample above -50 dBFS, plus 30 ms either side. */
export function trimBounds(data: Float32Array, sampleRate: number): { start: number; end: number } {
  const floor = db(TRIM_DB);
  let first = -1;
  let last = -1;
  for (let i = 0; i < data.length; i++) {
    if (Math.abs(data[i]!) > floor) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 0) return { start: 0, end: 0 };
  const keep = Math.round(TRIM_KEEP_S * sampleRate);
  return { start: Math.max(0, first - keep), end: Math.min(data.length, last + 1 + keep) };
}

/** One gain that brings the clip to an RMS of -20 dBFS without letting its peak pass -1 dBFS. */
export function normaliseGain(data: Float32Array, start = 0, end = data.length): number {
  let sum = 0;
  let peak = 0;
  for (let i = start; i < end; i++) {
    const x = data[i]!;
    sum += x * x;
    const a = Math.abs(x);
    if (a > peak) peak = a;
  }
  const n = end - start;
  if (n <= 0 || peak === 0) return 1;
  const rms = Math.sqrt(sum / n);
  return Math.min(db(TARGET_RMS_DB) / rms, db(PEAK_CEILING_DB) / peak);
}

/** Trimmed and normalised copy of a mono clip. */
export function cleanClip(data: Float32Array, sampleRate: number): Float32Array<ArrayBuffer> {
  const { start, end } = trimBounds(data, sampleRate);
  const gain = normaliseGain(data, start, end);
  const out = new Float32Array(end - start);
  for (let i = 0; i < out.length; i++) out[i] = data[start + i]! * gain;
  return out;
}
