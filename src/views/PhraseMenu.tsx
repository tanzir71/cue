// The phrase menu (console.md: not designed; built like the wordmark menu). Right-click a phrase key,
// long-press it on touch, or press the menu key while it has focus.
import { htmlLang, phraseTooltip, scriptOf, type PhraseItem, type PhrasePack } from '../content/phrases';
import { Key } from '../ui/controls';
import { Sheet } from './Sheet';

export interface PhraseMenuProps {
  pack: PhrasePack;
  item: PhraseItem;
  hasAudio: boolean;
  note?: string;
  onDone: () => void;
  onCopyChat: (el: HTMLElement) => void;
  onSaveClip: (el: HTMLElement) => void;
  onCopyText: (el: HTMLElement) => void;
}

export function PhraseMenu(p: PhraseMenuProps) {
  const { pack, item } = p;
  const rtl = pack.dir === 'rtl';
  // The tooltip's lines, so touch screens can read them too. The first line is the heading and the romanisation.
  const [, ...rest] = phraseTooltip(pack, item).split('\n');
  return (
    <Sheet
      title={item.native}
      heading={
        <span class="sheet__phrase" data-script={scriptOf(pack.lang)} lang={htmlLang(pack, item)} dir={rtl ? 'rtl' : undefined}>
          {item.native}
        </span>
      }
      onDone={p.onDone}
      width={300}
    >
      <div class="sheet__about-phrase">
        <p class="sheet__say" dir="ltr">
          {item.say}
        </p>
        {rest.map((line) => (
          <p class="field__hint" key={line}>
            {line}
          </p>
        ))}
      </div>
      <div class="sheet__keys">
        <Key label="Copy for chat" wide onClick={p.onCopyChat} />
        <Key label="Save clip" wide onClick={p.onSaveClip} disabled={!p.hasAudio} title={p.hasAudio ? undefined : 'No recording yet'} />
        <Key label="Copy text" wide onClick={p.onCopyText} />
      </div>
      {p.note ? (
        <p class="field__hint" role="status">
          {p.note}
        </p>
      ) : null}
    </Sheet>
  );
}
