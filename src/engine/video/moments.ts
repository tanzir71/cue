// Moments drawn into the camera output and the OBS overlay (camera-and-obs.md, "Moments").
// Sizes are for a 1280 × 720 frame and scale with it. Canvas 2D only, so the console and the
// overlay share these renderers.

export const TIMER_MS = 5 * 60_000;
/** At 0:00 the timer shows `Time` for 10 s, then turns itself off. */
export const TIME_UP_MS = 10_000;
export const CONFETTI_MS = 2500;
export const CONFETTI_PIECES = 120;
/** With reduced motion, confetti shows the name tag for 1 s instead. */
export const CONFETTI_STILL_MS = 1000;

export interface MomentColors {
  paperRaised: string;
  ink: string;
  inkSoft: string;
  chassisBase: string;
  chassisWell: string;
  chassisInk: string;
  chassisInkSoft: string;
  keyBase: string;
}

/** What to draw on one frame. */
export interface MomentsFrame {
  nametag: { name: string; role: string } | null;
  /** Be right back, with the name tag's name under the title. */
  brb: { name: string } | null;
  /** `4:59`, or `Time` at the end. */
  timer: string | null;
  /** Milliseconds since the confetti burst started. */
  confetti: number | null;
  /** The wordmark text on the Be right back card. */
  brand: string;
}

export const noMoments = (brand: string): MomentsFrame => ({ nametag: null, brb: null, timer: null, confetti: null, brand });

/** The timer's text `ms` after it started: `5:00` … `0:01`, then `Time`. */
export function timerText(elapsedMs: number): string {
  const left = Math.ceil((TIMER_MS - elapsedMs) / 1000);
  if (left <= 0) return 'Time';
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

/** True once the timer has shown `Time` for 10 s. */
export const timerDone = (elapsedMs: number) => elapsedMs >= TIMER_MS + TIME_UP_MS;

const FONT_UI = '"Sofia Sans Semi Condensed", "Sofia Sans", system-ui, sans-serif';
const FONT_DISPLAY = '"Sofia Sans Condensed", "Sofia Sans", system-ui, sans-serif';
const FONT_BODY = '"Sofia Sans", system-ui, sans-serif';

/** The faces the moments use. Load them before the first draw. */
export const MOMENT_FONTS = [`600 26px ${FONT_UI}`, `500 18px ${FONT_UI}`, `800 72px ${FONT_DISPLAY}`, `400 28px ${FONT_BODY}`];

export async function loadMomentFonts(doc: Document = document): Promise<void> {
  try {
    await Promise.all(MOMENT_FONTS.map((f) => doc.fonts.load(f)));
  } catch {
    /* fall back to the system face */
  }
}

/** Reads the colours for a finish from tokens.css (the document must load it). */
export function readColors(doc: Document, finish: string): MomentColors {
  const el = doc.createElement('div');
  el.dataset.finish = finish;
  el.hidden = true;
  doc.body.append(el);
  const cs = getComputedStyle(el);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  const c: MomentColors = {
    paperRaised: v('--page-paper-raised'),
    ink: v('--page-ink'),
    inkSoft: v('--page-ink-soft'),
    chassisBase: v('--chassis-base'),
    chassisWell: v('--chassis-well'),
    chassisInk: v('--chassis-ink'),
    chassisInkSoft: v('--chassis-ink-soft'),
    keyBase: v('--key-base'),
  };
  el.remove();
  return c;
}

/** `#rrggbb` to 0..1 RGB, for the compositor's backdrop. */
export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1]!, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

/** Name tag: 32 px from the left and bottom. */
function drawNameTag(g: CanvasRenderingContext2D, s: number, h: number, tag: { name: string; role: string }, c: MomentColors) {
  const nameFont = `600 ${26 * s}px ${FONT_UI}`;
  const roleFont = `500 ${18 * s}px ${FONT_UI}`;
  const nameLine = 26 * 1.12 * s;
  const roleLine = 18 * 1.2 * s;
  const gap = 2 * s;
  const padX = 20 * s;
  const padY = 12 * s;
  g.font = nameFont;
  g.letterSpacing = '0px';
  let textW = g.measureText(tag.name).width;
  if (tag.role) {
    g.font = roleFont;
    g.letterSpacing = `${0.36 * s}px`;
    textW = Math.max(textW, g.measureText(tag.role).width);
  }
  const cardH = padY * 2 + nameLine + (tag.role ? gap + roleLine : 0);
  const cardW = padX * 2 + textW;
  const x = 32 * s;
  const y = h - 32 * s - cardH;
  g.fillStyle = c.paperRaised;
  roundRect(g, x, y, cardW, cardH, 14 * s);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = c.ink;
  g.font = nameFont;
  g.letterSpacing = '0px';
  g.fillText(tag.name, x + padX, y + padY + nameLine / 2);
  if (tag.role) {
    g.fillStyle = c.inkSoft;
    g.font = roleFont;
    g.letterSpacing = `${0.36 * s}px`;
    g.fillText(tag.role, x + padX, y + padY + nameLine + gap + roleLine / 2);
    g.letterSpacing = '0px';
  }
}

/** Be right back: the whole frame, chassis colour, wordmark top-left, title and name. */
function drawBrb(g: CanvasRenderingContext2D, w: number, h: number, s: number, brb: { name: string }, brand: string, c: MomentColors) {
  g.fillStyle = c.chassisBase;
  g.fillRect(0, 0, w, h);
  // The Wordmark (chassis off): 800 30px text, then a 9 px lamp 3 px after it, 6 px above the bottom.
  const left = 48 * s;
  const top = 48 * s;
  g.font = `800 ${30 * s}px ${FONT_DISPLAY}`;
  g.letterSpacing = `${-0.3 * s}px`;
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.fillStyle = c.chassisInk;
  g.fillText(brand, left, top + 30 * s);
  const textW = g.measureText(brand).width;
  g.letterSpacing = '0px';
  g.fillStyle = c.chassisWell;
  g.beginPath();
  g.arc(left + textW + 3 * s + 4.5 * s, top + 30 * s - 6 * s - 4.5 * s, 4.5 * s, 0, Math.PI * 2);
  g.fill();
  // Title and name, left-aligned with the wordmark, the pair centred vertically.
  const titleLine = 72 * s;
  const nameLine = 28 * 1.3 * s;
  const gap = brb.name ? 12 * s : 0;
  const blockH = titleLine + (brb.name ? gap + nameLine : 0);
  const y0 = (h - blockH) / 2;
  g.textBaseline = 'middle';
  g.font = `800 ${72 * s}px ${FONT_DISPLAY}`;
  g.fillStyle = c.chassisInk;
  g.fillText('Back in a moment', left, y0 + titleLine / 2);
  if (brb.name) {
    g.font = `400 ${28 * s}px ${FONT_BODY}`;
    g.fillStyle = c.chassisInkSoft;
    g.fillText(brb.name, left, y0 + titleLine + gap + nameLine / 2);
  }
}

/** The timer chip, 32 px from the top-right. Digits sit in equal cells, so the chip doesn't jitter. */
function drawTimer(g: CanvasRenderingContext2D, w: number, s: number, text: string, c: MomentColors) {
  g.font = `600 ${32 * s}px ${FONT_UI}`;
  g.letterSpacing = '0px';
  const digit = Math.max(...'0123456789'.split('').map((d) => g.measureText(d).width));
  const cells = [...text].map((ch) => (/\d/.test(ch) ? digit : g.measureText(ch).width));
  const textW = cells.reduce((a, b) => a + b, 0);
  const padX = 16 * s;
  const padY = 8 * s;
  const line = 32 * 1.12 * s;
  const chipW = textW + padX * 2;
  const chipH = line + padY * 2;
  const x = w - 32 * s - chipW;
  const y = 32 * s;
  g.fillStyle = c.paperRaised;
  roundRect(g, x, y, chipW, chipH, 12 * s);
  g.fillStyle = c.ink;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  let cx = x + padX;
  [...text].forEach((ch, i) => {
    g.fillText(ch, cx + cells[i]! / 2, y + padY + line / 2);
    cx += cells[i]!;
  });
  g.textAlign = 'left';
}

/** A small, fixed pseudo-random sequence, so every renderer draws the same burst. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ConfettiPiece {
  x: number;
  y: number;
  angle: number;
  w: number;
  h: number;
  color: number;
}

/** Where each piece is `t` ms into the burst, in 1280 × 720 units. Pieces fall from the top edge. */
export function confettiAt(t: number): ConfettiPiece[] {
  const r = rng(0x5eed);
  const sec = t / 1000;
  const g = 900;
  const out: ConfettiPiece[] = [];
  for (let i = 0; i < CONFETTI_PIECES; i++) {
    const x0 = r() * 1280;
    const vx = (r() - 0.5) * 260;
    const vy = 60 + r() * 220;
    const delay = r() * 0.35;
    const spin = (r() - 0.5) * 14;
    const a0 = r() * Math.PI;
    const w = 8 + r() * 6;
    const h = 4 + r() * 3;
    const ts = Math.max(0, sec - delay);
    out.push({ x: x0 + vx * ts, y: -12 + vy * ts + 0.5 * g * ts * ts, angle: a0 + spin * ts, w, h, color: i % 4 });
  }
  return out;
}

/** Confetti: 120 small rectangles from the top edge, with gravity and fade. Never red. */
function drawConfetti(g: CanvasRenderingContext2D, s: number, t: number, c: MomentColors) {
  if (t < 0 || t >= CONFETTI_MS) return;
  const colors = [c.chassisBase, c.chassisInkSoft, c.keyBase, c.ink];
  const fade = t < CONFETTI_MS * 0.6 ? 1 : 1 - (t - CONFETTI_MS * 0.6) / (CONFETTI_MS * 0.4);
  g.save();
  g.globalAlpha = Math.max(0, fade);
  for (const p of confettiAt(t)) {
    g.save();
    g.translate(p.x * s, p.y * s);
    g.rotate(p.angle);
    g.fillStyle = colors[p.color]!;
    g.fillRect((-p.w / 2) * s, (-p.h / 2) * s, p.w * s, p.h * s);
    g.restore();
  }
  g.restore();
}

export interface DrawOptions {
  /** The Desk preview draws the name tag as a page element instead (Figma), so it skips it here. */
  nametag?: boolean;
}

/** Draws the moments over whatever is on the canvas (or on a clear canvas, in the OBS overlay). */
export function drawMoments(g: CanvasRenderingContext2D, w: number, h: number, f: MomentsFrame, c: MomentColors, o: DrawOptions = {}) {
  const s = w / 1280;
  if (f.brb) drawBrb(g, w, h, s, f.brb, f.brand, c);
  else if (f.nametag && o.nametag !== false) drawNameTag(g, s, h, f.nametag, c);
  if (f.timer) drawTimer(g, w, s, f.timer, c);
  if (f.confetti !== null) drawConfetti(g, s, f.confetti, c);
}

/** True when anything would be drawn (so a renderer can skip a frame's work). */
export const hasMoments = (f: MomentsFrame) => !!(f.brb || f.nametag || f.timer || (f.confetti !== null && f.confetti < CONFETTI_MS));

/** Which moments are on, with start times in the page's own clock (performance.now()). */
export interface MomentsState {
  nametag: boolean;
  brb: boolean;
  timerAt: number | null;
  confettiAt: number | null;
  /** With reduced motion, confetti shows the name tag until this time instead. */
  flashUntil: number;
}

export const momentsOff = (): MomentsState => ({ nametag: false, brb: false, timerAt: null, confettiAt: null, flashUntil: 0 });

/** The frame to draw at `now`. The name tag needs a name or a role to show. */
export function frameAt(s: MomentsState, now: number, tag: { name: string; role: string }, brand: string): MomentsFrame {
  const hasTag = !!(tag.name || tag.role);
  const elapsed = s.timerAt === null ? 0 : now - s.timerAt;
  const burst = s.confettiAt === null ? null : now - s.confettiAt;
  return {
    nametag: hasTag && (s.nametag || now < s.flashUntil) ? tag : null,
    brb: s.brb ? { name: tag.name } : null,
    timer: s.timerAt !== null && !timerDone(elapsed) ? timerText(elapsed) : null,
    confetti: burst !== null && burst < CONFETTI_MS ? burst : null,
    brand,
  };
}

/** Fires confetti, or with reduced motion shows the name tag for 1 s instead. */
export function fireConfetti(s: MomentsState, now: number, reducedMotion: boolean): MomentsState {
  return reducedMotion ? { ...s, confettiAt: null, flashUntil: now + CONFETTI_STILL_MS } : { ...s, confettiAt: now };
}

/** Drops whatever has run its course (the timer after `Time`, finished confetti). */
export function settle(s: MomentsState, now: number): MomentsState {
  const timerOver = s.timerAt !== null && timerDone(now - s.timerAt);
  const confettiOver = s.confettiAt !== null && now - s.confettiAt >= CONFETTI_MS;
  if (!timerOver && !confettiOver) return s;
  return { ...s, timerAt: timerOver ? null : s.timerAt, confettiAt: confettiOver ? null : s.confettiAt };
}
