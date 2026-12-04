import { AdditiveBlending, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, type Texture, Vector3 } from 'three';
import type { CardLight } from './lit-card';
import { cardsInView } from '../path-math';
import { HAZE_GLSL, type HazeUniforms } from './haze';

const VERTEX = `
attribute vec3 iBase; attribute vec2 iSize; attribute vec4 iRect; attribute vec4 iMove; attribute vec3 iTone;
uniform vec3 uRight; uniform float uTime; uniform float uWind; uniform vec3 uAlong;
uniform float uFade; uniform float uNearFade;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vTone; varying float vHaze;
#ifdef AIR_AT_CORNERS
varying vec3 vAir;
#endif
${HAZE_GLSL}
void main() {
  vec2 q = vec2(position.x, position.y + 0.5);
  vUv = vec2(mix(iRect.x, iRect.z, iMove.x > 0.0 ? uv.x : 1.0 - uv.x), mix(iRect.y, iRect.w, uv.y));
  vec2 p = q * iSize;
  if (iMove.w != 0.0) { p.y -= iSize.y * 0.5; p = mat2(cos(iMove.w), sin(iMove.w), -sin(iMove.w), cos(iMove.w)) * p; p.y += iSize.y * 0.5; }
  p.x += q.y * q.y * iMove.y * (uWind + sin(uTime * 2.3 + iMove.z) + 0.4 * sin(uTime * 5.1 + iMove.z * 1.7));
  #ifdef LYING
  vec3 w = iBase + uRight * p.x + uAlong * (p.y - iSize.y * 0.5);
  #else
  vec3 w = iBase + uRight * p.x + vec3(0.0, p.y, 0.0);
  #endif
  float d = distance(w, cameraPosition); float near = dot(iBase - cameraPosition, uAlong);
  vWorld = w; vTone = vec3(iTone.xy, iTone.z * (1.0 - smoothstep(uFade * 0.82, uFade, d)) * (uNearFade > 0.0 ? smoothstep(uNearFade * 0.45, uNearFade, near) : 1.0));
  vHaze = clamp(hazeAmount(d) * iTone.y, 0.0, 1.0);
  #ifdef AIR_AT_CORNERS
  vAir = hazeColor(normalize(w - cameraPosition));
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uMap; uniform vec3 uLight; uniform vec3 uLightColor; uniform vec2 uStretch; uniform float uGain; uniform float uRadius; uniform float uGlow; uniform vec3 uTint; uniform float uNear;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vTone; varying float vHaze;
#ifdef AIR_AT_CORNERS
varying vec3 vAir;
#else
${HAZE_GLSL}
#endif
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vTone.z;
  if (a < 0.01) discard;
  vec3 ray = vWorld - cameraPosition;
  float d = length(ray);
  vec3 c = t.rgb * vTone.x * uTint;
  #ifdef NEAR_SHADE
  c *= mix(uNear, 1.0, smoothstep(5.0, 45.0, d));
  #endif
  #ifdef LIT
  vec3 away = (vWorld - uLight) / vec3(uStretch.x, uStretch.y, uStretch.x);
  float k = 1.0 / (1.0 + dot(away, away) / (uRadius * uRadius));
  c += (t.rgb + 0.01) * uLightColor * uGain * k * k;
  #endif
  float h = vHaze;
  #ifdef ADDITIVE
  gl_FragColor = vec4(c * uGlow, a * (1.0 - h));
  #elif defined(LYING)
  gl_FragColor = vec4(c, a * (1.0 - h));
  #elif defined(AIR_AT_CORNERS)
  gl_FragColor = vec4(mix(c, vAir, h), a);
  #else
  gl_FragColor = vec4(mix(c, hazeColor(ray / d), h), a);
  #endif
}`;

/** A frame of the atlas in 0..1 texture space (u0, v0 is the bottom left). */
export type CardRect = readonly [u0: number, v0: number, u1: number, v1: number];

export interface PathCard {
  readonly rect: CardRect;
  /** Where the bottom middle of the card stands. */
  base: Vector3;
  readonly width: number;
  readonly height: number;
  readonly flip?: boolean;
  /** World units the top moves in the wind. */
  readonly sway?: number;
  /** Turn in the card's own plane, radians. */
  turn?: number;
  readonly brightness?: number;
  /** Share of the normal haze this card takes (under 1 keeps a landmark clear). */
  readonly haze?: number;
  opacity?: number;
}

export interface PathCardsLook {
  readonly map: Texture;
  readonly haze: HazeUniforms;
  readonly light: CardLight;
  readonly gain?: number;
  readonly radius?: number;
  readonly wind?: number;
  /** Distance at which a card is fully gone; it fades in over the last fifth, so nothing pops. */
  readonly fade: number;
  readonly additive?: boolean;
  readonly glow?: number;
  readonly tint?: string;
  /** Brightness of the closest cards (1 is no change); they frame the view and lighten with distance. */
  readonly nearShade?: number;
  /** Depth in front of the eye inside which a card melts away, so nothing fills the view or is cut by it. */
  readonly nearFade?: number;
  /** Lays the cards flat on the ground around their base (shadows, decals). */
  readonly lying?: boolean;
  /** Takes the colour of the air at the corners of a card instead of at every pixel: cheaper, right for small or soft cards. */
  readonly airAtCorners?: boolean;
}

export interface PathCards {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** Faces every card to the camera, sorts them far to near and drops those behind it; returns how many are drawn. */
  update(cards: readonly PathCard[], eye: Vector3, forward: Vector3, time: number): number;
}

const SLOTS = { iBase: 3, iSize: 2, iRect: 4, iMove: 4, iTone: 3 } as const;

/** Any number of upright painted cards from one atlas in one draw call, hazed by distance and lit by the moving light. */
export function createPathCards(look: PathCardsLook, capacity: number): PathCards {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(plane.getIndex());
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const slot = Object.fromEntries(Object.entries(SLOTS).map(([name, size]) => {
    const a = new InstancedBufferAttribute(new Float32Array(capacity * size), size);
    geometry.setAttribute(name, a);
    return [name, a];
  })) as Record<keyof typeof SLOTS, InstancedBufferAttribute>;
  const right = new Vector3(1, 0, 0);
  const along = new Vector3(0, 0, -1);
  const time = { value: 0 };
  const material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide,
    blending: look.additive ? AdditiveBlending : NormalBlending, defines: { ...(look.additive ? { ADDITIVE: '' } : {}), ...(look.lying ? { LYING: '' } : {}), ...(look.gain ? { LIT: '' } : {}), ...((look.nearShade ?? 1) === 1 ? {} : { NEAR_SHADE: '' }), ...(look.airAtCorners ? { AIR_AT_CORNERS: '' } : {}) },
    uniforms: {
      ...look.haze, uMap: { value: look.map }, uLight: look.light.position, uLightColor: look.light.color, uStretch: look.light.stretch,
      uGain: { value: look.gain ?? 0 }, uRadius: { value: look.radius ?? 1 }, uRight: { value: right }, uAlong: { value: along }, uTint: { value: new Color(look.tint ?? '#ffffff') }, uTime: time, uWind: { value: look.wind ?? 0 }, uFade: { value: look.fade }, uNear: { value: look.nearShade ?? 1 }, uNearFade: { value: look.nearFade ?? 0 }, uGlow: { value: look.glow ?? 1 },
    },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(cards, eye, forward, t): number {
      right.set(-forward.z, 0, forward.x).normalize();
      along.set(forward.x, 0, forward.z).normalize();
      time.value = t;
      const seen = cardsInView(cards, { eye, forward, fade: look.fade, capacity });
      seen.forEach((c, i) => {
        slot.iBase.setXYZ(i, c.base.x, c.base.y, c.base.z);
        slot.iSize.setXY(i, c.width, c.height);
        slot.iRect.setXYZW(i, ...c.rect);
        slot.iMove.setXYZW(i, c.flip ? -1 : 1, c.sway ?? 0, c.base.x * 0.7 + c.base.z * 0.31, c.turn ?? 0);
        slot.iTone.setXYZ(i, c.brightness ?? 1, c.haze ?? 1, c.opacity ?? 1);
      });
      Object.values(slot).forEach((a) => {a.needsUpdate = true;});
      geometry.instanceCount = seen.length;
      return seen.length;
    },
  };
}
