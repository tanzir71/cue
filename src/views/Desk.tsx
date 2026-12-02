// Desk: 1200 x 760. Voice column, board column (sounds or phrases), camera column, footer.
import type { ComponentChildren } from 'preact';
import { Key, Knob, LiveSwitch, Meter, NameTag, Segmented, TitleRow, Wordmark } from '../ui/controls';
import { CategorySwitch, LanguageSwitch } from '../ui/phrases';
import { Bleep, PadGrid, PhraseKeys } from './parts';
import { CONTEXTS, LOOKS, MOMENTS, OUTPUTS, VOICES, type Board, type ConsoleActions, type ConsoleData, type Size } from './types';

export function Desk({ d, a, preview }: { d: ConsoleData; a?: ConsoleActions; preview?: ComponentChildren }) {
  const sizes: { value: Size; label: string; disabled?: boolean }[] = [
    { value: 'pill', label: 'Pill' },
    { value: 'deck', label: 'Deck' },
    { value: 'desk', label: 'Desk', disabled: !d.deskAvailable },
  ];
  return (
    <div class="console desk chassis" data-board={d.board}>
      <div class="desk__rail">
        <div class="desk__rail-left">
          <Wordmark mode={d.wordmarkLive ? 'live' : 'off'} onClick={a?.openMenu} />
          <Segmented label="Context" value={d.context} onChange={a?.setContext} options={CONTEXTS.map((c) => ({ value: c.id, label: c.label }))} />
        </div>
        <div class="desk__rail-right">
          <Segmented label="Size" value={d.size} onChange={a?.setSize} options={sizes} />
          <LiveSwitch live={d.live} onChange={a?.setLive} />
        </div>
      </div>

      <div class="desk__body">
        <div class="desk__voice">
          <section class="desk__group" aria-label="Microphone">
            <TitleRow title="Microphone" detail={d.tooLoud ? 'Too loud' : d.micDevice} />
            {d.mic === 'on' ? (
              <Meter level={d.level} label="Mic level" />
            ) : d.mic === 'denied' ? (
              <div class="desk__mic-note">
                <p class="ui-label">Mic blocked. Allow it in the address bar, then try again.</p>
                <Key label="Try again" onClick={a?.micOn} />
              </div>
            ) : d.mic === 'none' ? (
              <p class="ui-label">No microphone found. Plug one in and try again.</p>
            ) : (
              <Key label="Turn on mic" wide onClick={a?.micOn} disabled={!a?.micOn} />
            )}
            <div class="desk__knobs">
              <Knob label="Clean-up" value={d.knobs.cleanup} onChange={a?.setKnob ? (v) => a.setKnob!('cleanup', v) : undefined} defaultValue={60} />
              <Knob label="Gain" value={d.knobs.gain} onChange={a?.setKnob ? (v) => a.setKnob!('gain', v) : undefined} defaultValue={33} />
              <Knob label="Monitor" value={d.knobs.monitor} onChange={a?.setKnob ? (v) => a.setKnob!('monitor', v) : undefined} defaultValue={0} />
            </div>
            {d.monitorHint ? <p class="ui-label soft">Monitor sends your voice to your headphones. Use headphones to avoid echo.</p> : null}
            <div class="desk__row">
              <Key label="Mute" fill toggle on={d.muted} onClick={a?.toggleMute} keyshortcuts="M" />
              <Key label="Duck music" fill toggle on={d.duck} onClick={a?.toggleDuck} />
            </div>
          </section>
          <section class="desk__group" aria-label="Voice">
            <p class="ui-label soft">Voice</p>
            <div class="desk__keys2" role="group" aria-label="Voices">
              {VOICES.map((v, i) => (
                <Key
                  key={v.id}
                  label={v.label}
                  fill
                  on={d.voice === v.id}
                  keyshortcuts={`Alt+${i + 1}`}
                  onDown={a?.voiceDown ? () => a.voiceDown!(v.id) : undefined}
                  onUp={a?.voiceUp ? () => a.voiceUp!(v.id) : undefined}
                />
              ))}
            </div>
            <p class="ui-label soft">Tap to keep a voice. Hold to borrow it for one sentence.</p>
          </section>
          <section class="desk__group" aria-label="Music bed">
            <TitleRow title="Music bed" detail={d.musicBed.name ? `${d.musicBed.name}, looping` : ''} />
            <Meter level={d.musicBed.level} label="Music bed level" />
            <p class="ui-label soft">Drops under your voice and comes back when you stop.</p>
          </section>
        </div>

        <div class="desk__board">
          <div class="desk__board-title">
            <Segmented<Board>
              label="Board"
              value={d.board}
              onChange={a?.setBoard}
              options={[
                { value: 'sounds', label: 'Sounds' },
                { value: 'phrases', label: 'Phrases' },
              ]}
            />
            {d.board === 'sounds' ? (
              <Segmented label="Bank" value={d.bank} onChange={a?.setBank} options={d.bankLabels.map((l, i) => ({ value: i, label: l }))} />
            ) : (
              <LanguageSwitch value={d.lang} onChange={a?.setLang} width={300} />
            )}
          </div>
          {d.board === 'sounds' ? (
            <>
              <div class="desk__pads">
                <PadGrid d={d} a={a} />
              </div>
              <div class="desk__bottom">
                <Bleep d={d} a={a} height={88} fill />
                <div class="desk__side">
                  <Key label="Stop all sounds" wide onClick={a?.stopAll} keyshortcuts="Escape" />
                  <Key label="Edit pads" wide toggle on={!!d.editing} onClick={a?.editPads} disabled={d.bank > 2} />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <CategorySwitch value={d.category} onChange={a?.setCategory} />
              </div>
              <div class="desk__phrases">
                <PhraseKeys d={d} a={a} cols={2} rows={4} />
              </div>
              <div class="desk__bottom">
                <Bleep d={d} a={a} height={88} fill />
                <div class="desk__side">
                  <Key label="Meanings" wide toggle on={d.meanings} onClick={a?.toggleMeanings} />
                  <Key label="Say it" wide toggle on={d.sayIt} onClick={a?.toggleSayIt} />
                </div>
              </div>
            </>
          )}
        </div>

        <div class="desk__camera">
          <section class="desk__group" aria-label="Camera">
            <TitleRow title="Camera" detail={d.camera.device} />
            <div class="desk__preview">
              {preview}
              {(d.previewTag ?? d.moments.nametag) && d.camera.on ? <NameTag class="desk__nametag" name={d.nameTag.name} role={d.nameTag.role} /> : null}
            </div>
          </section>
          <section class="desk__group" aria-label="Looks">
            <p class="ui-label soft">Looks</p>
            <div class="desk__keys2" role="radiogroup" aria-label="Looks">
              {LOOKS.map((l) => (
                <Key key={l.id} label={l.label} fill on={d.look === l.id} toggle onClick={a?.setLook ? () => a.setLook!(l.id) : undefined} />
              ))}
            </div>
          </section>
          <section class="desk__group" aria-label="Moments">
            <p class="ui-label soft">Moments</p>
            <div class="desk__keys2">
              {MOMENTS.map((m) => (
                <Key
                  key={m.id}
                  label={m.id === 'timer' && d.moments.timer ? d.timerText : m.label}
                  fill
                  toggle={m.id !== 'confetti'}
                  on={d.moments[m.id]}
                  onClick={a?.toggleMoment ? () => a.toggleMoment!(m.id) : undefined}
                />
              ))}
            </div>
          </section>
        </div>
      </div>

      <div class="desk__footer">
        <div class="desk__footer-left">
          <Key label="Record" toggle on={d.recording.on} onClick={a?.toggleRecord} />
          <span class="ui-readout" role="timer" aria-label="Recording time">
            {d.recording.time}
          </span>
          {d.recording.on || d.recording.saved ? <span class="ui-label soft">Saved on this computer</span> : null}
        </div>
        <div class="desk__footer-right" role="group" aria-label="Pads and voice go to">
          <span class="ui-label soft desk__outputs-label">Pads and voice go to</span>
          {OUTPUTS.map((o) => (
            <Key key={o.id} label={o.label} toggle on={d.outputs[o.id]} onClick={a?.toggleOutput ? () => a.toggleOutput!(o.id) : undefined} />
          ))}
        </div>
      </div>
    </div>
  );
}
