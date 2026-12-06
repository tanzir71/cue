// The app tab: the console (Pill, Deck or Desk) centred on the page, with any open sheet beside it.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { brand } from '../brand';
import { findItem } from '../content/phrases';
import { bufferFor, canPickCall, canPickHeadphones } from '../engine/audio/engine';
import { recorded } from '../engine/audio/phrases';
import { site } from '../site.config';
import { floating, installPrompt, padAt, saved, sheet, update, type Sheet } from '../state/store';
import { Deck } from '../views/Deck';
import { Desk } from '../views/Desk';
import { PadEditor } from '../views/PadEditor';
import { PhraseMenu } from '../views/PhraseMenu';
import { Pill } from '../views/Pill';
import { Settings } from '../views/Settings';
import { Welcome } from '../views/Welcome';
import { WordmarkMenu } from '../views/WordmarkMenu';
import { canRecord } from '../engine/audio/recorder';
import { obsError, obsState } from '../engine/obs/obs';
import { attachPreview, cameraState } from '../engine/video/camera';
import { Key } from '../ui/controls';
import {
  actions,
  cameraOff,
  cameraOn,
  closeSheet,
  copyBrowserSource,
  copyPhrase,
  loadSound,
  micOff,
  micOn,
  openSheet,
  removeSound,
  renamePad,
  saveClip,
  setFinish,
  setKnob,
  setMicDevice,
  setPadAllow,
  setPadMode,
  setPadVolume,
  setCameraDevice,
  setNameTag,
  setObs,
  setSize,
  toggleObs,
  toggleRecord,
} from './actions';
import { consoleData } from './data';
import { cameraDevices, inputDevices, outputDevices, refreshCameras, refreshOutputs } from './devices';
import { CONSOLE_SIZE, fitFloat, float } from './float';
import { cableHere, desktop, DOWNLOAD_URL, GLOBAL_SHORTCUTS, newVersion, openOutside, shell, startWithWindows, VB_CABLE_URL } from './shell';

declare const __APP_VERSION__: string;

const installed = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches;

function PadSheet({ s }: { s: Extract<Sheet, { kind: 'pad' }> }) {
  const meta = padAt(s.bank, s.slot);
  const [duration, setDuration] = useState<number | undefined>(undefined);
  const source = meta?.source ?? '';
  useLayoutEffect(() => {
    setDuration(meta?.durationMs ? meta.durationMs / 1000 : undefined);
    if (!source || meta?.durationMs) return;
    let live = true;
    bufferFor(source).then(
      (b) => live && setDuration(b.duration),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [source]);
  const { bank, slot } = s;
  return (
    <PadEditor
      slot={slot}
      meta={meta}
      duration={duration}
      error={s.error}
      busy={s.busy}
      onDone={closeSheet}
      onRename={(n) => renamePad(bank, slot, n)}
      onFile={async (f) => {
        sheet.value = { kind: 'pad', bank, slot, busy: true };
        const error = await loadSound(bank, slot, f);
        if (sheet.value?.kind === 'pad' && sheet.value.slot === slot && sheet.value.bank === bank) sheet.value = { kind: 'pad', bank, slot, error: error ?? undefined };
      }}
      onMode={(m) => setPadMode(bank, slot, m)}
      onVolume={(v) => setPadVolume(bank, slot, v)}
      onAllow={(on) => setPadAllow(bank, slot, on)}
      onRemove={() => void removeSound(bank, slot)}
    />
  );
}

function SheetView({ s }: { s: Sheet }) {
  if (s.kind === 'pad') return <PadSheet s={s} />;
  if (s.kind === 'welcome') return <Welcome cable={cableHere.value} onGetCable={() => openOutside(VB_CABLE_URL)} onDone={closeSheet} />;
  if (s.kind === 'phrase') {
    const found = findItem(s.id);
    if (!found) return null;
    const rec = recorded.value;
    return (
      <PhraseMenu
        pack={found.pack}
        item={found.item}
        hasAudio={!rec || rec.has(s.id)}
        note={s.note}
        onDone={closeSheet}
        onCopyChat={(el) => void copyPhrase(s.id, 'chat', el)}
        onSaveClip={(el) => saveClip(s.id, el)}
        onCopyText={(el) => void copyPhrase(s.id, 'text', el)}
      />
    );
  }
  if (s.kind === 'menu')
    return (
      <WordmarkMenu
        size={consoleData.value.size}
        finish={saved.value.finish}
        deskAvailable={site.deskReady}
        canInstall={!!installPrompt.value}
        installed={desktop || installed()}
        onDone={closeSheet}
        onSize={setSize}
        onFinish={setFinish}
        onFloat={() => {
          const size = CONSOLE_SIZE[consoleData.value.size];
          closeSheet();
          // Cue for Windows floats the Pill in a window of its own, on top of every app.
          if (desktop) shell.showPill();
          else void float(() => <Stage />, size);
        }}
        onSettings={() => openSheet({ kind: 'settings' })}
        onInstall={async () => {
          const p = installPrompt.value;
          if (!p) return;
          installPrompt.value = null;
          await p.prompt();
        }}
        recording={canRecord() && consoleData.value.size !== 'desk' ? consoleData.value.recording : undefined}
        onRecord={toggleRecord}
      />
    );
  const devices = saved.value.devices;
  const d = consoleData.value;
  return (
    <Settings
      mic={{ value: devices.mic, options: inputDevices.value, state: d.mic, knobs: d.knobs, monitorHint: d.monitorHint, tooLoud: d.tooLoud }}
      onMic={setMicDevice}
      onMicOn={() => void micOn()}
      onMicOff={micOff}
      onKnob={setKnob}
      knobsHere={d.size !== 'desk'}
      camera={site.deskReady ? { value: devices.camera, options: cameraDevices.value, state: cameraState.value } : undefined}
      onCamera={setCameraDevice}
      onCameraOn={() => void cameraOn()}
      onCameraOff={cameraOff}
      onOpenCameraPicker={() => void refreshCameras()}
      nameTag={site.deskReady ? saved.value.nameTag : undefined}
      onNameTag={setNameTag}
      obs={site.deskReady ? { address: saved.value.obs.address, password: saved.value.obs.password, state: obsState.value, error: obsError.value } : undefined}
      onObs={setObs}
      onObsConnect={(c) => void toggleObs(c)}
      onCopySource={copyBrowserSource}
      version={__APP_VERSION__}
      base={desktop ? brand.siteUrl : import.meta.env.BASE_URL}
      desktop={
        desktop
          ? {
              startWithWindows: startWithWindows.value,
              onStartWithWindows: shell.setStartWithWindows,
              cable: cableHere.value,
              onGetCable: () => openOutside(VB_CABLE_URL),
              newVersion: newVersion.value,
              onDownload: () => openOutside(DOWNLOAD_URL),
            }
          : undefined
      }
      globalShortcuts={desktop ? GLOBAL_SHORTCUTS : undefined}
      headphones={{ value: devices.headphones, options: outputDevices.value, available: canPickHeadphones() }}
      call={{ value: devices.call, options: outputDevices.value, available: canPickCall() }}
      onDone={closeSheet}
      onOpenPicker={() => void refreshOutputs(true)}
      onHeadphones={(id) => update((x) => ({ ...x, devices: { ...x.devices, headphones: id } }))}
      onCall={(id) => update((x) => ({ ...x, devices: { ...x.devices, call: id } }))}
    />
  );
}

/** The Desk's camera preview: the camera picture with the look and moments, or its first-run and error states. */
function CameraPreview() {
  const state = cameraState.value;
  if (state === 'on') return <canvas ref={(el) => attachPreview(el)} width={680} height={384} aria-label="Camera preview" role="img" />;
  if (state === 'denied' || state === 'none')
    return (
      <div class="desk__camera-note">
        <p class="ui-label">{state === 'denied' ? 'Camera blocked. Allow it in the address bar, then try again.' : 'No camera found. Plug one in and try again.'}</p>
        <Key label="Try again" onClick={() => void cameraOn()} />
      </div>
    );
  return (
    <div class="desk__camera-note">
      <Key label="Turn on camera" onClick={() => void cameraOn()} disabled={state === 'starting'} />
    </div>
  );
}

/** The console and its sheet. Rendered in the tab, or in the floating window. */
export function Stage() {
  const d = consoleData.value;
  const s = sheet.value;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (floating.value && ref.current?.ownerDocument !== document) fitFloat();
    // Cue for Windows: the window is exactly the console (and any sheet beside it).
    const r = desktop ? ref.current?.getBoundingClientRect() : undefined;
    if (r) shell.fit(Math.ceil(r.width), Math.ceil(r.height));
  });
  return (
    <div ref={ref} class={`stage stage--${d.size}${s ? ' has-sheet' : ''}`} data-finish={saved.value.finish}>
      {d.size === 'pill' ? <Pill d={d} a={actions} /> : d.size === 'desk' ? <Desk d={d} a={actions} preview={<CameraPreview />} /> : <Deck d={d} a={actions} />}
      {s ? <SheetView s={s} /> : null}
    </div>
  );
}

/** Scales the stage down on screens narrower than the console (phones). */
function Fit() {
  const ref = useRef<HTMLDivElement>(null);
  const size = consoleData.value.size;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const vw = document.documentElement.clientWidth;
      // The Desk scales down as a whole below 1232 px (console.md, "Sizes").
      const gutter = size === 'desk' ? 16 : vw < 500 ? 9 : 32;
      const w = CONSOLE_SIZE[size].w;
      const z = Math.min(1, (vw - gutter * 2) / w);
      el.style.setProperty('zoom', z < 1 ? z.toFixed(3) : '');
      el.style.setProperty('--gutter', `${gutter}px`);
    };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, [size]);
  return (
    <div ref={ref} class="fit">
      <Stage />
    </div>
  );
}

export function App() {
  if (desktop) return <Stage />;
  if (floating.value)
    return (
      <p class="app__floating" role="status">
        The console is floating. Close the floating window to bring it back.
      </p>
    );
  return <Fit />;
}
