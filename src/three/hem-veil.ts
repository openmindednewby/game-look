import { Color, CustomBlending, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4 } from 'three';
import type { Veil } from './veil';

const VERTEX = `
attribute vec2 aUv; attribute float aHalf; varying vec3 vAt;
void main() { vAt = vec3(aUv.x, aUv.y * aHalf, aHalf); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAGMENT = `
uniform vec3 uCloth; uniform vec3 uHem; uniform vec3 uAir; uniform vec4 uLook; uniform float uTime; uniform float uSolid; uniform float uBody; uniform float uShown; uniform float uFadeIn;
varying vec3 vAt;
float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float u = vAt.x * uShown; float v = clamp(vAt.y / (abs(vAt.z) < 1e-6 ? 1e-6 : vAt.z), -1.0, 1.0);
  if (uSolid > 0.5) { gl_FragColor = vec4(1.0); return; }
  float a = abs(v); float px = fwidth(v); float at = 1.0 - uLook.y; float wide = max(uLook.x, px * 0.9);
  float hem = 1.0 - smoothstep(wide * 0.5, wide, abs(a - at)); float outside = smoothstep(at, 1.0, a); float air = step(at, a) * (1.0 - outside) * (1.0 - outside);
  float cloth = smoothstep(at + px, at - px, a) * smoothstep(1.0, 0.55, u) * uBody;
  float fold = 0.5 + 0.5 * sin(v * 7.0 + 1.6 * sin(u * 9.0 - uTime * 3.0)); float bend = v + 0.16 * sin(u * 8.0 - uTime * 2.6); float thread = 0.0;
  for (float i = 0.0; i < 3.0; i += 1.0) { float x = (bend - (i - 1.0) * 0.36) / max(0.035, px); thread += exp(-x * x) * smoothstep(1.0, 0.3, u + 0.12 * i) * smoothstep(0.05, 0.3, u); }
  vec2 q = vec2(u * 46.0 + uTime * 5.0, v * 4.0 + 8.0); float k = cell(floor(q)); float star = step(0.8, k) * smoothstep(0.4, 0.1, length(fract(q) - 0.5)) * step(a, at);
  float lasts = smoothstep(1.0, 0.7, u); vec3 c = uCloth * (0.5 + 0.9 * fold) * cloth + uHem * (hem + thread * uLook.z + star * uLook.w) * lasts + uAir * air * lasts * 0.6;
  gl_FragColor = vec4(c, max(cloth, hem * lasts)) * smoothstep(0.0, max(uFadeIn, 1e-4), vAt.x);
}`;

/** Dark cloth between two burning hems. `hemWidth` and `airWidth` are shares of the half width. */
export interface HemLook { readonly cloth: string; readonly hem: string; readonly hemStrength: number; readonly air: string; readonly airStrength: number; readonly hemWidth: number; readonly airWidth: number; readonly threads: number; readonly stars: number }

/** Gives a veil the look of dark cloth with lit hems; it is written and timed as before. */
export function hemVeil(veil: Veil, look: HemLook): Veil {
  const { uTime, uSolid, uBody, uShown, uFadeIn } = veil.mesh.material.uniforms;
  veil.mesh.material.dispose();
  veil.mesh.material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { ...(uTime && uSolid && uBody && uShown && uFadeIn ? { uTime, uSolid, uBody, uShown, uFadeIn } : {}), uCloth: { value: new Color(look.cloth) }, uHem: { value: new Color(look.hem).multiplyScalar(look.hemStrength) }, uAir: { value: new Color(look.air).multiplyScalar(look.airStrength) }, uLook: { value: new Vector4(look.hemWidth, look.airWidth, look.threads, look.stars) } },
  });
  return veil;
}
