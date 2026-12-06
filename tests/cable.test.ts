import { describe, expect, it } from 'vitest';
import { cableFor, isCableInput, isCableOutput, micFor, newer } from '../src/app/cable';

const outputs = [
  { deviceId: 'default', label: 'Default - Speakers (Realtek(R) Audio)' },
  { deviceId: 'communications', label: 'Communications - Speakers (Realtek(R) Audio)' },
  { deviceId: 'spk', label: 'Speakers (Realtek(R) Audio)' },
  { deviceId: 'cable', label: 'CABLE Input (VB-Audio Virtual Cable)' },
];

describe('VB-CABLE routing', () => {
  it('knows the two ends of the cable', () => {
    expect(isCableInput('CABLE Input (VB-Audio Virtual Cable)')).toBe(true);
    expect(isCableOutput('CABLE Output (VB-Audio Virtual Cable)')).toBe(true);
    expect(isCableOutput('Default - CABLE Output (VB-Audio Virtual Cable)')).toBe(true);
    expect(isCableInput('Speakers (Realtek(R) Audio)')).toBe(false);
    expect(isCableOutput('Microphone Array (Realtek(R) Audio)')).toBe(false);
  });

  it('picks CABLE Input for the call, and nothing when VB-CABLE is missing', () => {
    expect(cableFor(outputs)).toBe('cable');
    expect(cableFor(outputs.slice(0, 3))).toBe('');
    // The "Default - " entry is never picked, even when it is the cable.
    expect(cableFor([{ deviceId: 'default', label: 'Default - CABLE Input (VB-Audio Virtual Cable)' }])).toBe('');
  });

  it('keeps the mic you chose', () => {
    expect(micFor('usb-mic', [])).toBe('usb-mic');
  });

  it('keeps System default when it is a real mic', () => {
    const inputs = [
      { deviceId: 'default', label: 'Default - Microphone Array (Realtek(R) Audio)' },
      { deviceId: 'array', label: 'Microphone Array (Realtek(R) Audio)' },
      { deviceId: 'cable-out', label: 'CABLE Output (VB-Audio Virtual Cable)' },
    ];
    expect(micFor('', inputs)).toBe('');
  });

  it('never listens to the call mix when Windows defaults to CABLE Output', () => {
    const inputs = [
      { deviceId: 'default', label: 'Default - CABLE Output (VB-Audio Virtual Cable)' },
      { deviceId: 'communications', label: 'Communications - Microphone Array (Realtek(R) Audio)' },
      { deviceId: 'cable-out', label: 'CABLE Output (VB-Audio Virtual Cable)' },
      { deviceId: 'array', label: 'Microphone Array (Realtek(R) Audio)' },
    ];
    expect(micFor('', inputs)).toBe('array');
    // Only the cable: nothing better to open.
    expect(micFor('', inputs.slice(0, 1).concat(inputs[2]!))).toBe('');
  });
});

describe('version check', () => {
  it('compares dotted versions', () => {
    expect(newer('0.7.1', '0.7.0')).toBe(true);
    expect(newer('0.10.0', '0.9.9')).toBe(true);
    expect(newer('1.0', '0.9.9')).toBe(true);
    expect(newer('0.7.0', '0.7.0')).toBe(false);
    expect(newer('0.6.9', '0.7.0')).toBe(false);
    expect(newer('x', '0.7.0')).toBe(false);
  });
});
