// Deck: 372 wide. Sounds board (628 high) or Phrases board (780 high).
import { Key, LiveSwitch, Segmented, Wordmark } from '../ui/controls';
import { CategorySwitch, LanguageSwitch } from '../ui/phrases';
import { Bleep, MicRow, PadGrid, PhraseKeys } from './parts';
import { CONTEXTS, type ConsoleActions, type ConsoleData } from './types';

export function Deck({ d, a }: { d: ConsoleData; a?: ConsoleActions }) {
  return (
    <div class="console deck chassis" data-board={d.board}>
      <div class="deck__header">
        <Wordmark mode={d.wordmarkLive ? 'live' : 'off'} onClick={a?.openMenu} />
        <LiveSwitch live={d.live} onChange={a?.setLive} />
      </div>
      <Segmented fill label="Context" value={d.context} onChange={a?.setContext} options={CONTEXTS.map((c) => ({ value: c.id, label: c.label }))} />
      <MicRow d={d} a={a} />
      {d.board === 'sounds' ? (
        <>
          <PadGrid d={d} a={a} />
          <div class="deck__bottom">
            <Bleep d={d} a={a} height={88} />
            <div class="deck__side">
              <Key label="Duck music" on={d.duck} toggle wide onClick={a?.toggleDuck} />
              <Key
                label="Phrases"
                wide
                disabled={!d.phrasesAvailable}
                title={d.phrasesAvailable ? undefined : 'Phrases are on the way.'}
                onClick={a?.setBoard ? () => a.setBoard!('phrases') : undefined}
                keyshortcuts={d.phrasesAvailable ? 'B' : undefined}
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <LanguageSwitch value={d.lang} onChange={a?.setLang} />
          <CategorySwitch fill value={d.category} onChange={a?.setCategory} />
          <div class="deck__phrases">
            <PhraseKeys d={d} a={a} cols={2} rows={4} keyHeight={104} />
          </div>
          <div class="deck__keys3">
            <Key label="Sounds" fill onClick={a?.setBoard ? () => a.setBoard!('sounds') : undefined} keyshortcuts="B" />
            <Key label="Meanings" fill toggle on={d.meanings} onClick={a?.toggleMeanings} />
            <Key label="Say it" fill toggle on={d.sayIt} onClick={a?.toggleSayIt} />
          </div>
        </>
      )}
    </div>
  );
}
