// The camera compositor (camera-and-obs.md): a WebGL2 canvas at 1280 × 720 that applies the look.
// Moments are drawn on top afterwards (moments.ts). Textures keep image rows top-down; only the
// final pass to the canvas flips them.
import type { LookId } from '../../views/types';

export const OUT_W = 1280;
export const OUT_H = 720;
const HALF_W = OUT_W / 2;
const HALF_H = OUT_H / 2;

/** Soft light (camera-and-obs.md, "Looks"). */
export const SOFT = { exposure: 0.15, contrast: -0.05, warmth: 0.04, glow: 0.15 } as const;
/** Blur radius at full size; it is computed at half size. */
export const BLUR_RADIUS = 12;
/** The mask edge is feathered with a 3 px blur. */
export const FEATHER = 3;

/** The part of a `sw × sh` source that covers a 16:9 frame, in 0..1 source units. */
export function coverCrop(sw: number, sh: number, ow = OUT_W, oh = OUT_H): [number, number, number, number] {
  if (!sw || !sh) return [0, 0, 1, 1];
  const src = sw / sh;
  const out = ow / oh;
  if (src > out) {
    const w = out / src;
    return [(1 - w) / 2, 0, w, 1];
  }
  const h = src / out;
  return [0, (1 - h) / 2, 1, h];
}

/** Gaussian weights for taps 0..radius (sigma = radius / 2), normalised over -radius..radius. */
export function gaussian(radius: number): number[] {
  const sigma = Math.max(0.5, radius / 2);
  const w = Array.from({ length: radius + 1 }, (_, i) => Math.exp(-(i * i) / (2 * sigma * sigma)));
  const total = w[0]! + 2 * w.slice(1).reduce((a, b) => a + b, 0);
  return w.map((x) => x / total);
}

const VERT = `#version 300 es
uniform bool u_flip;
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = u_flip ? vec2(p.x, 1.0 - p.y) : p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Copies the cropped camera frame into a half-size texture. */
const DOWN = `#version 300 es
precision mediump float;
uniform sampler2D u_frame;
uniform vec4 u_crop;
in vec2 v_uv;
out vec4 o;
void main() { o = texture(u_frame, u_crop.xy + v_uv * u_crop.zw); }`;

const TAPS = BLUR_RADIUS / 2;
const BLUR = `#version 300 es
precision mediump float;
uniform sampler2D u_src;
uniform vec2 u_step;
uniform float u_w[${TAPS + 1}];
in vec2 v_uv;
out vec4 o;
void main() {
  vec4 c = texture(u_src, v_uv) * u_w[0];
  for (int i = 1; i <= ${TAPS}; i++) {
    c += texture(u_src, v_uv + u_step * float(i)) * u_w[i];
    c += texture(u_src, v_uv - u_step * float(i)) * u_w[i];
  }
  o = c;
}`;

const FINAL = `#version 300 es
precision mediump float;
uniform sampler2D u_frame;
uniform sampler2D u_blur;
uniform sampler2D u_mask;
uniform vec4 u_crop;
uniform int u_look;       // 0 natural, 1 soft light, 2 blur, 3 backdrop
uniform bool u_hasMask;
uniform vec3 u_backdrop;
uniform vec2 u_px;        // one output pixel in uv
in vec2 v_uv;
out vec4 o;

float mask() {
  if (!u_hasMask) return 1.0;
  vec2 d = u_px * ${FEATHER.toFixed(1)};
  float m = texture(u_mask, v_uv).r * 4.0;
  m += (texture(u_mask, v_uv + vec2(d.x, 0.0)).r + texture(u_mask, v_uv - vec2(d.x, 0.0)).r
      + texture(u_mask, v_uv + vec2(0.0, d.y)).r + texture(u_mask, v_uv - vec2(0.0, d.y)).r) * 2.0;
  m += texture(u_mask, v_uv + d).r + texture(u_mask, v_uv - d).r
     + texture(u_mask, v_uv + vec2(d.x, -d.y)).r + texture(u_mask, v_uv + vec2(-d.x, d.y)).r;
  return smoothstep(0.15, 0.85, m / 16.0);
}

vec3 soft(vec3 c, vec3 b) {
  vec3 g = c * exp2(${SOFT.exposure.toFixed(2)});
  g = (g - 0.5) * ${(1 + SOFT.contrast).toFixed(2)} + 0.5;
  g += vec3(${SOFT.warmth.toFixed(2)}, 0.0, -${SOFT.warmth.toFixed(2)});
  vec3 glow = 1.0 - (1.0 - g) * (1.0 - clamp(b * exp2(${SOFT.exposure.toFixed(2)}), 0.0, 1.0));
  return mix(g, glow, ${SOFT.glow.toFixed(2)});
}

void main() {
  vec3 c = texture(u_frame, u_crop.xy + v_uv * u_crop.zw).rgb;
  float m = mask();
  if (u_look == 1) {
    vec3 s = soft(c, texture(u_blur, v_uv).rgb);
    // With a mask, the effect leans toward the person.
    c = mix(c, s, u_hasMask ? mix(0.5, 1.0, m) : 1.0);
  } else if (u_look == 2) {
    c = mix(texture(u_blur, v_uv).rgb, c, m);
  } else if (u_look == 3) {
    c = mix(u_backdrop, c, m);
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const LOOK_INDEX: Record<LookId, number> = { natural: 0, soft: 1, blur: 2, backdrop: 3 };

/** Looks that need the background blurred. */
const needsBlur = (l: LookId) => l === 'soft' || l === 'blur';
/** Looks that need the person mask (segmentation runs only for these). */
export const needsMask = (l: LookId) => l === 'blur' || l === 'backdrop';

type Source = TexImageSource;

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

export class Compositor {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private down: Program;
  private blur: Program;
  private final: Program;
  private frameTex: WebGLTexture;
  private maskTex: WebGLTexture;
  private half: [WebGLTexture, WebGLTexture];
  private fbo: [WebGLFramebuffer, WebGLFramebuffer];
  private hasMask = false;
  private weights = new Float32Array(gaussian(TAPS));

  constructor(doc: Document = document) {
    this.canvas = doc.createElement('canvas');
    this.canvas.width = OUT_W;
    this.canvas.height = OUT_H;
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.down = this.program(DOWN, ['u_flip', 'u_frame', 'u_crop']);
    this.blur = this.program(BLUR, ['u_flip', 'u_src', 'u_step', 'u_w']);
    this.final = this.program(FINAL, ['u_flip', 'u_frame', 'u_blur', 'u_mask', 'u_crop', 'u_look', 'u_hasMask', 'u_backdrop', 'u_px']);
    this.frameTex = this.texture();
    this.maskTex = this.texture();
    this.half = [this.texture(HALF_W, HALF_H), this.texture(HALF_W, HALF_H)];
    this.fbo = [this.framebuffer(this.half[0]), this.framebuffer(this.half[1])];
    gl.bindVertexArray(gl.createVertexArray());
  }

  private program(fragment: string, uniforms: string[]): Program {
    const gl = this.gl;
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
    return { p, u: Object.fromEntries(uniforms.map((n) => [n, gl.getUniformLocation(p, n)])) };
  }

  private texture(w = 0, h = 0): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w && h) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }

  private framebuffer(t: WebGLTexture): WebGLFramebuffer {
    const gl = this.gl;
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return f;
  }

  /** A new person mask (0..255, `w × h`, rows top-down, covering the output frame). */
  setMask(data: Uint8Array, w: number, h: number) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.hasMask = true;
  }

  clearMask() {
    this.hasMask = false;
  }

  /** Draws one frame with the look. `crop` is the cover crop of the source (coverCrop). */
  render(source: Source, crop: [number, number, number, number], look: LookId, backdrop: [number, number, number]) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.frameTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    if (needsBlur(look)) {
      gl.viewport(0, 0, HALF_W, HALF_H);
      // Down to half size, then blur across and down.
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[0]);
      gl.useProgram(this.down.p);
      gl.uniform1i(this.down.u.u_flip!, 0);
      gl.uniform1i(this.down.u.u_frame!, 0);
      gl.uniform4f(this.down.u.u_crop!, ...crop);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(this.blur.p);
      gl.uniform1i(this.blur.u.u_flip!, 0);
      gl.uniform1i(this.blur.u.u_src!, 0);
      gl.uniform1fv(this.blur.u.u_w!, this.weights);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[1]);
      gl.bindTexture(gl.TEXTURE_2D, this.half[0]);
      gl.uniform2f(this.blur.u.u_step!, 1 / HALF_W, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[0]);
      gl.bindTexture(gl.TEXTURE_2D, this.half[1]);
      gl.uniform2f(this.blur.u.u_step!, 0, 1 / HALF_H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, OUT_W, OUT_H);
    gl.useProgram(this.final.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.frameTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.half[0]);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.activeTexture(gl.TEXTURE0);
    const u = this.final.u;
    gl.uniform1i(u.u_flip!, 1);
    gl.uniform1i(u.u_frame!, 0);
    gl.uniform1i(u.u_blur!, 1);
    gl.uniform1i(u.u_mask!, 2);
    gl.uniform4f(u.u_crop!, ...crop);
    gl.uniform1i(u.u_look!, LOOK_INDEX[look]);
    gl.uniform1i(u.u_hasMask!, this.hasMask && (needsMask(look) || look === 'soft') ? 1 : 0);
    gl.uniform3f(u.u_backdrop!, ...backdrop);
    gl.uniform2f(u.u_px!, 1 / OUT_W, 1 / OUT_H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
