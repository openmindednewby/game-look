import { Color, ShaderMaterial, Vector3 } from 'three';

const VERTEX = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute vec4 paint; attribute vec2 glowGloss;
varying vec3 vPaint; varying float vGlow; varying vec3 vWorld; varying vec3 vN; varying vec3 vRest;
void main() {
  vRest = position;
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vN = inverseTransformDirection(transformedNormal, viewMatrix); vPaint = pow(paint.rgb, vec3(2.2)); vGlow = glowGloss.x;
}`;

const FRAGMENT = `
uniform vec3 uBody; uniform vec3 uSheen; uniform vec3 uHot; uniform vec3 uWarm; uniform vec3 uLine; uniform vec3 uStars; uniform float uGlow; uniform float uFlare; uniform float uTime; uniform float uPixels;
varying vec3 vPaint; varying float vGlow; varying vec3 vWorld; varying vec3 vN; varying vec3 vRest;
float cell(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 ray = vWorld - cameraPosition; float d = length(ray); ray /= d; vec3 n = normalize(vN); float facing = abs(dot(n, ray));
  float flat2 = facing * facing; float toEdge = flat2 / max(fwidth(flat2), 1e-5); float wide = max(uLine.x, uLine.y * uPixels / d);
  float round1 = smoothstep(0.5, 0.2, flat2); float line = (1.0 - smoothstep(wide * 0.55, wide, toEdge)) * round1;
  float hem = smoothstep(0.3, 0.6, dot(vPaint, vec3(0.3, 0.6, 0.1))) * (1.0 - vGlow);
  vec3 c = uBody + uSheen * (pow(1.0 - facing, 2.0) * (0.45 + 0.55 * n.y) + 0.12 * max(n.y, 0.0));
  vec3 q = vRest * uStars.x; vec3 id = floor(q); vec3 off = fract(q) - 0.5; float k = cell(id); float seen = smoothstep(0.5, 0.2, fwidth(q.x) + fwidth(q.y) + fwidth(q.z));
  c += uHot * uStars.y * step(1.0 - uStars.z, k) * smoothstep(0.34, 0.08, length(off)) * seen * (0.5 + 0.5 * sin(uTime * (2.0 + 5.0 * k) + k * 90.0));
  c += uWarm * exp(-toEdge / (wide * 1.6)) * round1 * uFlare * 0.7;
  c = mix(c, uHot * uFlare, max(line, hem));
  c = mix(c, vPaint * uGlow * (0.45 + 0.75 * facing) * (0.7 + 0.3 * n.y) * mix(1.0, uFlare, 0.5), vGlow);
  gl_FragColor = vec4(clamp(c, 0.0, 32.0), 1.0);
}`;

/** A body of darkness: the only light on it is a burning line along its outline, as wide as `lineMetres` but never thinner than `linePixels`. */
export interface EdgeLitLook {
  readonly body: string;
  /** Faint light of the sky that lets the dark keep its form. */
  readonly sheen: string; readonly sheenStrength: number;
  readonly hot: string; readonly hotStrength: number;
  readonly warm: string; readonly warmStrength: number;
  readonly lineMetres: number; readonly linePixels: number;
  /** How strongly glowing paint shines. */
  readonly glow: number;
  readonly stars?: { readonly perMetre: number; readonly strength: number; readonly share: number };
}

export interface EdgeLit { readonly material: ShaderMaterial; /** `flare` 1 is calm; `pixelsPerMetre` is what one metre covers at a distance of one metre. */ set(time: number, flare: number, pixelsPerMetre: number): void }

/** Material for a skinned or shaped model of game-assets bake-models that is dark inside and lit at its edge; pale paint is a lit hem, glowing paint shines as it is. */
export function createEdgeLitMaterial(look: EdgeLitLook): EdgeLit {
  const [time, flare, pixels] = [{ value: 0 }, { value: 1 }, { value: 800 }];
  const material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: {
      uBody: { value: new Color(look.body) }, uSheen: { value: new Color(look.sheen).multiplyScalar(look.sheenStrength) }, uHot: { value: new Color(look.hot).multiplyScalar(look.hotStrength) }, uWarm: { value: new Color(look.warm).multiplyScalar(look.warmStrength) },
      uLine: { value: new Vector3(look.linePixels, look.lineMetres, 0) }, uStars: { value: new Vector3(look.stars?.perMetre ?? 1, look.stars?.strength ?? 0, look.stars?.share ?? 0) }, uGlow: { value: look.glow }, uFlare: flare, uTime: time, uPixels: pixels,
    },
  });
  return { material, set(t, f, p): void { time.value = t; flare.value = f; pixels.value = p; } };
}
