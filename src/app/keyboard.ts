// Keyboard map (console.md, "Keyboard"). Attached to the app tab and to the floating window.
import { sheet, live } from '../state/store';
import { bleepDown, bleepUp, closeSheet, editPad, padDown, padUp, phraseAt, setBank, setLive, stepCategory, stopAll, toggleBoard, toggleMute, voiceDown, voiceUp } from './actions';
import { board } from './data';
import { activeBank } from './obsLink';
import { VOICES } from '../views/types';

/** Physical keys, so the grid keeps its shape on any keyboard layout. */
export const PAD_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
const VOICE_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
const PHRASE_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];

const heldPads = new Map<string, { bank: number; slot: number }>();
const heldVoices = new Set<string>();
let bleepHeld = false;

// Duck-typed rather than instanceof: the floating window is another realm.
function typing(t: EventTarget | null): boolean {
  const el = (t as Element | null)?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  if (!el) return false;
  return el.tagName !== 'INPUT' || !['button', 'checkbox', 'radio', 'range', 'file'].includes((el as HTMLInputElement).type);
}

function releaseAll() {
  if (bleepHeld) {
    bleepHeld = false;
    bleepUp();
  }
  for (const [, p] of heldPads) padUp(p.slot, p.bank);
  heldPads.clear();
  if (heldVoices.size) voiceUp();
  heldVoices.clear();
}

function onKeyDown(e: KeyboardEvent) {
  if (e.defaultPrevented) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (sheet.value) closeSheet();
    else stopAll();
    return;
  }
  if (typing(e.target) || e.ctrlKey || e.metaKey) return;
  const code = e.code;
  if (e.altKey) {
    const i = VOICE_CODES.indexOf(code);
    if (i >= 0) {
      e.preventDefault();
      if (!e.repeat && !heldVoices.has(code)) {
        heldVoices.add(code);
        voiceDown(VOICES[i]!.id);
      }
    }
    return;
  }
  const phrases = board.value === 'phrases';
  const slot = phrases ? -1 : PAD_CODES.indexOf(code);
  const phrase = phrases && !e.shiftKey ? PHRASE_CODES.indexOf(code) : -1;
  if (code === 'Space' || slot >= 0 || phrase >= 0) e.preventDefault();
  if (e.repeat) return;
  if (code === 'Space') {
    bleepHeld = true;
    bleepDown();
  } else if (code === 'KeyL' && e.shiftKey) {
    setLive(!live.value);
  } else if (code === 'KeyM' && !e.shiftKey) {
    toggleMute();
  } else if (code === 'KeyB' && !e.shiftKey) {
    toggleBoard();
  } else if (code === 'BracketLeft' || code === 'BracketRight') {
    e.preventDefault();
    const step = code === 'BracketLeft' ? -1 : 1;
    if (phrases) stepCategory(step);
    else setBank(activeBank.value + step);
  } else if (phrase >= 0) {
    phraseAt(phrase);
  } else if (slot >= 0) {
    const bank = activeBank.value;
    if (e.shiftKey) editPad(slot, null, bank);
    else {
      heldPads.set(code, { bank, slot });
      padDown(slot, bank);
    }
  }
}

function onKeyUp(e: KeyboardEvent) {
  const code = e.code;
  if (code === 'Space' && bleepHeld) {
    e.preventDefault();
    bleepHeld = false;
    bleepUp();
  }
  const pad = heldPads.get(code);
  if (pad) {
    heldPads.delete(code);
    padUp(pad.slot, pad.bank);
  }
  if (heldVoices.delete(code) && heldVoices.size === 0) voiceUp();
}

/** Listens on a document; returns a function that stops listening. */
export function attachKeyboard(doc: Document) {
  const win = doc.defaultView;
  doc.addEventListener('keydown', onKeyDown);
  doc.addEventListener('keyup', onKeyUp);
  win?.addEventListener('blur', releaseAll);
  return () => {
    doc.removeEventListener('keydown', onKeyDown);
    doc.removeEventListener('keyup', onKeyUp);
    win?.removeEventListener('blur', releaseAll);
  };
}
