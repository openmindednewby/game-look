import { type BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, type Matrix4, ShaderMaterial, type Texture, UniformsLib, UniformsUtils, Vector3 } from 'three';
import { HAZE_GLSL, type HazeUniforms } from './haze';

/** Light on sculpted models: one key light with a real shadow, a sky and a ground fill, a rim from the bright sky side and one moving lamp. */
export interface ModelLightLook {
  readonly key: string;
  readonly keyStrength: number;
  /** Direction from the scene to the key light, any length. */
  readonly keyDirection: readonly [number, number, number];
  readonly sky: string;
  readonly ground: string;
  readonly fill: number;
  readonly rim: string;
  readonly rimStrength: number;
  /** Colour left in fully covered corners, instead of black. */
  readonly deep: string;
  /** How strongly glowing paint shines (above 1 feeds bloom). */
  readonly glow: number;
  readonly lamp: string;
  readonly lampReach: number;
}

export interface ModelLight {
  readonly sun: DirectionalLight;
  readonly uniforms: Readonly<Record<string, { value: unknown }>>;
  /** Moves the shadow box and the lamp; centre is snapped to shadow texels so edges do not crawl. */
  follow(centre: Vector3, lamp: Vector3, lampStrength: number): void;
}

/** Size of the shadow box in metres and its map in pixels. */
export interface ShadowBox { readonly half: number; readonly depth: number; readonly pixels: number; readonly softness?: number }

/** Creates the key light and the uniforms every modelled material of a scene shares. Add `sun` and `sun.target` to the scene. */
export function createModelLight(look: ModelLightLook, box: ShadowBox): ModelLight {
  const sun = new DirectionalLight('#ffffff', 1);
  const toward = new Vector3(...look.keyDirection).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(box.pixels, box.pixels);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = box.softness ?? 2;
  Object.assign(sun.shadow.camera, { left: -box.half, right: box.half, top: box.half, bottom: -box.half, near: 1, far: box.depth });
  const uniforms = {
    uKey: { value: new Color(look.key).multiplyScalar(look.keyStrength) }, uKeyDir: { value: toward }, uSky: { value: new Color(look.sky).multiplyScalar(look.fill) },
    uGround: { value: new Color(look.ground).multiplyScalar(look.fill) }, uRim: { value: new Color(look.rim).multiplyScalar(look.rimStrength) }, uDeep: { value: new Color(look.deep) },
    uGlow: { value: look.glow }, uLamp: { value: new Vector3() }, uLampColor: { value: new Color() }, uLampReach: { value: look.lampReach }, uTime: { value: 0 }, uWind: { value: 0 },
  };
  const lampColor = new Color(look.lamp);
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), toward).normalize();
  const up = new Vector3().crossVectors(toward, right);
  const texel = (box.half * 2) / box.pixels;
  const snap = (v: number): number => Math.round(v / texel) * texel;
  return {
    sun, uniforms,
    follow(centre: Vector3, lamp: Vector3, lampStrength: number): void {
      sun.target.position.set(0, 0, 0).addScaledVector(right, snap(centre.dot(right))).addScaledVector(up, snap(centre.dot(up))).addScaledVector(toward, centre.dot(toward));
      sun.position.copy(sun.target.position).addScaledVector(toward, box.depth / 2);
      sun.target.updateMatrixWorld();
      uniforms.uLamp.value.copy(lamp);
      uniforms.uLampColor.value.copy(lampColor).multiplyScalar(lampStrength);
    },
  };
}

const VERTEX = `
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 paint; attribute vec2 glowGloss; attribute vec2 air;
uniform float uTime; uniform float uWind;
varying vec3 vPaint; varying vec4 vLook; varying vec3 vWorld; varying vec3 vN;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
    vec2 at = instanceMatrix[3].xz;
    float gust = sin(uTime * 1.7 + at.x * 0.35 + at.y * 0.22) + 0.4 * sin(uTime * 4.1 + at.x * 1.3);
    transformed.xz += air.y * uWind * gust * vec2(0.8, 0.45);
  #endif
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vec4 w = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
  vWorld = (modelMatrix * w).xyz;
  vN = inverseTransformDirection(transformedNormal, viewMatrix);
  vPaint = pow(paint.rgb, vec3(2.2));
  #ifdef USE_INSTANCING_COLOR
    vPaint *= instanceColor;
  #endif
  vLook = vec4(glowGloss, air.x, 0.0);
}`;

const FRAGMENT = `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uKey; uniform vec3 uKeyDir; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uRim; uniform vec3 uDeep; uniform float uGlow; uniform float uGlowShare;
uniform vec3 uLamp; uniform vec3 uLampColor; uniform float uLampReach; uniform float uHazeScale; uniform float uSelf; uniform float uRimShare;
#ifdef BRUSH
uniform sampler2D uBrush; uniform vec3 uBrushShape; uniform vec3 uBrushTint;
#endif
#ifdef THROUGH
uniform float uThrough;
#endif
varying vec3 vPaint; varying vec4 vLook; varying vec3 vWorld; varying vec3 vN;
${HAZE_GLSL}
void main() {
  vec3 ray = vWorld - cameraPosition; float d = length(ray); ray /= d;
  vec3 n = normalize(vN + vec3(0.0, 1e-4, 0.0)); float open = vLook.z; float gloss = vLook.y;
  vec3 paint = vPaint;
  #ifdef BRUSH
    vec2 side = abs(n.x) > abs(n.z) ? vWorld.zy : vWorld.xy; vec2 at = (n.y > 0.55 ? vWorld.xz : side) * uBrushShape.x;
    float stroke = (texture2D(uBrush, at).r * 0.6 + texture2D(uBrush, at.yx * 3.7).r * 0.4) * 2.0 - 1.0;
    paint *= 1.0 + stroke * uBrushShape.y; paint = mix(paint, uBrushTint * (0.4 + dot(paint, vec3(0.6))), max(-stroke, 0.0) * uBrushShape.z); gloss *= 1.0 + stroke * 0.8;
  #endif
  float facing = dot(n, uKeyDir);
  float lit = smoothstep(-0.12, 0.8, facing);
  #ifdef THROUGH
    lit = max(lit, uThrough * smoothstep(0.1, 0.9, -facing));
  #endif
  #ifdef USE_SHADOWMAP
    lit *= getShadowMask();
  #endif
  vec3 fill = mix(uGround, uSky, n.y * 0.5 + 0.5) * mix(uDeep, vec3(1.0), open);
  vec3 toLamp = uLamp - vWorld; float l2 = dot(toLamp, toLamp);
  vec3 lamp = uLampColor * max(dot(n, toLamp * inversesqrt(l2 + 0.01)) * 0.6 + 0.4, 0.0) / (1.0 + l2 / (uLampReach * uLampReach) * 4.0);
  lamp = mix(lamp, min(uLampColor, vec3(3.2)) * (0.1 + 0.04 * n.y), uSelf);
  vec3 c = paint * (uKey * lit * mix(0.45, 1.0, open) + fill + lamp);
  float graze = 1.0 - max(dot(n, -ray), 0.0);
  float edge = smoothstep(0.45, 0.95, graze) * (0.35 + 0.65 * max(dot(n, uSunDir) * 0.5 + 0.5, 0.0)) * (0.4 + 0.6 * max(n.y, 0.0));
  c += uRim * uRimShare * edge * open * (paint * 0.7 + 0.3);
  vec3 h = normalize(uKeyDir - ray);
  c += uKey * lit * gloss * gloss * 0.55 * pow(max(dot(n, h), 0.0), mix(10.0, 70.0, gloss));
  c = mix(c, paint * uGlow * uGlowShare, vLook.x * (0.72 + 0.28 * max(dot(n, -ray), 0.0)));
  c = mix(c, hazeColor(ray), hazeAmount(d) * uHazeScale);
  gl_FragColor = vec4(clamp(mistOver(c, ray, d, vWorld.y), 0.0, 32.0), 1.0);
}`;

export interface BrushLook { readonly map: Texture; readonly tilesPerMetre: number; readonly strength: number; readonly tint: string; readonly leanToTint: number }

/** Per-material settings: how much haze it takes, and self 1 for the thing that carries the lamp (it is lit evenly by its own light). */
export interface ModelledOptions { readonly haze?: number; readonly self?: number; /** Own colour for covered corners, for a warm body in a cold scene. */ readonly deep?: string;
  readonly brush?: BrushLook;
  readonly rimShare?: number;
  readonly glowShare?: number;
  readonly twoSidedWithLightThrough?: number;
}

/** Material for models baked by game-assets bake-models (painted vertex colour, glow, gloss, occlusion, sway); works on plain, instanced and skinned meshes. */
export function createModelledMaterial(light: ModelLight, haze: HazeUniforms, options: ModelledOptions = {}): ShaderMaterial {
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, lights: true, uniforms: UniformsUtils.merge([UniformsLib.lights]), defines: { ...(options.brush ? { BRUSH: '' } : {}), ...(options.twoSidedWithLightThrough === undefined ? {} : { THROUGH: '' }) } });
  Object.assign(material.uniforms, light.uniforms, haze, { uHazeScale: { value: options.haze ?? 1 }, uSelf: { value: options.self ?? 0 }, uRimShare: { value: options.rimShare ?? 1 }, uGlowShare: { value: options.glowShare ?? 1 } }, options.deep ? { uDeep: { value: new Color(options.deep) } } : {});
  if (options.brush) {Object.assign(material.uniforms, { uBrush: { value: options.brush.map }, uBrushShape: { value: new Vector3(options.brush.tilesPerMetre, options.brush.strength, options.brush.leanToTint) }, uBrushTint: { value: new Color(options.brush.tint) } });}
  if (options.twoSidedWithLightThrough !== undefined) {
    material.side = DoubleSide;
    material.uniforms['uThrough'] = { value: options.twoSidedWithLightThrough };
  }
  return material;
}

/** Renames the glTF attributes of a baked model to the names the modelled material reads; with a node matrix the packed positions are unpacked into metres. */
export function adoptModel(geometry: BufferGeometry, matrix?: Matrix4): BufferGeometry {
  const packed = geometry.getAttribute('position');
  if (matrix && packed) {
    const v = new Vector3();
    const metres = new Float32Array(packed.count * 3);
    for (let i = 0; i < packed.count; i++) {v.fromBufferAttribute(packed, i).applyMatrix4(matrix).toArray(metres, i * 3);}
    geometry.setAttribute('position', new Float32BufferAttribute(metres, 3));
    geometry.computeBoundingSphere();
  }
  for (const [from, to] of [['color', 'paint'], ['uv', 'glowGloss'], ['uv1', 'air']] as const) {
    const a = geometry.getAttribute(from);
    if (a) {
      geometry.setAttribute(to, a);
      geometry.deleteAttribute(from);
    }
  }
  return geometry;
}
