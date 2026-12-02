import { ShaderMaterial, Vector2 } from 'three';
import type { PainterlyLook } from '../types';

const REFERENCE_HEIGHT = 800;
const MAX_TAPS = 2;

const PAINTERLY_VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PAINTERLY_FRAGMENT = `
uniform sampler2D tInput;
uniform vec2 resolution;
uniform float warp;
uniform float strokes;
uniform float strokeScale;
varying vec2 vUv;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  float aspect = resolution.x / resolution.y;
  vec2 p = vec2(vUv.x * aspect, vUv.y);
  vec2 w = vec2(vn(p * 38.0), vn(p * 38.0 + 17.3)) - 0.5;
  w += 0.5 * (vec2(vn(p * 95.0 + 3.1), vn(p * 95.0 + 9.7)) - 0.5);
  vec2 uv = vUv + w * warp * 2.0 * vec2(1.0 / aspect, 1.0);
  vec2 texel = 1.0 / resolution;
  vec3 m[4];
  vec3 q2[4];
  for (int k = 0; k < 4; k++) {
    vec2 sgn = vec2(k == 1 || k == 3 ? 1.0 : -1.0, k >= 2 ? 1.0 : -1.0);
    vec3 a = vec3(0.0);
    vec3 b = vec3(0.0);
    for (int j = 0; j < TAPS; j++) {
      for (int i = 0; i < TAPS; i++) {
        vec2 o = (vec2(float(i), float(j)) * 2.0 + 0.5) * STEP * sgn;
        vec3 c = min(texture2D(tInput, uv + o * texel).rgb, vec3(4.0));
        a += c;
        b += c * c;
      }
    }
    float n = float(TAPS * TAPS);
    m[k] = a / n;
    q2[k] = b / n;
  }
  vec3 col = m[0];
  float best = dot(q2[0] - m[0] * m[0], vec3(1.0));
  for (int k = 1; k < 4; k++) {
    float v = dot(q2[k] - m[k] * m[k], vec3(1.0));
    if (v < best) { best = v; col = m[k]; }
  }
  vec3 raw = texture2D(tInput, uv).rgb;
  col += max(raw - vec3(4.0), vec3(0.0));
  float ang = vn(p * 3.0) * 6.2832;
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 q = rot * p * strokeScale;
  float streak = vn(vec2(q.x * 0.22, q.y)) * 0.7 + vn(vec2(q.x * 0.5, q.y * 2.1) + 5.3) * 0.3;
  col *= 1.0 + strokes * (streak - 0.5) * 2.0;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Kuwahara quadrant sampling as compile-time constants: bilinear 2x2 taps, at most MAX_TAPS per axis, spread to cover the radius. */
function kuwaharaDefines(radius: number): Record<string, string> {
  const taps = Math.min(MAX_TAPS, Math.ceil((radius + 1) / 2));
  return { TAPS: String(taps), STEP: (Math.max(1, radius) / Math.max(1, taps * 2 - 1.5)).toFixed(3) };
}

/** Painterly full-screen pass: hand-drawn edge wobble, Kuwahara paint patches, directional brush-stroke texture. */
export function createPainterlyMaterial(look: PainterlyLook): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: PAINTERLY_VERTEX,
    fragmentShader: PAINTERLY_FRAGMENT,
    uniforms: {
      tInput: { value: null }, resolution: { value: new Vector2(1, 1) },
      warp: { value: look.warp }, strokes: { value: look.strokes }, strokeScale: { value: look.strokeScale },
    },
    defines: kuwaharaDefines(look.radius),
    depthTest: false,
    depthWrite: false,
  });
}

/** Sets the pass resolution and scales the Kuwahara radius with frame height so both viewports paint alike. */
export function sizePainterly(material: ShaderMaterial, look: PainterlyLook, width: number, height: number): void {
  material.uniforms['resolution']!.value.set(width, height);
  const defines = kuwaharaDefines(Math.max(1, Math.round((look.radius * height) / REFERENCE_HEIGHT)));
  if (defines['TAPS'] !== material.defines['TAPS'] || defines['STEP'] !== material.defines['STEP']) {
    material.defines = defines;
    material.needsUpdate = true;
  }
}
