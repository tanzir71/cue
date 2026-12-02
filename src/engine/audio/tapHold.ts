// Tap keeps, hold borrows (voice keys, audio-engine.md section 10). Pure.
export const HOLD_MS = 250;

export function tapOrHold(downAt: number, upAt: number, threshold = HOLD_MS): 'tap' | 'hold' {
  return upAt - downAt > threshold ? 'hold' : 'tap';
}
