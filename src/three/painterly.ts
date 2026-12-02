import { ShaderMaterial, Vector2 } from 'three';
import type { PainterlyLook } from '../types';

const REFERENCE_HEIGHT = 800;

const PAINTERLY_VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PAINTERLY_FRAGMENT = `
uniform sampler2D tInput;
uniform vec2 resolution;
uniform float radius;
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
  vec3 m0 = vec3(0.0); vec3 m1 = vec3(0.0); vec3 m2 = vec3(0.0); vec3 m3 = vec3(0.0);
  vec3 s0 = vec3(0.0); vec3 s1 = vec3(0.0); vec3 s2 = vec3(0.0); vec3 s3 = vec3(0.0);
  for (int j = -6; j <= 6; j++) {
    for (int i = -6; i <= 6; i++) {
      float fi = float(i);
      float fj = float(j);
      if (abs(fi) > radius || abs(fj) > radius) continue;
      vec3 c = min(texture2D(tInput, uv + vec2(fi, fj) * texel).rgb, vec3(4.0));
      if (fi <= 0.0 && fj <= 0.0) { m0 += c; s0 += c * c; }
      if (fi >= 0.0 && fj <= 0.0) { m1 += c; s1 += c * c; }
      if (fi <= 0.0 && fj >= 0.0) { m2 += c; s2 += c * c; }
      if (fi >= 0.0 && fj >= 0.0) { m3 += c; s3 += c * c; }
    }
  }
  float n = (floor(radius) + 1.0) * (floor(radius) + 1.0);
  m0 /= n; m1 /= n; m2 /= n; m3 /= n;
  float v0 = dot(s0 / n - m0 * m0, vec3(1.0));
  float v1 = dot(s1 / n - m1 * m1, vec3(1.0));
  float v2 = dot(s2 / n - m2 * m2, vec3(1.0));
  float v3 = dot(s3 / n - m3 * m3, vec3(1.0));
  vec3 col = m0; float best = v0;
  if (v1 < best) { best = v1; col = m1; }
  if (v2 < best) { best = v2; col = m2; }
  if (v3 < best) { col = m3; }
  vec3 raw = texture2D(tInput, uv).rgb;
  col += max(raw - vec3(4.0), vec3(0.0));
  float ang = vn(p * 3.0) * 6.2832;
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 q = rot * p * strokeScale;
  float streak = vn(vec2(q.x * 0.22, q.y)) * 0.7 + vn(vec2(q.x * 0.5, q.y * 2.1) + 5.3) * 0.3;
  col *= 1.0 + strokes * (streak - 0.5) * 2.0;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Painterly full-screen pass: hand-drawn edge wobble, Kuwahara paint patches, directional brush-stroke texture. */
export function createPainterlyMaterial(look: PainterlyLook): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: PAINTERLY_VERTEX,
    fragmentShader: PAINTERLY_FRAGMENT,
    uniforms: {
      tInput: { value: null }, resolution: { value: new Vector2(1, 1) }, radius: { value: look.radius },
      warp: { value: look.warp }, strokes: { value: look.strokes }, strokeScale: { value: look.strokeScale },
    },
    depthTest: false,
    depthWrite: false,
  });
}

/** Sets the pass resolution and scales the Kuwahara radius with frame height so both viewports paint alike. */
export function sizePainterly(material: ShaderMaterial, look: PainterlyLook, width: number, height: number): void {
  material.uniforms['resolution']!.value.set(width, height);
  material.uniforms['radius']!.value = Math.max(1, Math.round((look.radius * height) / REFERENCE_HEIGHT));
}
