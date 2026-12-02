// Press handling for momentary controls (pads, bleep, voices, phrases). Pressing reacts on
// pointer-down for low latency; release fires on pointer-up. Enter works from the keyboard.
// Long-press on touch (and right-click everywhere) asks for the control's menu.
// State lives on the element, so it survives re-renders between down and up.

interface PressState {
  down: boolean;
  timer?: ReturnType<typeof setTimeout>;
}
const states = new WeakMap<Element, PressState>();
const LONG_PRESS_MS = 550;

export interface PressOptions {
  onDown?: () => void;
  onUp?: () => void;
  /** Right-click, or long-press on touch. */
  onMenu?: (el: HTMLElement) => void;
}

function stateOf(el: Element): PressState {
  let s = states.get(el);
  if (!s) states.set(el, (s = { down: false }));
  return s;
}

export function press({ onDown, onUp, onMenu }: PressOptions) {
  if (!onDown && !onUp && !onMenu) return {};
  const release = (el: HTMLElement) => {
    const s = stateOf(el);
    if (s.timer) clearTimeout(s.timer);
    s.timer = undefined;
    el.classList.remove('is-pressed');
    if (s.down) {
      s.down = false;
      onUp?.();
    }
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      const el = e.currentTarget as HTMLElement;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* not capturable */
      }
      const s = stateOf(el);
      if (s.down) return;
      s.down = true;
      onDown?.();
      if (onMenu && e.pointerType === 'touch') {
        s.timer = setTimeout(() => {
          s.timer = undefined;
          if (!s.down) return;
          release(el);
          onMenu(el);
        }, LONG_PRESS_MS);
      }
    },
    onPointerUp: (e: PointerEvent) => release(e.currentTarget as HTMLElement),
    onPointerCancel: (e: PointerEvent) => release(e.currentTarget as HTMLElement),
    onLostPointerCapture: (e: PointerEvent) => release(e.currentTarget as HTMLElement),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.currentTarget as HTMLElement;
      const s = stateOf(el);
      if (s.down) return;
      s.down = true;
      el.classList.add('is-pressed');
      onDown?.();
    },
    onKeyUp: (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      release(e.currentTarget as HTMLElement);
    },
    onContextMenu: (e: MouseEvent) => {
      if (!onMenu) return;
      e.preventDefault();
      onMenu(e.currentTarget as HTMLElement);
    },
  };
}
