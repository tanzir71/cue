// Moments in the console (camera-and-obs.md, "Moments"): the Desk's four keys, drawn into the
// camera output and sent to the OBS overlay.
import { computed, effect, signal } from '@preact/signals';
import { brand } from '../brand';
import { CONFETTI_MS, fireConfetti, frameAt, momentsOff, settle, timerText, type MomentsFrame, type MomentsState } from '../engine/video/moments';
import { muted, saved } from '../state/store';
import type { MomentId } from '../views/types';
import { forward, forwarding } from './obsLink';

export const moments = signal<MomentsState>(momentsOff());
/** Ticks four times a second while the timer, confetti or a name tag flash runs, so keys follow. */
export const clock = signal(performance.now());

let ticker: ReturnType<typeof setInterval> | undefined;

function busy(s: MomentsState, now: number) {
  return s.timerAt !== null || s.confettiAt !== null || now < s.flashUntil;
}

function tick() {
  const now = performance.now();
  const before = moments.peek();
  const s = settle(before, now);
  if (s !== before) {
    moments.value = s;
    // The timer turned itself off after showing `Time`.
    if (before.timerAt !== null && s.timerAt === null) send('timer', false);
  }
  clock.value = now;
  if (!busy(s, now)) {
    clearInterval(ticker);
    ticker = undefined;
  }
}

function run() {
  if (!ticker) ticker = setInterval(tick, 250);
  tick();
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function send(id: MomentId, on: boolean) {
  const tag = saved.peek().nameTag;
  forward({ type: 'moment', id, on, name: tag.name, role: tag.role, finish: saved.peek().finish });
}

/** Be right back mutes the mic; turning it off puts the mic back as it was. */
let mutedBefore = false;

export function toggleMoment(id: MomentId) {
  const s = moments.peek();
  const now = performance.now();
  if (id === 'nametag') {
    moments.value = { ...s, nametag: !s.nametag };
    send(id, !s.nametag);
  } else if (id === 'brb') {
    if (!s.brb) {
      mutedBefore = muted.peek();
      muted.value = true;
    } else muted.value = mutedBefore;
    moments.value = { ...s, brb: !s.brb };
    send(id, !s.brb);
  } else if (id === 'timer') {
    moments.value = { ...s, timerAt: s.timerAt === null ? now : null };
    send(id, s.timerAt === null);
    run();
  } else {
    moments.value = fireConfetti(s, now, reducedMotion());
    send(id, true);
    run();
  }
}

/** The keys' On states. */
export const momentKeys = computed<Record<MomentId, boolean>>(() => {
  const s = moments.value;
  const now = clock.value;
  return { nametag: s.nametag, brb: s.brb, timer: s.timerAt !== null, confetti: s.confettiAt !== null && now - s.confettiAt < CONFETTI_MS };
});

/** The timer key's label while it runs. */
export const timerLabel = computed(() => {
  const s = moments.value;
  return s.timerAt === null ? '5:00' : timerText(clock.value - s.timerAt);
});

/** The Desk preview shows the name tag as a page element (Figma), not drawn into the picture. */
export const previewTag = computed(() => {
  const s = moments.value;
  return !s.brb && frameAt(s, clock.value, saved.value.nameTag, brand.name).nametag !== null;
});

/** What the camera draws on this frame. Called for every frame, so it only peeks. */
export function momentsFrame(): MomentsFrame {
  return frameAt(moments.peek(), performance.now(), saved.peek().nameTag, brand.name);
}

/** When OBS starts receiving (connected, or the OBS output turned on), it gets the moments that are on. */
effect(() => {
  if (!forwarding.value) return;
  const s = moments.peek();
  if (s.nametag) send('nametag', true);
  if (s.brb) send('brb', true);
});
