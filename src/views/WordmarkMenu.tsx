// The wordmark menu (console.md: not designed; built like the pad editor, 300 wide).
import { brand } from '../brand';
import { Key, Segmented } from '../ui/controls';
import { Field, Sheet } from './Sheet';
import { FINISHES, type Finish, type Size } from './types';

export interface WordmarkMenuProps {
  size: Size;
  finish: Finish;
  deskAvailable: boolean;
  canInstall: boolean;
  installed: boolean;
  onDone: () => void;
  onSize: (s: Size) => void;
  onFinish: (f: Finish) => void;
  onFloat: () => void;
  onSettings: () => void;
  onInstall: () => void;
}

export function WordmarkMenu(p: WordmarkMenuProps) {
  return (
    <Sheet title={brand.name} onDone={p.onDone} width={300}>
      <Field label="Size">
        <Segmented<Size>
          fill
          label="Size"
          value={p.size}
          onChange={p.onSize}
          options={[
            { value: 'pill', label: 'Pill' },
            { value: 'deck', label: 'Deck' },
            { value: 'desk', label: 'Desk', disabled: !p.deskAvailable, title: p.deskAvailable ? undefined : 'The Desk is on the way.' },
          ]}
        />
      </Field>
      <Field label="Finish">
        <Segmented<Finish> fill label="Finish" value={p.finish} onChange={p.onFinish} options={FINISHES.map((f) => ({ value: f.id, label: f.label }))} />
      </Field>
      <div class="sheet__keys">
        <Key label="Float" wide onClick={p.onFloat} title="Keep the console on top of other windows" />
        <Key label="Settings" wide onClick={p.onSettings} />
        {p.installed ? null : (
          <Key label="Install app" wide onClick={p.onInstall} disabled={!p.canInstall} title={p.canInstall ? undefined : 'Use Install in your browser’s address bar or menu.'} />
        )}
      </div>
    </Sheet>
  );
}
