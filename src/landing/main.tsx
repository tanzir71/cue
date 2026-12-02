// Landing islands: mount the console exhibits into their placeholders. The page's text is static
// HTML; these are pictures made of the real components (display mode) until a milestone makes them live.
import { render, type ComponentChildren } from 'preact';
import { pack } from '../content/phrases';
import { BleepKey, Key, Knob, LiveSwitch, Meter, Pad } from '../ui/controls';
import { CategorySwitch, LanguageSwitch, PhraseGrid, PhrasePad } from '../ui/phrases';
import { Deck } from '../views/Deck';
import { Desk } from '../views/Desk';
import { Pill } from '../views/Pill';
import type { PhraseView } from '../views/types';
import preview from './assets/preview-blue.svg';
import { base, deckDisplay, deskDisplay, meetingPill, padBySlot, phraseViews, pillDisplay } from './display';
import { MeetingMock } from './MeetingMock';

/** The design width the CSS asks for at this viewport (it swaps to a smaller exhibit when text would get too small). */
const designWidth = (el: HTMLElement) => Number(getComputedStyle(el).getPropertyValue('--w')) || el.clientWidth;

/** Scale an exhibit's inner box to the placeholder's width; the placeholder keeps the aspect ratio. */
function mountScaled(el: HTMLElement, build: (w: number) => ComponentChildren) {
  let lastW = 0;
  const draw = () => {
    const w = designWidth(el);
    if (w !== lastW) {
      lastW = w;
      render(<div class="exhibit__inner">{build(w)}</div>, el);
    }
    el.style.setProperty('--scale', String(Math.min(1, el.clientWidth / w)));
  };
  draw();
  new ResizeObserver(draw).observe(el);
}

function mount(el: HTMLElement, node: ComponentChildren) {
  render(node, el);
}

const FIVE_WAYS: { id: string; lang: 'ar' | 'fr' | 'es' | 'zh' | 'ms'; shown: string }[] = [
  { id: 'ar-fil-mishmish', lang: 'ar', shown: 'In apricot season' },
  { id: 'fr-poules', lang: 'fr', shown: 'When hens have teeth' },
  { id: 'es-ranas', lang: 'es', shown: 'When frogs grow hair' },
  { id: 'zh-taiyang-xibian', lang: 'zh', shown: 'Sun rising in the west' },
  { id: 'ms-kucing-bertanduk', lang: 'ms', shown: 'Till cats grow horns' },
];

function fiveWays(): PhraseView[] {
  return FIVE_WAYS.map(({ id, lang, shown }) => {
    const p = pack(lang);
    const item = p.categories.flatMap((c) => c.items).find((i) => i.id === id)!;
    return { item, pack: p, hasAudio: true, meaningText: shown };
  });
}

const exhibits: Record<string, (el: HTMLElement) => void> = {
  'hero-pill': (el) => mountScaled(el, (w) => <Pill d={pillDisplay()} padsOnly={w < 596} />),
  deck: (el) => mountScaled(el, () => <Deck d={deckDisplay()} />),
  'demo-bleep': (el) => mount(el, <BleepKey held />),
  'demo-pads': (el) =>
    mount(
      el,
      <div class="demo__row">
        <Pad pad={padBySlot(5)} />
        <Pad pad={padBySlot(4, 'playing', 0.55)} />
        <Pad pad={padBySlot(12, 'looping')} />
      </div>,
    ),
  'demo-voices': (el) =>
    mount(
      el,
      <div class="demo__row">
        <Key label="Natural" on />
        <Key label="Robot" />
        <Key label="Radio" />
      </div>,
    ),
  'demo-knob': (el) =>
    mount(
      el,
      <div class="demo__knob">
        <Knob label="Clean-up" value={60} />
        <Meter level={0.55} width={140} label="Mic level" />
      </div>,
    ),
  desk: (el) =>
    mountScaled(el, (w) =>
      w >= 1200 ? <Desk d={deskDisplay()} preview={<img src={preview} alt="" width="340" height="192" />} /> : <Deck d={deckDisplay()} />,
    ),
  'phrase-board': (el) => {
    const views = phraseViews('ar', 'idioms', 0, 0.6);
    mount(
      el,
      <>
        <div class="board-panel__controls">
          <LanguageSwitch value="ar" />
          <CategorySwitch value="idioms" />
        </div>
        <PhraseGrid deps={['ar', 'idioms']}>
          {views.map((v, i) => (
            <PhrasePad key={v.item.id} view={{ ...v, shortcut: String(i + 1) }} />
          ))}
        </PhraseGrid>
      </>,
    );
  },
  'five-ways': (el) =>
    mount(
      el,
      <PhraseGrid deps={[]}>
        {fiveWays().map((v) => (
          <PhrasePad key={v.item.id} view={v} height={112} />
        ))}
      </PhraseGrid>,
    ),
  'switch-me': (el) => mount(el, <LiveSwitch live={false} />),
  'switch-live': (el) => mount(el, <LiveSwitch live />),
  meeting: (el) => mountScaled(el, (w) => (w >= 1200 ? <MeetingMock d={meetingPill()} /> : <MeetingMock d={meetingPill()} compact padsOnly={w < 596} />)),
  finish: (el) => mountScaled(el, (w) => <Pill d={base()} padsOnly={w < 596} />),
};

for (const el of document.querySelectorAll<HTMLElement>('[data-exhibit]')) {
  const name = el.dataset.exhibit ?? '';
  // Display mode: a picture made of real controls. Nothing in it is focusable or announced.
  el.inert = true;
  exhibits[name]?.(el);
}

