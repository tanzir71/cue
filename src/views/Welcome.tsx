// The desktop app's first-run sheet (not designed; built from the Settings parts): how Slack, Zoom
// and Teams hear Cue. Shown once, the first time Cue for Windows opens.
import { brand } from '../brand';
import { Key } from '../ui/controls';
import { Field, Sheet } from './Sheet';

export interface WelcomeProps {
  /** VB-CABLE is installed. */
  cable: boolean;
  onGetCable: () => void;
  onDone: () => void;
}

export function Welcome({ cable, onGetCable, onDone }: WelcomeProps) {
  return (
    <Sheet title={`${brand.name} for Windows`} onDone={onDone} width={340}>
      <Field label="Calls">
        {cable ? (
          <p class="about">Slack, Zoom and Teams hear {brand.name} through VB-CABLE. In your call app, choose CABLE Output as the microphone.</p>
        ) : (
          <>
            <p class="about">
              Slack, Zoom and Teams hear {brand.name} through VB-CABLE, a free virtual cable from VB-Audio. Install it and restart your computer, then choose CABLE Output as the microphone in your call
              app.
            </p>
            <Key label="Get VB-CABLE" wide onClick={onGetCable} />
          </>
        )}
        <p class="field__hint">The call hears your voice in Me only. Pads, phrases and the bleep join it in Live.</p>
      </Field>
      <Field label="Shortcuts">
        <p class="about">Ctrl+Shift+1 to 9 work while your call app is in front. Ctrl+Shift+0 keeps the Pill on top. Settings lists them all.</p>
      </Field>
    </Sheet>
  );
}
