// Float: the console in a Document Picture-in-Picture window, or a popup where that isn't available.
// Audio stays in this tab; the floating window only renders UI that calls the engine here.
import { render, type VNode } from 'preact';
import { brand } from '../brand';
import * as engine from '../engine/audio/engine';
import { floating } from '../state/store';
import { attachKeyboard } from './keyboard';

export const CONSOLE_SIZE = { pill: { w: 596, h: 68 }, deck: { w: 372, h: 628 }, desk: { w: 1200, h: 760 } } as const;

interface DocPiP {
  requestWindow(o: { width: number; height: number }): Promise<Window>;
  window: Window | null;
}
const docPip = (): DocPiP | undefined => (window as unknown as { documentPictureInPicture?: DocPiP }).documentPictureInPicture;

let win: Window | null = null;
let detachKeys: (() => void) | null = null;

function prepare(w: Window) {
  const d = w.document;
  d.documentElement.lang = document.documentElement.lang;
  d.title = brand.name;
  const base = d.createElement('base');
  base.href = location.href;
  d.head.append(base);
  const meta = d.createElement('meta');
  meta.setAttribute('name', 'viewport');
  meta.setAttribute('content', 'width=device-width, initial-scale=1');
  d.head.append(meta);
  for (const node of document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style')) {
    const copy = node.cloneNode(true) as HTMLLinkElement | HTMLStyleElement;
    if (copy.tagName === 'LINK') (copy as HTMLLinkElement).href = (node as HTMLLinkElement).href;
    d.head.append(copy);
  }
  d.body.className = 'float';
}

function closed() {
  if (!win) return;
  const w = win;
  win = null;
  detachKeys?.();
  detachKeys = null;
  engine.unregisterDocument(w.document);
  engine.setFrameWindow(window);
  try {
    render(null, w.document.body);
  } catch {
    /* the window is already gone */
  }
  floating.value = null;
}

/** Opens the floating window with `view` in it. Call from a click or key press. */
export async function float(view: () => VNode, size: { w: number; h: number }) {
  if (win) {
    win.focus();
    return;
  }
  const pip = docPip();
  let w: Window | null = null;
  let kind: 'pip' | 'popup' = 'pip';
  if (pip) {
    try {
      w = await pip.requestWindow({ width: size.w, height: size.h });
    } catch {
      w = null;
    }
  }
  if (!w) {
    kind = 'popup';
    w = window.open('', `${brand.name.toLowerCase()}-float`, `popup,width=${size.w},height=${size.h}`);
    if (!w) return;
    w.document.open();
    w.document.write('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
    w.document.close();
  }
  win = w;
  prepare(w);
  render(view(), w.document.body);
  engine.registerDocument(w.document);
  engine.setFrameWindow(w);
  detachKeys = attachKeyboard(w.document);
  w.addEventListener('pagehide', closed);
  if (kind === 'popup') w.addEventListener('beforeunload', closed);
  floating.value = kind;
}

/** Fits the floating window to its content (after a size change or when a sheet opens). */
export function fitFloat() {
  const w = win;
  if (!w) return;
  const el = w.document.querySelector<HTMLElement>('.stage');
  if (!el) return;
  const r = el.getBoundingClientRect();
  const dw = Math.ceil(r.width) - w.innerWidth;
  const dh = Math.ceil(r.height) - w.innerHeight;
  if (dw || dh) {
    try {
      w.resizeBy(dw, dh);
    } catch {
      /* resizing needs a user gesture in some browsers */
    }
  }
}

export function unfloat() {
  win?.close();
  closed();
}
