// Person segmentation for the Blur and Backdrop looks: MediaPipe Tasks Vision's ImageSegmenter with
// the selfie segmenter model (Apache-2.0), GPU delegate where it works. The WASM and the model are
// served from this site (public/models/, and the WASM copied there at build time).
import { ImageSegmenter } from '@mediapipe/tasks-vision';
import { MODEL, WASM_BINARY, WASM_LOADER } from './models';

export type SegIn = { type: 'init'; base: string } | { type: 'frame'; bitmap: ImageBitmap; ts: number };
export type SegOut =
  | { type: 'ready'; delegate: 'GPU' | 'CPU' }
  | { type: 'error'; message: string }
  | { type: 'mask'; data: Uint8Array<ArrayBuffer>; w: number; h: number; ts: number }
  | { type: 'skip'; ts: number };

declare const self: { onmessage: ((e: MessageEvent<SegIn>) => void) | null; postMessage(m: SegOut, transfer?: Transferable[]): void };

let segmenter: ImageSegmenter | null = null;
let last = 0;

async function create(base: string, delegate: 'GPU' | 'CPU') {
  return ImageSegmenter.createFromOptions(
    { wasmLoaderPath: base + WASM_LOADER, wasmBinaryPath: base + WASM_BINARY },
    {
      baseOptions: { modelAssetPath: base + MODEL, delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
      canvas: typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : undefined,
    },
  );
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      let delegate: 'GPU' | 'CPU' = 'GPU';
      segmenter = await create(m.base, 'GPU').catch(() => {
        delegate = 'CPU';
        return create(m.base, 'CPU');
      });
      self.postMessage({ type: 'ready', delegate });
    } catch (err) {
      self.postMessage({ type: 'error', message: String(err) });
    }
    return;
  }
  const { bitmap } = m;
  if (!segmenter) {
    bitmap.close();
    return;
  }
  // Timestamps must keep rising.
  const ts = Math.max(m.ts, last + 1);
  last = ts;
  try {
    const result = segmenter.segmentForVideo(bitmap, ts);
    const mask = result.confidenceMasks?.[0];
    if (mask) {
      const f = mask.getAsFloat32Array();
      const data = new Uint8Array(f.length);
      for (let i = 0; i < f.length; i++) data[i] = f[i]! * 255;
      self.postMessage({ type: 'mask', data, w: mask.width, h: mask.height, ts: m.ts }, [data.buffer]);
    } else self.postMessage({ type: 'skip', ts: m.ts });
    result.close();
  } catch {
    self.postMessage({ type: 'skip', ts: m.ts });
  } finally {
    bitmap.close();
  }
};
