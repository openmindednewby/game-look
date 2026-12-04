import { type BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, type Matrix4, ShaderMaterial, type Texture, UniformsLib, UniformsUtils, Vector3, Vector4 } from 'three';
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
  /** Bends swaying models away from something rushing past at `at` along `forward`; strength 0 is calm air. */
  wake(at: Vector3, forward: Vector3, strength: number): void;
}

/** Size of the shadow box in metres and its map in pixels. */
export interface ShadowBox { readonly half: number; readonly depth: number; readonly pixels: number; readonly softness?: number;
  readonly wake?: { readonly ahead: number; readonly behind: number; readonly reach: number } }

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
    uWakeAt: { value: new Vector4(0, 0, 0, 0) }, uWakeShape: { value: new Vector3(box.wake?.ahead ?? 4, box.wake?.behind ?? 10, box.wake?.reach ?? 7) }, uWakePower: { value: 0 },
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
    wake(at: Vector3, forward: Vector3, strength: number): void {
      const l = Math.hypot(forward.x, forward.z) || 1;
      uniforms.uWakeAt.value.set(at.x, at.z, forward.x / l, forward.z / l);
      uniforms.uWakePower.value = strength;
    },
  };
}

const VERTEX = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 paint; attribute vec2 glowGloss; attribute vec2 air;
uniform float uTime; uniform float uWind; uniform vec4 uWakeAt; uniform vec3 uWakeShape; uniform float uWakePower;
varying vec3 vPaint; varying vec4 vLook; varying vec3 vWorld; varying vec3 vN;
#ifdef CRACKS
varying vec3 vRest; varying vec3 vRestN;
#endif
void main() {
  #include <beginnormal_vertex>
  #ifdef CRACKS
    vRest = position; vRestN = normal;
  #endif
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
    vec2 at = instanceMatrix[3].xz;
    float gust = sin(uTime * 1.7 + at.x * 0.35 + at.y * 0.22) + 0.4 * sin(uTime * 4.1 + at.x * 1.3);
    transformed.xz += air.y * uWind * gust * vec2(0.8, 0.45);
    if (uWakePower > 0.0) {
      vec2 rel = at - uWakeAt.xy; float ahead = dot(rel, uWakeAt.zw); vec2 off = rel - uWakeAt.zw * ahead; float side = length(off);
      float push = uWakePower * air.y * smoothstep(uWakeShape.z, 0.3 * uWakeShape.z, side) * (ahead > 0.0 ? smoothstep(uWakeShape.x, 0.0, ahead) : exp(ahead / uWakeShape.y));
      vec2 lean = (off / max(side, 0.1) * 0.75 + uWakeAt.zw * 0.55) * (1.0 + 0.25 * sin(uTime * 24.0 + at.x * 3.1 + at.y * 2.3));
      transformed += vec3(lean.x, -0.4, lean.y) * push * mat3(instanceMatrix) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
    }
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
  #if defined(CRACKS) && CRACKS == 1
    vRest = vWorld; vRestN = vN;
  #endif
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
#ifdef GLOW_NEAR
uniform vec3 uGlowNear;
#endif
#ifdef CORE
uniform vec4 uCore[CORE]; uniform vec3 uCoreHot; uniform vec3 uCoreMiddle; uniform vec3 uCoreOuter; uniform float uCoreDetail;
#endif
#ifdef CRACKS
uniform sampler2D uCracks; uniform vec4 uCrackShape; uniform vec3 uCrackHot; uniform vec3 uCrackWarm; uniform float uCrackPower; uniform float uCrackCrust; varying vec3 vRest; varying vec3 vRestN;
#endif
#if defined(CRYSTAL) || defined(FACETS)
vec3 split(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
#endif
#ifdef CRYSTAL
uniform vec3 uGemHigh; uniform vec3 uGemLow; uniform vec3 uGemDeep; uniform vec3 uGemLine; uniform vec4 uGemShape; uniform vec3 uGemInside;
#endif
#ifdef FACETS
uniform sampler2D uFacets; uniform vec4 uFacetShape; uniform vec4 uFacetLight; uniform vec3 uFacetLine;
#endif
#ifdef SPRINKLE
uniform sampler2D uSprinkle; uniform vec3 uSprinkleShape; uniform vec3 uPetalA; uniform vec3 uPetalB; uniform vec3 uBlade;
#endif
varying vec3 vPaint; varying vec4 vLook; varying vec3 vWorld; varying vec3 vN;
${HAZE_GLSL}
void main() {
  vec3 ray = vWorld - cameraPosition; float d = length(ray); ray /= d;
  vec3 n = normalize(vN + vec3(0.0, 1e-4, 0.0)); float open = vLook.z; float gloss = vLook.y;
  vec3 paint = vPaint;
  #ifdef CRYSTAL
    float border = 1.0 - gloss; float toLine = border / max(fwidth(gloss), 1e-5); gloss = 0.0;
  #endif
  #ifdef FACETS
    vec4 net = texture2D(uFacets, vWorld.xz * uFacetShape.x); float chip = fract(net.b * 7.31); float clear = smoothstep(70.0, 14.0, d); paint *= 1.0 + (net.b - 0.5) * uFacetShape.y * (0.25 + 0.75 * clear) + (net.a - 0.5) * 0.2 * clear;
    n = normalize(n + vec3(net.b - 0.5, 0.0, chip - 0.5) * 0.5 * uFacetShape.z * clear); paint = mix(paint, uFacetLine, (1.0 - smoothstep(0.015, 0.06, net.r)) * uFacetShape.w);
  #endif
  #ifdef BRUSH
    vec2 side = abs(n.x) > abs(n.z) ? vWorld.zy : vWorld.xy; vec2 at = (n.y > 0.55 ? vWorld.xz : side) * uBrushShape.x;
    
    #ifdef SPRINKLE
    float stroke = texture2D(uBrush, at).r * 2.0 - 1.0;
    #else
    float stroke = (texture2D(uBrush, at).r * 0.6 + texture2D(uBrush, at.yx * 3.7).r * 0.4) * 2.0 - 1.0;
    #endif
   
    paint *= 1.0 + stroke * uBrushShape.y; paint = mix(paint, uBrushTint * (0.4 + dot(paint, vec3(0.6))), max(-stroke, 0.0) * uBrushShape.z); gloss *= 1.0 + stroke * 0.8;
  #endif
  #ifdef SPRINKLE
    vec4 bed = texture2D(uSprinkle, vWorld.xz * uSprinkleShape.x, -0.8); paint = mix(paint, uBlade * (0.5 + bed.a), bed.b * uSprinkleShape.z);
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
  #ifdef CRYSTAL
    vec3 bent = refract(ray, n, 0.7); vec3 at1 = vWorld * uGemInside.x; float p1 = fract(dot(bent, vec3(1.9, 1.1, -1.6)) + dot(at1, vec3(0.37, 0.11, 0.29))); float p2 = fract(dot(bent, vec3(-1.3, 2.3, 1.2)) - dot(at1, vec3(0.21, 0.17, -0.33)));
    float plane = smoothstep(0.46, 0.54, p1) * smoothstep(1.0, 0.94, p1); float plane2 = smoothstep(0.6, 0.66, p2) * smoothstep(1.0, 0.95, p2); float sliver = smoothstep(0.36, 0.45, p1) * smoothstep(0.54, 0.47, p1);
    c *= mix(1.0, 0.62 + 0.62 * plane + 0.5 * plane2, uGemInside.y); c += split(p2 * 0.9) * sliver * uGemInside.z * (0.3 + 0.7 * open);
    float behind = 0.35 + 0.65 * pow(max(dot(ray, uKeyDir) * 0.5 + 0.5, 0.0), 3.0); c += paint * vLook.x * uGemShape.y * behind;
  #endif
  float graze = 1.0 - max(dot(n, -ray), 0.0);
  #ifdef CRYSTAL
    vec3 back = reflect(ray, n); vec3 sky = mix(uGemLow, uGemHigh, smoothstep(0.05, 0.75, back.y)); sky = mix(uGemDeep, sky, smoothstep(-0.25, 0.06, back.y)); sky += uKey * (smoothstep(0.93, 0.97, dot(back, uKeyDir)) * 1.6 + 0.35 * smoothstep(0.02, 0.0, abs(back.y - 0.32 - 0.2 * back.x) - 0.04));
    c = mix(c, sky * mix(0.5, 1.0, open), clamp(uGemShape.z + (1.0 - uGemShape.z) * pow(graze, 3.0), 0.0, 0.9) * uGemShape.w);
    float wide = clamp(uGemShape.x * 640.0 / d, 1.1, 7.0); c = mix(c, uGemLine * (0.55 + 0.6 * max(facing * 0.5 + 0.5, lit)), (1.0 - smoothstep(wide * 0.45, wide, toLine)) * smoothstep(0.0, 0.02, 1.0 - border) * (0.35 + 0.6 * smoothstep(90.0, 10.0, d)) * smoothstep(3.0, 16.0, toLine / max(border, 1e-3)));
  #endif
  float edge = smoothstep(0.45, 0.95, graze) * (0.35 + 0.65 * max(dot(n, uSunDir) * 0.5 + 0.5, 0.0)) * (0.4 + 0.6 * max(n.y, 0.0));
  c += uRim * uRimShare * edge * open * (paint * 0.7 + 0.3);
  vec3 h = normalize(uKeyDir - ray);
  c += uKey * lit * gloss * gloss * 0.55 * pow(max(dot(n, h), 0.0), mix(10.0, 70.0, gloss));
  #ifdef FACETS
    c += uKey * lit * uFacetLight.x * smoothstep(0.965, 0.995, dot(n, h)) * smoothstep(0.02, 0.1, net.r);
    vec4 wider = texture2D(uFacets, vWorld.xz * uFacetShape.x * uFacetLight.w + 0.37); float caught = smoothstep(0.66, 0.7, wider.b) * smoothstep(0.02, 0.12, wider.r) * (0.4 + 0.6 * net.b);
    vec3 hue = split(dot(vWorld.xz, vec2(0.83, 0.55)) * uFacetLight.z); c = mix(c, c * (0.45 + 0.95 * hue) + hue * 0.06, caught * uFacetLight.y);
  #endif
  float awake = 1.0;
  #ifdef GLOW_NEAR
    awake = mix(uGlowNear.x, uGlowNear.y, exp(-dot(toLamp.xz, toLamp.xz) / (uGlowNear.z * uGlowNear.z)));
  #endif
  #ifndef CRYSTAL
  c = mix(c, paint * uGlow * uGlowShare * max(awake, 1.0), vLook.x * min(awake, 1.0) * (0.72 + 0.28 * max(dot(n, -ray), 0.0)));
  #endif
  #ifdef CRACKS
    vec3 rn = abs(vRestN); vec2 where = (rn.y > rn.x && rn.y > rn.z ? vRest.xz : (rn.x > rn.z ? vRest.zy : vRest.xy)) * uCrackShape.x; vec4 net = texture2D(uCracks, where);
    float near = min(net.r, net.g * 1.7 + 0.06) + (net.a - 0.5) * 0.05; float live = smoothstep(1.0 - uCrackShape.z, 1.12 - uCrackShape.z, net.b + 0.12 * (uCrackPower - 1.0)); float wide = uCrackShape.y * (0.35 + 0.65 * live) * (0.6 + 0.4 * uCrackPower);
    float gap = 1.0 - smoothstep(wide * 0.45, wide, near); float heart = 1.0 - smoothstep(0.0, wide * 0.6, near); float fire = live * uCrackPower * awake;
    float crust = 1.0 - vLook.x; c *= 1.0 - uCrackCrust * vLook.x * smoothstep(0.1, 0.45, net.g + 0.3 * (net.a - 0.5)); gap *= crust; heart *= crust; fire *= 0.3 + 0.7 * crust; c *= 1.0 - 0.75 * gap; c += uCrackWarm * fire * (gap + uCrackShape.w * exp(-near * near / (wide * wide * 6.0))); c += uCrackHot * fire * heart;
  #endif
  #ifdef CORE
    float dim = 1.0;
    for (int i = 0; i < CORE - 1; i++) {
      vec3 from = cross(uCore[i].xyz - cameraPosition, ray); vec3 step = cross(uCore[i + 1].xyz - cameraPosition, ray) - from; float k = clamp(-dot(from, step) / (dot(step, step) + 1e-6), 0.0, 1.0);
      vec3 miss = from + step * k; float wide = mix(uCore[i].w, uCore[i + 1].w, k); dim = min(dim, 1.0 - exp(-dot(miss, miss) / (wide * wide)));
    }
    float deep = 1.0 - dim; vec3 veined = mix(vec3(1.0), paint * paint, uCoreDetail);
    c = mix(c * uCoreOuter, uCoreMiddle * veined, smoothstep(0.08, 0.5, deep)); c = mix(c, uCoreHot * mix(vec3(1.0), veined, 0.8), smoothstep(0.55, 1.0, deep));
  #endif
  #ifdef SPRINKLE
    c = mix(c, mix(uPetalA, uPetalB, bed.g) * uSprinkleShape.y, bed.r);
  #endif
  c = mix(c, hazeColor(ray), hazeAmount(d) * uHazeScale);
  gl_FragColor = vec4(clamp(mistOver(c, ray, d, vWorld.y), 0.0, 32.0), 1.0);
}`;

export interface SprinkleLook { readonly map: Texture; readonly tilesPerMetre: number; readonly petals: readonly [string, string]; readonly glow: number; readonly blade: string; readonly bladeShare: number }

/** Light inside a body: one glowing line through 2 or more points, seen through the surface. */
export interface CoreLook { readonly points: number; readonly hot: string; readonly hotStrength: number; readonly middle: string; readonly middleStrength: number; readonly outer: string; readonly detail: number }

export interface BrushLook { readonly map: Texture; readonly tilesPerMetre: number; readonly strength: number; readonly tint: string; readonly leanToTint: number }

/** Cracks over a surface, a `live` share of them on fire; `space` is `model` for things that move or bend. */
export interface CrackLook { readonly map: Texture; readonly tilesPerMetre: number; readonly width: number; readonly live: number; readonly halo: number; readonly hot: string; readonly hotStrength: number; readonly warm: string; readonly warmStrength: number; readonly space: 'world' | 'model'; readonly crustOnGlow?: number }

export interface CrystalLook {
  readonly high: string; readonly low: string; readonly deep: string;
  readonly line: string; readonly lineStrength: number; readonly lineWidth: number;
  readonly through: number;
  readonly mirror: number; readonly mirrorShare: number;
  readonly planesPerMetre: number; readonly planes: number; readonly split: number;
}

export interface FacetLook { readonly map: Texture; readonly tilesPerMetre: number; readonly tone: number; readonly tilt: number; readonly line: string; readonly lineShare: number; readonly glint: number; readonly split: number; readonly splitPerMetre: number; readonly patchScale: number }

/** Per-material settings: how much haze it takes, and self 1 for the thing that carries the lamp (it is lit evenly by its own light). */
export interface ModelledOptions { readonly haze?: number; readonly self?: number; /** Own colour for covered corners, for a warm body in a cold scene. */ readonly deep?: string;
  readonly brush?: BrushLook;
  readonly rimShare?: number;
  readonly glowShare?: number;
  readonly glowNearLamp?: { readonly far: number; readonly near: number; readonly reach: number };
  readonly sprinkle?: SprinkleLook;
  readonly core?: CoreLook;
  readonly cracks?: CrackLook;
  readonly crystal?: CrystalLook;
  readonly facets?: FacetLook;
  readonly twoSidedWithLightThrough?: number;
}

/** Material for models baked by game-assets bake-models (painted vertex colour, glow, gloss, occlusion, sway); works on plain, instanced and skinned meshes. */
export function createModelledMaterial(light: ModelLight, haze: HazeUniforms, options: ModelledOptions = {}): ShaderMaterial {
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, lights: true, uniforms: UniformsUtils.merge([UniformsLib.lights]), defines: { ...(options.brush ? { BRUSH: '' } : {}), ...(options.glowNearLamp ? { GLOW_NEAR: '' } : {}), ...(options.sprinkle ? { SPRINKLE: '' } : {}), ...(options.cracks ? { CRACKS: options.cracks.space === 'world' ? 1 : 2 } : {}), ...(options.core ? { CORE: options.core.points } : {}), ...(options.crystal ? { CRYSTAL: '' } : {}), ...(options.facets ? { FACETS: '' } : {}), ...(options.twoSidedWithLightThrough === undefined ? {} : { THROUGH: '' }) } });
  Object.assign(material.uniforms, light.uniforms, haze, { uHazeScale: { value: options.haze ?? 1 }, uSelf: { value: options.self ?? 0 }, uRimShare: { value: options.rimShare ?? 1 }, uGlowShare: { value: options.glowShare ?? 1 } }, options.deep ? { uDeep: { value: new Color(options.deep) } } : {});
  if (options.brush) {Object.assign(material.uniforms, { uBrush: { value: options.brush.map }, uBrushShape: { value: new Vector3(options.brush.tilesPerMetre, options.brush.strength, options.brush.leanToTint) }, uBrushTint: { value: new Color(options.brush.tint) } });}
  if (options.glowNearLamp) {material.uniforms['uGlowNear'] = { value: new Vector3(options.glowNearLamp.far, options.glowNearLamp.near, options.glowNearLamp.reach) };}
  if (options.sprinkle) {
    const { map, tilesPerMetre, petals, glow, blade, bladeShare } = options.sprinkle;
    Object.assign(material.uniforms, { uSprinkle: { value: map }, uSprinkleShape: { value: new Vector3(tilesPerMetre, glow, bladeShare) }, uPetalA: { value: new Color(petals[0]) }, uPetalB: { value: new Color(petals[1]) }, uBlade: { value: new Color(blade) } });
  }
  if (options.cracks) {
    const { map, tilesPerMetre, width, live, halo, hot, hotStrength, warm, warmStrength } = options.cracks;
    Object.assign(material.uniforms, { uCracks: { value: map }, uCrackShape: { value: new Vector4(tilesPerMetre, width, live, halo) }, uCrackHot: { value: new Color(hot).multiplyScalar(hotStrength) }, uCrackWarm: { value: new Color(warm).multiplyScalar(warmStrength) }, uCrackPower: { value: 1 }, uCrackCrust: { value: options.cracks.crustOnGlow ?? 0 } });
  }
  if (options.crystal) {
    const g = options.crystal;
    Object.assign(material.uniforms, { uGemHigh: { value: new Color(g.high) }, uGemLow: { value: new Color(g.low) }, uGemDeep: { value: new Color(g.deep) }, uGemLine: { value: new Color(g.line).multiplyScalar(g.lineStrength) }, uGemShape: { value: new Vector4(g.lineWidth, g.through, g.mirror, g.mirrorShare) }, uGemInside: { value: new Vector3(g.planesPerMetre, g.planes, g.split) } });
  }
  if (options.facets) {
    const f = options.facets;
    Object.assign(material.uniforms, { uFacets: { value: f.map }, uFacetShape: { value: new Vector4(f.tilesPerMetre, f.tone, f.tilt, f.lineShare) }, uFacetLight: { value: new Vector4(f.glint, f.split, f.splitPerMetre, f.patchScale) }, uFacetLine: { value: new Color(f.line) } });
  }
  if (options.core) {
    const { points, hot, hotStrength, middle, middleStrength, outer, detail } = options.core;
    Object.assign(material.uniforms, { uCore: { value: Array.from({ length: points }, () => new Vector4(0, 0, 0, 1)) }, uCoreHot: { value: new Color(hot).multiplyScalar(hotStrength) }, uCoreMiddle: { value: new Color(middle).multiplyScalar(middleStrength) }, uCoreOuter: { value: new Color(outer) }, uCoreDetail: { value: detail } });
  }
  if (options.twoSidedWithLightThrough !== undefined) {
    material.side = DoubleSide;
    material.uniforms['uThrough'] = { value: options.twoSidedWithLightThrough };
  }
  return material;
}

/** Puts the glowing points of a material made with `core` at their places in the world. */
export function placeCore(material: ShaderMaterial, points: readonly { readonly at: Vector3; readonly radius: number }[]): void {
  const slots = material.uniforms['uCore']?.value as Vector4[] | undefined;
  points.forEach(({ at, radius }, i) => slots?.[i]?.set(at.x, at.y, at.z, radius));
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
