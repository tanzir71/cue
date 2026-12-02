// Landing islands: mount the console exhibits into their placeholders. The page's text is static
// HTML; these are pictures made of the real components (display mode) until a milestone makes them live.
import { signal } from '@preact/signals';
import { render, type ComponentChildren } from 'preact';
import { FACTORY_PADS, PAD_KEYS } from '../content/factory';
import { items, pack, type CategoryId, type LangCode } from '../content/phrases';
import * as engine from '../engine/audio/engine';
import { prerender } from '../engine/audio/factory';
import { loadIndex, phraseBuffer, recorded, sayPhrase } from '../engine/audio/phrases';
import { site } from '../site.config';
import { load, saveFinish } from '../state/persist';
import { BleepKey, Key, Knob, LiveSwitch, Meter, Pad } from '../ui/controls';
import { CategorySwitch, LanguageSwitch, PhraseGrid, PhrasePad } from '../ui/phrases';
import { Deck } from '../views/Deck';
import { Desk } from '../views/Desk';
import { Pill } from '../views/Pill';
import { FINISHES, type Finish, type PadView, type PhraseView } from '../views/types';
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
  const sounding = engine.playing.value;
  const rec = recorded.value;
  return FIVE_WAYS.map(({ id, lang, shown }) => {
    const p = pack(lang);
    const item = p.categories.flatMap((c) => c.items).find((i) => i.id === id)!;
    return { item, pack: p, hasAudio: !site.phrasesReady || !rec || rec.has(id), meaningText: shown, playing: !!sounding[id] };
  });
}

/* ---------- The live phrase board (from M3) ---------- */

const boardLang = signal<LangCode>('ar');
const boardCategory = signal<CategoryId>('idioms');
const PHRASE_DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];

/** Fetches the clips on show, so the first press plays at once. */
function warm(ids: string[]) {
  loadIndex().then(
    ({ ids: has }) => ids.filter((id) => has.has(id)).forEach((id) => void phraseBuffer(id).catch(() => undefined)),
    () => undefined,
  );
}
const shownIds = () => items(boardLang.value, boardCategory.value).map((i) => i.id);

function LivePhraseBoard() {
  const lang = boardLang.value;
  const category = boardCategory.value;
  const sounding = engine.playing.value;
  const rec = recorded.value;
  const p = pack(lang);
  const list = items(lang, category);
  return (
    <div
      class="board-panel__live"
      onKeyDown={(e) => {
        // Keys 1 to 8 play the board while it has focus, as in the console.
        const i = PHRASE_DIGITS.indexOf(e.code);
        const item = list[i];
        if (!item || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (!rec || rec.has(item.id)) void sayPhrase(item.id);
      }}
    >
      <div class="board-panel__controls">
        <LanguageSwitch
          value={lang}
          onChange={(l) => {
            boardLang.value = l;
            warm(shownIds());
          }}
        />
        <CategorySwitch
          value={category}
          onChange={(c) => {
            boardCategory.value = c;
            warm(shownIds());
          }}
        />
      </div>
      <PhraseGrid deps={[lang, category]}>
        {list.map((item, i) => (
          <PhrasePad
            key={item.id}
            view={{ item, pack: p, shortcut: String(i + 1), playing: !!sounding[item.id], hasAudio: !rec || rec.has(item.id) }}
            onDown={(id) => void sayPhrase(id)}
          />
        ))}
      </PhraseGrid>
    </div>
  );
}

function FiveWays() {
  return (
    <PhraseGrid deps={[]}>
      {fiveWays().map((v) => (
        <PhrasePad key={v.item.id} view={v} height={112} onDown={site.phrasesReady ? (id) => void sayPhrase(id) : undefined} />
      ))}
    </PhraseGrid>
  );
}

/* ---------- The playable hero Pill (from M2) ---------- */

// The Pill as designed: Applause, Rimshot, Ta-da, Crickets.
const HERO_SLOTS = [4, 5, 8, 7];
const heroPads = HERO_SLOTS.map((slot) => FACTORY_PADS.find((p) => p.slot === slot)!);
const heroPlay = (i: number): engine.PadPlay => {
  const f = heroPads[i]!;
  return { id: `hero-${f.slot}`, source: `factory:${f.sound}`, mode: f.mode, volume: 85, allowInCalls: true };
};
const heroMuted = signal(false);
const heroBleep = signal(false);

function HeroPill({ padsOnly }: { padsOnly: boolean }) {
  const sounding = engine.playing.value;
  const pillPads: PadView[] = heroPads.map((f) => ({ id: `hero-${f.slot}`, slot: f.slot, label: f.name, shortcut: PAD_KEYS[f.slot] ?? '', mode: f.mode, state: sounding[`hero-${f.slot}`] ?? 'idle' }));
  const d = { ...pillDisplay(), mic: 'off' as const, level: engine.level.value, muted: heroMuted.value, bleeping: heroBleep.value, pillPads };
  return (
    <Pill
      d={d}
      padsOnly={padsOnly}
      a={{
        pillPadDown: (i) => void engine.padDown(heroPlay(i)),
        pillPadUp: (i) => engine.padUp(heroPlay(i)),
        toggleMute: () => (heroMuted.value = !heroMuted.value),
        bleepDown: () => {
          heroBleep.value = true;
          engine.bleep(true);
        },
        bleepUp: () => {
          heroBleep.value = false;
          engine.bleep(false);
        },
        openDeck: () => location.assign('app/'),
      }}
    />
  );
}

/* ---------- Finish rows save the app's default (from M2) ---------- */

function pickableFinishes() {
  const current = load().finish;
  const buttons: HTMLButtonElement[] = [];
  for (const row of document.querySelectorAll<HTMLElement>('[data-finish-row]')) {
    const f = row.dataset.finishRow as Finish;
    const label = FINISHES.find((x) => x.id === f)?.label ?? f;
    const old = row.querySelector('.finish__name');
    if (!old) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = old.className;
    b.textContent = label;
    b.title = `Use ${label} in the console`;
    b.setAttribute('aria-pressed', String(f === current));
    old.replaceWith(b);
    buttons.push(b);
    row.classList.add('is-pickable');
    row.addEventListener('click', () => {
      saveFinish(f);
      for (const x of buttons) x.setAttribute('aria-pressed', String(x === b));
    });
  }
}

const exhibits: Record<string, (el: HTMLElement) => void> = {
  'hero-pill': (el) =>
    site.consoleReady
      ? mountScaled(el, (w) => <HeroPill padsOnly={w < 596} />)
      : mountScaled(el, (w) => <Pill d={pillDisplay()} padsOnly={w < 596} />),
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
    if (site.phrasesReady) return mount(el, <LivePhraseBoard />);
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
  'five-ways': (el) => mount(el, <FiveWays />),
  'switch-me': (el) => mount(el, <LiveSwitch live={false} />),
  'switch-live': (el) => mount(el, <LiveSwitch live />),
  meeting: (el) => mountScaled(el, (w) => (w >= 1200 ? <MeetingMock d={meetingPill()} /> : <MeetingMock d={meetingPill()} compact padsOnly={w < 596} />)),
  finish: (el) => mountScaled(el, (w) => <Pill d={base()} padsOnly={w < 596} />),
};

for (const el of document.querySelectorAll<HTMLElement>('[data-exhibit]')) {
  const name = el.dataset.exhibit ?? '';
  // Display mode: a picture made of real controls. Nothing in it is focusable or announced.
  // The hero Pill plays once the console is live, and the phrase board and the five keys once phrases are.
  const live = (name === 'hero-pill' && site.consoleReady) || ((name === 'phrase-board' || name === 'five-ways') && site.phrasesReady);
  el.inert = !live;
  exhibits[name]?.(el);
}

if (site.consoleReady) {
  pickableFinishes();
  prerender(heroPads.map((p) => p.sound));
}

// Fetch the phrase clips on show once the Phrases section comes near.
const phrasesSection = document.getElementById('phrases');
if (site.phrasesReady && phrasesSection && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      warm([...shownIds(), ...FIVE_WAYS.map((f) => f.id)]);
    },
    { rootMargin: '600px 0px' },
  );
  io.observe(phrasesSection);
}

