// The recorder's WebM duration patch (src/engine/audio/webm.ts).
import { describe, expect, it } from 'vitest';
import { withDuration } from '../src/engine/audio/webm';

const bytes = (...xs: number[]) => Uint8Array.from(xs);
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

// EBML header (empty), then a Segment holding Info (TimecodeScale 1 ms) and a one-byte Tracks element.
const ebml = bytes(0x1a, 0x45, 0xdf, 0xa3, 0x80);
const info = bytes(0x15, 0x49, 0xa9, 0x66, 0x84, 0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40);
const tracks = bytes(0x16, 0x54, 0xae, 0x6b, 0x81, 0x00);
const unknownSize = bytes(0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff);

function durationOf(file: Uint8Array): number | null {
  for (let i = 0; i + 11 <= file.length; i++)
    if (file[i] === 0x44 && file[i + 1] === 0x89 && file[i + 2] === 0x88) return new DataView(file.buffer, file.byteOffset + i + 3, 8).getFloat64(0);
  return null;
}

describe('WebM duration', () => {
  it('adds a Duration to Info when the Segment size is unknown (MediaRecorder)', () => {
    const file = concat(ebml, bytes(0x18, 0x53, 0x80, 0x67), unknownSize, info, tracks);
    const out = withDuration(file, 2630);
    expect(out.length).toBe(file.length + 11 + 7); // the Duration, and Info's size grown to 8 bytes
    expect(durationOf(out)).toBe(2630);
    // Tracks is still the last element, untouched.
    expect([...out.subarray(out.length - tracks.length)]).toEqual([...tracks]);
  });

  it('updates a known Segment size too', () => {
    const body = concat(info, tracks);
    const file = concat(ebml, bytes(0x18, 0x53, 0x80, 0x67, 0x80 | body.length), body);
    const out = withDuration(file, 1000);
    expect(durationOf(out)).toBe(1000);
    // The Segment size is now an 8-byte vint covering the grown body.
    const size = out.subarray(9, 17);
    expect(size[0]).toBe(0x01);
    expect(size[7]).toBe(body.length + 11 + 7);
    expect(out.length).toBe(17 + body.length + 11 + 7);
  });

  it('uses the file\'s timecode scale', () => {
    const info2 = bytes(0x15, 0x49, 0xa9, 0x66, 0x84, 0x2a, 0xd7, 0xb1, 0x83, 0x01, 0x86, 0xa0); // 100 µs
    const file = concat(ebml, bytes(0x18, 0x53, 0x80, 0x67), unknownSize, info2, tracks);
    expect(durationOf(withDuration(file, 1500))).toBe(15000);
  });

  it('leaves files it doesn\'t understand alone', () => {
    const junk = bytes(1, 2, 3, 4);
    expect(withDuration(junk, 10)).toBe(junk);
  });
});
