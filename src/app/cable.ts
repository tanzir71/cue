// VB-CABLE routing rules for the desktop app (docs/build/desktop-apps.md, layer 5). Call apps hear Cue
// through VB-CABLE: Cue plays the call mix into "CABLE Input", and Slack, Zoom or Teams use
// "CABLE Output" as their microphone. Pure functions, so the rules have tests.

export interface Device {
  deviceId: string;
  label: string;
}

/** VB-CABLE's playback end: where the call mix goes. */
export const isCableInput = (label: string) => /\bCABLE Input\b/i.test(label);
/** VB-CABLE's recording end: what the call app listens to. Never Cue's own mic. */
export const isCableOutput = (label: string) => /\bCABLE Output\b/i.test(label);

/** The output to pick for Call when none is set yet. */
export function cableFor(outputs: Device[]): string {
  return outputs.find((d) => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications' && isCableInput(d.label))?.deviceId ?? '';
}

/**
 * The mic to open. A saved choice is kept. "System default" is kept too, unless Windows' default mic
 * is VB-CABLE's output (often set for a call app): Cue would then hear its own call mix, so it takes
 * the first real mic instead.
 */
export function micFor(saved: string, inputs: Device[]): string {
  if (saved) return saved;
  const fallback = inputs.find((d) => d.deviceId === 'default');
  if (!fallback || !isCableOutput(fallback.label)) return '';
  return inputs.find((d) => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications' && d.label && !isCableOutput(d.label))?.deviceId ?? '';
}

/** True when version `a` is newer than `b` (dotted numbers, like 0.7.0). */
export function newer(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  if (pa.some(Number.isNaN) || pb.some(Number.isNaN)) return false;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}
