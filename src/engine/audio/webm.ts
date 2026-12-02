// MediaRecorder's WebM files have no Duration, so players can't show the length or seek.
// This adds one to the Segment Info (EBML), sized in the file's own timecode scale.

const ID_SEGMENT = 0x18538067;
const ID_INFO = 0x1549a966;
const ID_TIMECODE_SCALE = 0x2ad7b1;
const ID_DURATION = 0x4489;

interface Vint {
  value: number;
  length: number;
  unknown: boolean;
}

/** An EBML variable-size integer (the marker bit removed). */
function readVint(b: Uint8Array, at: number): Vint | null {
  const first = b[at];
  if (first === undefined || first === 0) return null;
  let length = 1;
  while (length <= 8 && !(first & (0x80 >> (length - 1)))) length++;
  if (length > 8 || at + length > b.length) return null;
  let value = first & (0xff >> length);
  let allOnes = value === 0xff >> length;
  for (let i = 1; i < length; i++) {
    value = value * 256 + b[at + i]!;
    if (b[at + i] !== 0xff) allOnes = false;
  }
  return { value, length, unknown: allOnes };
}

/** An element ID keeps its marker bits. */
function readId(b: Uint8Array, at: number): { id: number; length: number } | null {
  const v = readVint(b, at);
  if (!v) return null;
  let id = 0;
  for (let i = 0; i < v.length; i++) id = id * 256 + b[at + i]!;
  return { id, length: v.length };
}

/** A size as an 8-byte vint, which EBML allows for any value. */
function size8(value: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(8);
  let v = value;
  for (let i = 7; i >= 1; i--) {
    out[i] = v % 256;
    v = Math.floor(v / 256);
  }
  out[0] = 0x01;
  return out;
}

/** Returns the file with a Duration in its Segment Info, or the file unchanged if it can't. */
export function withDuration(file: Uint8Array<ArrayBuffer>, durationMs: number): Uint8Array<ArrayBuffer> {
  // EBML header, then the Segment.
  const head = readId(file, 0);
  const headSize = head && readVint(file, head.length);
  if (!head || !headSize) return file;
  const segAt = head.length + headSize.length + headSize.value;
  const seg = readId(file, segAt);
  if (!seg || seg.id !== ID_SEGMENT) return file;
  const segSize = readVint(file, segAt + seg.length);
  if (!segSize) return file;
  const segData = segAt + seg.length + segSize.length;

  // Find Info among the Segment's children.
  let at = segData;
  while (at < file.length) {
    const el = readId(file, at);
    const sz = el && readVint(file, at + el.length);
    if (!el || !sz || sz.unknown) return file;
    const dataAt = at + el.length + sz.length;
    if (el.id === ID_INFO) {
      let scale = 1_000_000;
      let p = dataAt;
      while (p < dataAt + sz.value) {
        const c = readId(file, p);
        const cs = c && readVint(file, p + c.length);
        if (!c || !cs) return file;
        const cd = p + c.length + cs.length;
        if (c.id === ID_DURATION) return file; // already there
        if (c.id === ID_TIMECODE_SCALE) {
          scale = 0;
          for (let i = 0; i < cs.value; i++) scale = scale * 256 + file[cd + i]!;
        }
        p = cd + cs.value;
      }
      const duration = new Uint8Array(11);
      duration.set([0x44, 0x89, 0x88]);
      new DataView(duration.buffer).setFloat64(3, (durationMs * 1_000_000) / scale);
      const infoSize = size8(sz.value + duration.length);
      const grown = infoSize.length + duration.length - sz.length;
      const parts: Uint8Array<ArrayBuffer>[] = [];
      if (segSize.unknown) parts.push(file.subarray(0, segData));
      else parts.push(file.subarray(0, segAt + seg.length), size8(segSize.value + grown));
      parts.push(file.subarray(segData, at + el.length), infoSize, file.subarray(dataAt, dataAt + sz.value), duration, file.subarray(dataAt + sz.value));
      const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
      let o = 0;
      for (const x of parts) {
        out.set(x, o);
        o += x.length;
      }
      return out;
    }
    at = dataAt + sz.value;
  }
  return file;
}
