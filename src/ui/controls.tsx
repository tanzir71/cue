// Shared console controls (docs/design/system.md). Every state the design has; no extra decoration.
import type { ComponentChildren, CSSProperties } from 'preact';
import { useRef } from 'preact/hooks';
import { brand } from '../brand';
import type { PadMode } from '../content/factory';
import type { PadView } from '../views/types';
import { press, type PressOptions } from './press';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------- Wordmark ---------- */

export function Wordmark({ mode, onClick, label }: { mode: 'off' | 'live' | 'paper'; onClick?: (el: HTMLElement) => void; label?: string }) {
  const cls = cx('wordmark', mode === 'live' && 'wordmark--live', mode === 'paper' && 'wordmark--paper');
  const inner = (
    <>
      <span class="wordmark__text">{brand.name}</span>
      <span class="wordmark__lamp" aria-hidden="true" />
    </>
  );
  if (!onClick) return <span class={cls}>{inner}</span>;
  return (
    <button type="button" class={cls} aria-label={label ?? `${brand.name} menu`} aria-haspopup="dialog" onClick={(e) => onClick(e.currentTarget as HTMLElement)}>
      {inner}
    </button>
  );
}

/* ---------- Key ---------- */

interface KeyProps extends PressOptions {
  label: ComponentChildren;
  on?: boolean;
  /** A toggle key reports aria-pressed. */
  toggle?: boolean;
  disabled?: boolean;
  fill?: boolean;
  wide?: boolean;
  class?: string;
  title?: string;
  onClick?: (el: HTMLElement) => void;
  ariaLabel?: string;
  keyshortcuts?: string;
}

export function Key(p: KeyProps) {
  const pressing = p.onDown || p.onUp || p.onMenu ? press(p) : {};
  return (
    <button
      type="button"
      class={cx('key', p.on && 'is-on', p.fill && 'key--fill', p.wide && 'key--wide', p.class)}
      aria-pressed={p.toggle ? !!p.on : undefined}
      aria-label={p.ariaLabel}
      aria-keyshortcuts={p.keyshortcuts}
      disabled={p.disabled}
      title={p.title}
      onClick={p.onClick ? (e) => p.onClick!(e.currentTarget as HTMLElement) : undefined}
      {...pressing}
    >
      {p.label}
    </button>
  );
}

/* ---------- Segmented control ---------- */

export interface SegOption<T extends string | number> {
  value: T;
  label: ComponentChildren;
  title?: string;
  disabled?: boolean;
  lang?: string;
}

interface SegProps<T extends string | number> {
  options: SegOption<T>[];
  value: T;
  onChange?: (v: T) => void;
  label: string;
  fill?: boolean;
  class?: string;
  /** Items get this class (the live switch uses it). */
  renderItem?: (o: SegOption<T>, selected: boolean) => ComponentChildren;
}

export function Segmented<T extends string | number>({ options, value, onChange, label, fill, class: extra, renderItem }: SegProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = options.filter((o) => !o.disabled);
  const move = (dir: 1 | -1) => {
    const i = enabled.findIndex((o) => o.value === value);
    const next = enabled[(i + dir + enabled.length) % enabled.length];
    if (!next) return;
    onChange?.(next.value);
    requestAnimationFrame(() => {
      const idx = options.indexOf(next);
      (ref.current?.children[idx] as HTMLElement | undefined)?.focus();
    });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      move(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      move(-1);
    }
  };
  return (
    <div ref={ref} class={cx('seg', fill && 'seg--fill', extra)} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            type="button"
            role="radio"
            class="seg__item"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            title={o.title}
            disabled={o.disabled}
            lang={o.lang}
            onClick={() => !selected && onChange?.(o.value)}
          >
            {renderItem ? renderItem(o, selected) : o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Live switch ---------- */

export function LiveSwitch({ live, onChange }: { live: boolean; onChange?: (live: boolean) => void }) {
  return (
    <Segmented<'me' | 'live'>
      class={cx('live-switch', live && 'is-live')}
      label="Who hears pads and voice effects"
      value={live ? 'live' : 'me'}
      onChange={onChange ? (v) => onChange(v === 'live') : undefined}
      options={[
        { value: 'me', label: 'Me only' },
        {
          value: 'live',
          label: (
            <>
              <span class="seg__lamp" aria-hidden="true" />
              Live to call
            </>
          ),
        },
      ]}
    />
  );
}

/* ---------- Meter ---------- */

export function Meter({ level, fill, width, label = 'Level', class: extra }: { level: number; fill?: boolean; width?: number; label?: string; class?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, level)) * 100);
  return (
    <div
      class={cx('meter', fill && 'meter--fill', extra)}
      style={{ width: width ? `${width}px` : undefined, '--level': String(level) } as CSSProperties}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <span class="meter__level" />
    </div>
  );
}

/* ---------- Mode glyph ---------- */

export function Glyph({ mode }: { mode: PadMode }) {
  return <span class={`glyph glyph--${mode}`} aria-hidden="true" />;
}

const MODE_WORDS: Record<PadMode, string> = { oneshot: 'one-shot', loop: 'loop', hold: 'hold', toggle: 'toggle' };

/* ---------- Pad ---------- */

interface PadProps extends PressOptions {
  pad: PadView;
  onDrop?: (file: File) => void;
}

export function Pad({ pad, onDown, onUp, onMenu, onDrop }: PadProps) {
  const empty = pad.state === 'empty';
  const face = (
    <span class="pad__face">
      <span class="pad__top">
        {empty ? null : <Glyph mode={pad.mode} />}
        <span>{pad.shortcut}</span>
      </span>
      <span class="pad__label">{pad.blank ? '' : empty ? 'Add sound' : pad.label}</span>
    </span>
  );
  const style = pad.remaining !== undefined ? ({ '--remaining': String(pad.remaining) } as CSSProperties) : undefined;
  const handlers = empty ? { onClick: (e: MouseEvent) => onMenu?.(e.currentTarget as HTMLElement), onContextMenu: (e: MouseEvent) => { e.preventDefault(); onMenu?.(e.currentTarget as HTMLElement); } } : press({ onDown, onUp, onMenu });
  const dropHandlers = onDrop
    ? {
        onDragOver: (e: DragEvent) => {
          if (e.dataTransfer?.types.includes('Files')) {
            e.preventDefault();
            (e.currentTarget as HTMLElement).classList.add('is-drop');
          }
        },
        onDragLeave: (e: DragEvent) => (e.currentTarget as HTMLElement).classList.remove('is-drop'),
        onDrop: (e: DragEvent) => {
          (e.currentTarget as HTMLElement).classList.remove('is-drop');
          const file = e.dataTransfer?.files[0];
          if (file) {
            e.preventDefault();
            onDrop(file);
          }
        },
      }
    : {};
  return (
    <button
      type="button"
      class="pad"
      data-state={pad.state}
      data-slot={pad.slot}
      data-pad={pad.id}
      style={style}
      disabled={pad.disabled}
      aria-label={pad.ariaLabel ?? (pad.blank ? `Empty, pad ${pad.shortcut}` : empty ? `Add sound, pad ${pad.shortcut}` : `${pad.label}, ${MODE_WORDS[pad.mode]}`)}
      aria-pressed={pad.mode === 'loop' || pad.mode === 'toggle' ? pad.state === 'looping' || pad.state === 'playing' : undefined}
      aria-keyshortcuts={pad.shortcut}
      {...handlers}
      {...dropHandlers}
    >
      {face}
      {empty ? null : (
        <span class="pad__fill" aria-hidden="true">
          {face}
        </span>
      )}
    </button>
  );
}

/* ---------- Mini pad ---------- */

interface MiniPadProps extends PressOptions {
  label: string;
  on?: boolean;
  big?: boolean;
  empty?: boolean;
  ariaLabel?: string;
  toggle?: boolean;
  onClick?: () => void;
}

export function MiniPad(p: MiniPadProps) {
  const handlers = p.onClick ? { onClick: p.onClick } : press(p);
  return (
    <button
      type="button"
      class={cx('minipad', p.on && 'is-on', p.big && 'minipad--big')}
      data-state={p.empty ? 'empty' : undefined}
      aria-label={p.ariaLabel}
      aria-pressed={p.toggle ? !!p.on : undefined}
      {...handlers}
    >
      {p.label}
    </button>
  );
}

/* ---------- Bleep key ---------- */

export function BleepKey({ held, onDown, onUp, height, fill }: { held: boolean; height?: number; fill?: boolean } & PressOptions) {
  return (
    <button
      type="button"
      class={cx('bleep', held && 'is-on')}
      style={{ height: height ? `${height}px` : undefined, flex: fill ? '1 1 0' : undefined, width: fill ? 'auto' : undefined, minWidth: fill ? 0 : undefined } as CSSProperties}
      aria-label="Bleep"
      aria-pressed={held}
      aria-keyshortcuts="Space"
      {...press({ onDown, onUp })}
    >
      <span class="bleep__top">
        <span>{held ? 'Bleeping' : 'Hold to bleep'}</span>
        <span>Space</span>
      </span>
      <span class="bleep__glyph" aria-hidden="true">
        #@!
      </span>
    </button>
  );
}

/* ---------- Knob ---------- */

const R_TRACK = 33.5;
const START = -135;
const SWEEP = 270;

function polar(angle: number, r: number) {
  const a = (angle * Math.PI) / 180;
  return { x: 36 + r * Math.sin(a), y: 36 - r * Math.cos(a) };
}

function arc(from: number, to: number) {
  const a = polar(from, R_TRACK);
  const b = polar(to, R_TRACK);
  const large = to - from > 180 ? 1 : 0;
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${R_TRACK} ${R_TRACK} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

export const clamp100 = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

export function Knob({ value, label, onChange, defaultValue = 50 }: { value: number; label: string; onChange?: (v: number) => void; defaultValue?: number }) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  const angle = START + (SWEEP * value) / 100;
  const pointer = polar(angle, 19);
  const set = (v: number) => onChange?.(clamp100(v));
  const interactive = !!onChange;
  return (
    <div class="knob">
      <div
        class="knob__dial"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-readonly={interactive ? undefined : true}
        onPointerDown={
          interactive
            ? (e) => {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                drag.current = { y: e.clientY, v: value };
              }
            : undefined
        }
        onPointerMove={interactive ? (e) => drag.current && set(drag.current.v + (drag.current.y - e.clientY) * 0.5) : undefined}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={
          interactive
            ? (e) => {
                e.preventDefault();
                set(value + (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 10 : 1));
              }
            : undefined
        }
        onDblClick={interactive ? () => set(defaultValue) : undefined}
        onKeyDown={
          interactive
            ? (e) => {
                const step = e.shiftKey ? 10 : 1;
                const map: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: 10, PageDown: -10 };
                if (e.key in map) set(value + map[e.key]!);
                else if (e.key === 'Home') set(0);
                else if (e.key === 'End') set(100);
                else return;
                e.preventDefault();
                e.stopPropagation();
              }
            : undefined
        }
      >
        <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
          <path class="knob__track" d={arc(START, START + SWEEP)} fill="none" stroke-width="5" />
          {value > 0 ? <path class="knob__value" d={arc(START, angle)} fill="none" stroke-width="5" /> : null}
          <circle class="knob__cap" cx="36" cy="36" r="26" />
          <circle class="knob__pointer" cx={pointer.x} cy={pointer.y} r="3" />
        </svg>
        <span class="knob__readout" aria-hidden="true">
          {value}
        </span>
      </div>
      <span class="knob__label">{label}</span>
    </div>
  );
}

/* ---------- Name tag ---------- */

export function NameTag({ name, role, class: extra }: { name: string; role?: string; class?: string }) {
  return (
    <span class={cx('name-tag', extra)}>
      <span class="name-tag__name">{name}</span>
      {role ? <span class="name-tag__role">{role}</span> : null}
    </span>
  );
}

/* ---------- Title row (Desk) ---------- */

export function TitleRow({ title, detail, children }: { title: ComponentChildren; detail?: ComponentChildren; children?: ComponentChildren }) {
  return (
    <div class="title-row ui-label">
      <span class="soft">{title}</span>
      {detail !== undefined ? <span class="title-row__detail">{detail}</span> : null}
      {children}
    </div>
  );
}
