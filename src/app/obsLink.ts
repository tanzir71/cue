// The console's side of the OBS link: the OBS bank, and triggers forwarded to the overlay while
// the OBS output toggle is on (camera-and-obs.md, "OBS").
import { computed } from '@preact/signals';
import { PAD_KEYS } from '../content/factory';
import * as engine from '../engine/audio/engine';
import { MAX_SCENES, connectObs, obsProgram, obsRecording, obsReplay, obsScenes, obsState, saveReplay, sendTrigger, setScene, toggleObsRecord, type Trigger } from '../engine/obs/obs';
import { OBS_BANK } from '../state/persist';
import { prefs, saved } from '../state/store';
import type { PadView } from '../views/types';

export const obsConnected = computed(() => obsState.value === 'connected');

/** The bank on screen: the OBS bank falls back to Bank A while OBS isn't connected. */
export const activeBank = computed(() => (prefs.value.bank === OBS_BANK && !obsConnected.value ? 0 : prefs.value.bank));

/** Banks the Banks control offers: A to C, plus OBS while connected. */
export const bankCount = computed(() => (obsConnected.value ? OBS_BANK + 1 : OBS_BANK));

/** Triggers go to the overlay while OBS is connected and the context's OBS output is on. */
export const forwarding = computed(() => obsConnected.value && prefs.value.outputs.obs);

type Body<T> = T extends unknown ? Omit<T, 'app' | 'v'> : never;
export function forward(t: Body<Trigger>) {
  if (forwarding.peek()) sendTrigger({ app: 'cue', v: 1, ...t } as Trigger);
}

export const OBS_RECORD_SLOT = 14;
export const OBS_REPLAY_SLOT = 15;

/** The OBS bank: scenes (the program scene On), then Record and Save replay. */
export function obsPadViews(): PadView[] {
  const scenes = obsScenes.value;
  const program = obsProgram.value;
  return Array.from({ length: 16 }, (_, slot): PadView => {
    const shortcut = PAD_KEYS[slot] ?? '';
    const id = `obs-${slot}`;
    if (slot < MAX_SCENES) {
      const name = scenes[slot];
      if (!name) return { id, slot, label: '', shortcut, mode: 'oneshot', state: 'empty', blank: true, disabled: true };
      return { id, slot, label: name, shortcut, mode: 'toggle', state: name === program ? 'looping' : 'idle', ariaLabel: `${name}, scene` };
    }
    if (slot === OBS_RECORD_SLOT) return { id, slot, label: 'Record', shortcut, mode: 'toggle', state: obsRecording.value ? 'looping' : 'idle', ariaLabel: 'Record in OBS' };
    return { id, slot, label: 'Save replay', shortcut, mode: 'oneshot', state: 'idle', disabled: !obsReplay.value, ariaLabel: 'Save replay in OBS' };
  });
}

export function obsPadDown(slot: number) {
  if (slot < MAX_SCENES) {
    const name = obsScenes.peek()[slot];
    if (name) setScene(name);
  } else if (slot === OBS_RECORD_SLOT) toggleObsRecord();
  else if (slot === OBS_REPLAY_SLOT) saveReplay();
}

/** Forwards factory pads (the overlay can play those itself) and reconnects if OBS was connected last time. */
export function startObsLink() {
  engine.onPadEvent((e) => {
    if (e.source.startsWith('factory:')) forward({ type: 'pad', id: e.source.slice('factory:'.length), on: e.on });
  });
  const o = saved.peek().obs;
  if (o.auto) void connectObs(o.address, o.password);
}
