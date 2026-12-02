// Phrase key, phrase grid (with per-page native text sizing) and the language switch.
import type { ComponentChildren, CSSProperties } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CATEGORIES, htmlLang, phraseTooltip, scriptOf, type CategoryId, type LangCode } from '../content/phrases';
import type { PhraseView } from '../views/types';
import { Segmented, type SegOption } from './controls';
import { press } from './press';

/* ---------- Phrase key ---------- */

interface PhrasePadProps {
  view: PhraseView;
  onDown?: (id: string) => void;
  onMenu?: (id: string, el: HTMLElement) => void;
  onDragStart?: (id: string, e: DragEvent) => void;
  height?: number;
}

export function PhrasePad({ view, onDown, onMenu, onDragStart, height }: PhrasePadProps) {
  const { item, pack } = view;
  const script = scriptOf(pack.lang);
  const rtl = pack.dir === 'rtl';
  const title = view.hasAudio ? phraseTooltip(pack, item) : 'No recording yet';
  const meaning = view.meaningText ?? item.meaning;
  const style = {
    height: height ? `${height}px` : undefined,
    '--remaining': view.remaining !== undefined ? String(view.remaining) : undefined,
  } as CSSProperties;
  const handlers = view.hasAudio
    ? press({ onDown: onDown ? () => onDown(item.id) : undefined, onMenu: onMenu ? (el) => onMenu(item.id, el) : undefined })
    : {};
  return (
    <button
      type="button"
      class={`phrase${view.playing ? ' is-on' : ''}`}
      data-script={script}
      data-id={item.id}
      data-pad={item.id}
      style={style}
      title={title}
      aria-disabled={view.hasAudio ? undefined : true}
      aria-keyshortcuts={view.shortcut}
      aria-label={`${item.native}, ${item.say}: ${meaning}`}
      draggable={view.hasAudio && !!onDragStart}
      onDragStart={onDragStart ? (e) => onDragStart(item.id, e) : undefined}
      {...handlers}
    >
      <span class="phrase__head" aria-hidden="true">
        <span class="phrase__row">
          <span class="phrase__native" lang={htmlLang(pack, item)} dir={rtl ? 'rtl' : undefined}>
            {item.native}
          </span>
          {view.shortcut ? <span class="phrase__key">{view.shortcut}</span> : null}
        </span>
        <span class="phrase__say" dir="ltr">
          {item.say}
        </span>
      </span>
      <span class="phrase__meaning" aria-hidden="true">
        {meaning}
      </span>
      <span class="phrase__bar" aria-hidden="true" />
    </button>
  );
}

/* ---------- Per-page native sizing ---------- */

const SIZES: Record<string, { start: number; min: number }> = {
  arabic: { start: 22, min: 17 },
  latin: { start: 21, min: 16 },
  han: { start: 20, min: 16 },
};

/** All keys of one script on a page share one native size: the largest that fits every key on one line. */
export function fitPhrases(root: HTMLElement) {
  const keys = [...root.querySelectorAll<HTMLElement>('.phrase')];
  const groups = new Map<string, HTMLElement[]>();
  for (const k of keys) {
    const s = k.dataset.script ?? 'latin';
    groups.set(s, [...(groups.get(s) ?? []), k]);
  }
  for (const [script, group] of groups) {
    const { start, min } = SIZES[script] ?? SIZES.latin!;
    let chosen = min;
    let fits = false;
    for (const k of group) k.removeAttribute('data-wrap');
    for (let size = start; size >= min; size--) {
      for (const k of group) k.style.setProperty('--native-size', `${size}px`);
      const ok = group.every((k) => {
        const n = k.querySelector<HTMLElement>('.phrase__native');
        return !n || n.scrollWidth <= n.clientWidth + 0.5;
      });
      if (ok) {
        chosen = size;
        fits = true;
        break;
      }
    }
    for (const k of group) {
      k.style.setProperty('--native-size', `${chosen}px`);
      if (!fits) k.setAttribute('data-wrap', '');
    }
  }
}

export function PhraseGrid({ children, deps, class: extra, style }: { children: ComponentChildren; deps: unknown[]; class?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => fitPhrases(el));
    };
    fitPhrases(el);
    document.fonts?.ready.then(run);
    document.fonts?.addEventListener('loadingdone', run);
    const ro = new ResizeObserver(run);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      document.fonts?.removeEventListener('loadingdone', run);
      ro.disconnect();
    };
  }, deps);
  return (
    <div ref={ref} class={`phrase-grid${extra ? ` ${extra}` : ''}`} style={style}>
      {children}
    </div>
  );
}

/* ---------- Language switch ---------- */

const LANG_OPTIONS: SegOption<LangCode>[] = [
  { value: 'ar', label: <span class="lang-ar" lang="ar" dir="rtl">العربية</span>, title: 'Arabic' },
  { value: 'fr', label: <span lang="fr">Français</span>, title: 'French' },
  { value: 'es', label: <span lang="es">Español</span>, title: 'Spanish' },
  { value: 'zh', label: <span class="lang-han" lang="zh-Hans">中文</span>, title: 'Chinese' },
  { value: 'ms', label: 'Bahasa', title: 'Malay and Indonesian' },
];

export function LanguageSwitch({ value, onChange, width }: { value: LangCode; onChange?: (l: LangCode) => void; width?: number }) {
  return (
    <div class="lang-switch" style={width ? { width: `${width}px` } : undefined}>
      <Segmented<LangCode> class="seg--lang" fill label="Language" value={value} onChange={onChange} options={LANG_OPTIONS} />
    </div>
  );
}

export function CategorySwitch({ value, onChange, fill }: { value: CategoryId; onChange?: (c: CategoryId) => void; fill?: boolean }) {
  return <Segmented<CategoryId> fill={fill} label="Category" value={value} onChange={onChange} options={CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />;
}
