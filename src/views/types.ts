// What the console views render, and what they can ask for. The landing page passes fixed
// display data (src/landing/display.ts); the app passes live data from the store.
import type { PadMode } from '../content/factory';
import type { CategoryId, LangCode, PhraseItem, PhrasePack } from '../content/phrases';

export type Size = 'pill' | 'deck' | 'desk';
export type Board = 'sounds' | 'phrases';
export type ContextId = 'standup' | 'client' | 'podcast' | 'stream';
export type Finish = 'cobalt' | 'graphite' | 'putty';
export type VoiceId = 'natural' | 'deep' | 'bright' | 'robot' | 'radio' | 'cave';
export type MicState = 'off' | 'asking' | 'on' | 'denied' | 'none';
export type LookId = 'natural' | 'soft' | 'blur' | 'backdrop';
export type MomentId = 'nametag' | 'brb' | 'timer' | 'confetti';
export type OutputId = 'headphones' | 'recording' | 'obs' | 'call';
export type PadState = 'idle' | 'playing' | 'looping' | 'empty';

export const CONTEXTS: { id: ContextId; label: string }[] = [
  { id: 'standup', label: 'Stand-up' },
  { id: 'client', label: 'Client call' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'stream', label: 'Stream' },
];

export const VOICES: { id: VoiceId; label: string }[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'deep', label: 'Deep' },
  { id: 'bright', label: 'Bright' },
  { id: 'robot', label: 'Robot' },
  { id: 'radio', label: 'Radio' },
  { id: 'cave', label: 'Cave' },
];

export const LOOKS: { id: LookId; label: string }[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'soft', label: 'Soft light' },
  { id: 'blur', label: 'Blur' },
  { id: 'backdrop', label: 'Backdrop' },
];

export const MOMENTS: { id: MomentId; label: string }[] = [
  { id: 'nametag', label: 'Name tag' },
  { id: 'brb', label: 'Be right back' },
  { id: 'timer', label: '5-minute timer' },
  { id: 'confetti', label: 'Confetti' },
];

export const OUTPUTS: { id: OutputId; label: string }[] = [
  { id: 'headphones', label: 'Headphones' },
  { id: 'recording', label: 'Recording' },
  { id: 'obs', label: 'OBS' },
  { id: 'call', label: 'Call' },
];

export const FINISHES: { id: Finish; label: string }[] = [
  { id: 'cobalt', label: 'Cobalt' },
  { id: 'graphite', label: 'Graphite' },
  { id: 'putty', label: 'Putty' },
];

export interface PadView {
  /** Engine pad id (`bank-slot`), so the progress loop can find the element. */
  id?: string;
  slot: number;
  label: string;
  shortcut: string;
  mode: PadMode;
  state: PadState;
  /** 0..1, the fraction still to play (display only; the app drives --remaining directly). */
  remaining?: number;
  disabled?: boolean;
  /** An unused slot in the OBS bank: no glyph, no "Add sound". */
  blank?: boolean;
  /** Replaces the pad's spoken name (the OBS bank's scenes and keys). */
  ariaLabel?: string;
}

export interface PhraseView {
  item: PhraseItem;
  pack: PhrasePack;
  shortcut?: string;
  playing?: boolean;
  remaining?: number;
  hasAudio: boolean;
  /** Shown in place of the meaning (the landing's "When pigs fly" row shows the literal). */
  meaningText?: string;
}

export interface ConsoleData {
  live: boolean;
  context: ContextId;
  board: Board;
  bank: number;
  bankLabels: string[];
  /** The 16 pads of the current bank, in slot order. */
  pads: PadView[];
  /** The Pill's four pads. */
  pillPads: PadView[];
  muted: boolean;
  bleeping: boolean;
  duck: boolean;
  voice: VoiceId;
  mic: MicState;
  micDevice: string;
  level: number;
  tooLoud: boolean;
  knobs: { cleanup: number; gain: number; monitor: number };
  monitorHint: boolean;
  musicBed: { name: string | null; level: number };
  lang: LangCode;
  category: CategoryId;
  meanings: boolean;
  sayIt: boolean;
  phrases: PhraseView[];
  phraseError: boolean;
  camera: { device: string; on: boolean; error?: string };
  look: LookId;
  moments: Record<MomentId, boolean>;
  /** The Desk preview shows the name tag (on, or flashed by confetti with reduced motion). Defaults to moments.nametag. */
  previewTag?: boolean;
  timerText: string;
  nameTag: { name: string; role: string };
  recording: { on: boolean; time: string; saved: boolean };
  outputs: Record<OutputId, boolean>;
  size: Size;
  /** Edit pads is on: pressing a pad opens its editor. */
  editing?: boolean;
  deskAvailable: boolean;
  /** The phrase board ships in M3; until then its key is disabled. */
  phrasesAvailable: boolean;
  wordmarkLive: boolean;
}

/** Everything a view can ask for. All optional: display exhibits pass none. */
export interface ConsoleActions {
  setLive?: (live: boolean) => void;
  setContext?: (c: ContextId) => void;
  setBoard?: (b: Board) => void;
  setBank?: (b: number) => void;
  setSize?: (s: Size) => void;
  padDown?: (slot: number) => void;
  padUp?: (slot: number) => void;
  editPad?: (slot: number, anchor?: HTMLElement) => void;
  dropOnPad?: (slot: number, file: File) => void;
  pillPadDown?: (index: number) => void;
  pillPadUp?: (index: number) => void;
  bleepDown?: () => void;
  bleepUp?: () => void;
  toggleMute?: () => void;
  toggleDuck?: () => void;
  voiceDown?: (v: VoiceId | 'next') => void;
  voiceUp?: (v: VoiceId | 'next') => void;
  micOn?: () => void;
  setKnob?: (k: 'cleanup' | 'gain' | 'monitor', v: number) => void;
  stopAll?: () => void;
  editPads?: () => void;
  setLang?: (l: LangCode) => void;
  setCategory?: (c: CategoryId) => void;
  toggleMeanings?: () => void;
  toggleSayIt?: () => void;
  phraseDown?: (id: string) => void;
  phraseMenu?: (id: string, anchor: HTMLElement) => void;
  phraseDragStart?: (id: string, e: DragEvent) => void;
  retryPhrases?: () => void;
  setLook?: (l: LookId) => void;
  toggleMoment?: (m: MomentId) => void;
  toggleRecord?: () => void;
  toggleOutput?: (o: OutputId) => void;
  openMenu?: (anchor: HTMLElement) => void;
  openDeck?: () => void;
  cameraOn?: () => void;
  attachPreview?: (el: HTMLVideoElement | null) => void;
}
