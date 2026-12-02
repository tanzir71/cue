// Pure parts of the mic chain (audio-engine.md, sections 8, 9 and 11), so they can be tested.

export const dbToGain = (db: number) => Math.pow(10, db / 20);
export const gainToDb = (g: number) => (g > 0 ? 20 * Math.log10(g) : -Infinity);
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** Gain knob: 0 to 100 maps linearly from -12 dB to +24 dB (33 is about 0 dB). */
export function gainKnobDb(v: number): number {
  return -12 + (36 * clamp(v)) / 100;
}

/** Monitor knob: 0 is silent, 100 is 0 dB, with a square law so the travel feels even. */
export function monitorKnobGain(v: number): number {
  return Math.pow(clamp(v) / 100, 2);
}

export interface CleanupParams {
  highpass: boolean;
  /** RNNoise wet share, 0..1 (dry is 1 - wet). */
  wet: number;
  /** null: compressor bypassed. */
  compressor: { threshold: number; ratio: number; makeupDb: number } | null;
}

/** Clean-up knob, 0 to 100, drives the whole chain (section 9). */
export function cleanupParams(v: number): CleanupParams {
  const k = clamp(Math.round(v));
  if (k === 0) return { highpass: false, wet: 0, compressor: null };
  if (k <= 40) return { highpass: true, wet: k / 40, compressor: { threshold: -18, ratio: 2, makeupDb: 0 } };
  const t = (k - 40) / 60;
  return { highpass: true, wet: 1, compressor: { threshold: -18 - 10 * t, ratio: 2 + 2 * t, makeupDb: 6 * t } };
}

/** Meter display: -60 to 0 dBFS onto 0 to 1. */
export function meterPosition(db: number): number {
  return Math.max(0, Math.min(1, (db + 60) / 60));
}

/* ---------- Ducking (section 11) ---------- */

export const DUCK_THRESHOLD_DB = -40;
export const DUCK_DEPTH_DB = -14;
export const DUCK_HOLD_MS = 200;
export const DUCK_ATTACK_TC = 0.06;
export const DUCK_RELEASE_TC = 0.5;

export interface DuckState {
  ducked: boolean;
  /** When the voice last went below the threshold, or null while it's above. */
  quietSince: number | null;
}

/** One meter reading in, the next state out. `change` says whether to ramp the duck gain now. */
export function duckStep(s: DuckState, rmsDb: number, now: number, enabled: boolean): { state: DuckState; change: 'duck' | 'release' | null } {
  if (!enabled) return { state: { ducked: false, quietSince: null }, change: s.ducked ? 'release' : null };
  if (rmsDb > DUCK_THRESHOLD_DB) return { state: { ducked: true, quietSince: null }, change: s.ducked ? null : 'duck' };
  const quietSince = s.quietSince ?? now;
  if (s.ducked && now - quietSince >= DUCK_HOLD_MS) return { state: { ducked: false, quietSince }, change: 'release' };
  return { state: { ducked: s.ducked, quietSince }, change: null };
}

/* ---------- Too loud (system.md, "Meter") ---------- */

export const CLIP_DB = -1;
export const CLIP_HOLD_MS = 200;
export const TOO_LOUD_SHOW_MS = 2000;

export interface ClipState {
  /** When the peak went above -1 dBFS, or null while it's below. */
  hotSince: number | null;
  /** Show "Too loud" until this time. */
  showUntil: number;
}

export function clipStep(s: ClipState, peakDb: number, now: number): ClipState {
  if (peakDb <= CLIP_DB) return { hotSince: null, showUntil: s.showUntil };
  const hotSince = s.hotSince ?? now;
  return { hotSince, showUntil: now - hotSince >= CLIP_HOLD_MS ? now + TOO_LOUD_SHOW_MS : s.showUntil };
}

/* ---------- Recorder ---------- */

/** `HH:MM:SS` for the recording timer. */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}

/** `Cue 2026-12-02 14.30.webm` */
export function recordingName(brand: string, d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${brand} ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.webm`;
}
