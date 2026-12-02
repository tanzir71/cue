// A generic video call, used as a backdrop for the Pill and the device menu. No real people,
// no real product UI: flat placeholder tiles from the design.
import { NameTag } from '../ui/controls';
import { Pill } from '../views/Pill';
import type { ConsoleActions, ConsoleData } from '../views/types';
import blue from './assets/tile-blue.svg';
import grey from './assets/tile-grey.svg';
import lilac from './assets/tile-lilac.svg';
import sage from './assets/tile-sage.svg';
import control from './assets/call-control.svg';

const TILES: { name: string; tone: string }[] = [
  { name: 'Maya Okafor', tone: blue },
  { name: 'Priya', tone: sage },
  { name: 'Tomás', tone: lilac },
  { name: 'Wen', tone: grey },
  { name: 'Amara', tone: lilac },
  { name: 'Jonas', tone: sage },
];

export function DeviceMenu() {
  return (
    <div class="device-menu">
      <p class="device-menu__small">Your devices in this call</p>
      <div class="device-menu__group">
        <p class="device-menu__small">Camera</p>
        <p class="device-menu__name">Cue Camera</p>
        <p class="device-menu__real">Built-in webcam</p>
      </div>
      <div class="device-menu__group">
        <p class="device-menu__small">Microphone</p>
        <p class="device-menu__name">Cue Mic</p>
        <p class="device-menu__real">USB condenser mic</p>
      </div>
    </div>
  );
}

export function MeetingMock({ d, a, compact, padsOnly }: { d: ConsoleData; a?: ConsoleActions; compact?: boolean; padsOnly?: boolean }) {
  if (compact)
    return (
      <div class="meeting meeting--compact">
        <DeviceMenu />
        <div class="meeting__pill">
          <Pill d={d} a={a} padsOnly={padsOnly} />
        </div>
      </div>
    );
  return (
    <div class="meeting">
      <div class="meeting__window">
        <div class="meeting__title">
          <strong>Weekly stand-up</strong>
          <span>6 people</span>
        </div>
        <div class="meeting__grid">
          {TILES.map((t, i) => (
            <div class="tile" key={t.name}>
              <img src={t.tone} alt="" width="380" height="214" />
              {i === 0 ? <NameTag name={t.name} role="Product design" /> : <span class="tile__name">{t.name}</span>}
            </div>
          ))}
        </div>
        <div class="meeting__controls">
          {[0, 1, 2, 3].map((i) => (
            <img key={i} class="meeting__control" src={control} alt="" width="44" height="44" />
          ))}
          <span class="meeting__leave">Leave</span>
        </div>
      </div>
      <div class="meeting__pill">
        <Pill d={d} a={a} />
      </div>
      <DeviceMenu />
    </div>
  );
}
