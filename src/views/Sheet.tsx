// The sheet frame shared by the pad editor, the wordmark menu and settings (system.md, "Sheet").
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Key } from '../ui/controls';

interface SheetProps {
  title: string;
  /** Shown in place of the title text (for a phrase in its own script). */
  heading?: ComponentChildren;
  onDone?: () => void;
  width?: number;
  class?: string;
  children: ComponentChildren;
  onDropFile?: (file: File) => void;
}

export function Sheet({ title, heading, onDone, width, class: extra, children, onDropFile }: SheetProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // Move focus into the sheet when it opens, so the keyboard follows.
    const root = ref.current;
    const first =
      root?.querySelector<HTMLElement>('input:not([type="file"]), select') ??
      root?.querySelector<HTMLElement>('.sheet__head ~ * button:not([disabled]), .sheet__head ~ * [tabindex="0"]') ??
      root?.querySelector<HTMLElement>('button:not([disabled])');
    first?.focus({ preventScroll: true });
  }, [title]);
  const drop = onDropFile
    ? {
        onDragOver: (e: DragEvent) => {
          if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
        },
        onDrop: (e: DragEvent) => {
          const f = e.dataTransfer?.files[0];
          if (f) {
            e.preventDefault();
            onDropFile(f);
          }
        },
      }
    : {};
  return (
    <section ref={ref} class={`sheet chassis${extra ? ` ${extra}` : ''}`} style={width ? { width: `${width}px` } : undefined} aria-label={title} {...drop}>
      <div class="sheet__head">
        <h2 class="sheet__title">{heading ?? title}</h2>
        {onDone ? <Key label="Done" onClick={onDone} /> : null}
      </div>
      {children}
    </section>
  );
}

export function Field({ label, id, children, hint }: { label: string; id?: string; children: ComponentChildren; hint?: ComponentChildren }) {
  return (
    <div class="field">
      {id ? (
        <label class="field__label" for={id}>
          {label}
        </label>
      ) : (
        <span class="field__label">{label}</span>
      )}
      {children}
      {hint ? <p class="field__hint">{hint}</p> : null}
    </div>
  );
}
