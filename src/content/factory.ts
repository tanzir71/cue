// Factory pads, bank A (console.md). Every sound is synthesised in code (src/engine/audio/factory/).
export type PadMode = 'oneshot' | 'loop' | 'hold' | 'toggle';

export interface FactoryPad {
  slot: number;
  name: string;
  mode: PadMode;
  sound: FactorySoundId;
}

export type FactorySoundId =
  | 'intro'
  | 'outro'
  | 'ad-break'
  | 'stinger'
  | 'applause'
  | 'rimshot'
  | 'airhorn'
  | 'crickets'
  | 'ta-da'
  | 'womp-womp'
  | 'drum-roll'
  | 'record-scratch'
  | 'lofi-bed'
  | 'tension'
  | 'hold-music';

/** Shortcuts by slot, rows 1 2 3 4 / Q W E R / A S D F / Z X C V. */
export const PAD_KEYS = ['1', '2', '3', '4', 'Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'] as const;

export const FACTORY_PADS: FactoryPad[] = [
  { slot: 0, name: 'Intro', mode: 'oneshot', sound: 'intro' },
  { slot: 1, name: 'Outro', mode: 'oneshot', sound: 'outro' },
  { slot: 2, name: 'Ad break', mode: 'oneshot', sound: 'ad-break' },
  { slot: 3, name: 'Stinger', mode: 'oneshot', sound: 'stinger' },
  { slot: 4, name: 'Applause', mode: 'oneshot', sound: 'applause' },
  { slot: 5, name: 'Rimshot', mode: 'oneshot', sound: 'rimshot' },
  { slot: 6, name: 'Airhorn', mode: 'oneshot', sound: 'airhorn' },
  { slot: 7, name: 'Crickets', mode: 'oneshot', sound: 'crickets' },
  { slot: 8, name: 'Ta-da', mode: 'oneshot', sound: 'ta-da' },
  { slot: 9, name: 'Womp womp', mode: 'oneshot', sound: 'womp-womp' },
  { slot: 10, name: 'Drum roll', mode: 'hold', sound: 'drum-roll' },
  { slot: 11, name: 'Record scratch', mode: 'oneshot', sound: 'record-scratch' },
  { slot: 12, name: 'Lo-fi bed', mode: 'loop', sound: 'lofi-bed' },
  { slot: 13, name: 'Tension', mode: 'loop', sound: 'tension' },
  { slot: 14, name: 'Hold music', mode: 'loop', sound: 'hold-music' },
];

export const FACTORY_NAMES: Record<FactorySoundId, string> = Object.fromEntries(FACTORY_PADS.map((p) => [p.sound, p.name])) as Record<FactorySoundId, string>;
