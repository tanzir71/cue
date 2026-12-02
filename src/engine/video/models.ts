// The segmentation files, served from `<base>models/` (camera-and-obs.md: never from a CDN).
// The model is committed in public/models/; the WASM is copied there from
// @mediapipe/tasks-vision at build time (vite.config.ts).
export const MODEL = 'selfie_segmenter_landscape.tflite';
export const WASM_LOADER = 'vision_wasm_module_internal.js';
export const WASM_BINARY = 'vision_wasm_module_internal.wasm';
/** Masks are made from frames scaled to this size (the landscape model's own input is 256 × 144). */
export const MASK_W = 256;
export const MASK_H = 144;
