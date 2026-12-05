import { type ShaderMaterial, type Texture, Vector3, Vector4 } from 'three';

export interface WindLook {
  readonly shadeMap: Texture;
  readonly blowsTo: readonly [x: number, z: number];
  readonly metresBetweenGusts: number;
  readonly metresPerSecond: number;
  readonly bendMetres: number;
  readonly sheen: number;
  readonly cloudShadows: { readonly tileMetres: number; readonly metresPerSecond: number; readonly darkness: number; readonly threshold: number };
}

export const WIND_PARS = `#ifdef WIND
uniform sampler2D uWindMap; uniform vec4 uGust; uniform vec4 uGustShape; uniform vec4 uCloud; varying float vGust;
float gustAt(vec2 p, float time) {
  float lag = 5.0 * sin(dot(p, vec2(-uGust.y, uGust.x)) * 0.11 + sin(p.y * 0.05)); float front = fract((dot(p, uGust.xy) + lag - time * uGust.w) / uGust.z);
  return smoothstep(0.0, 0.62, front) * smoothstep(1.0, 0.8, front) * (0.62 + 0.38 * sin(dot(p, vec2(0.09, 0.07)) + time * 0.6));
}
#endif`;

export const WIND_START = `#ifdef WIND
    vGust = 0.0;
  #endif`;
export const WIND_SHADE = `#ifdef WIND
    lit *= shade;
  #endif`;

export const WIND_BEND = `#ifdef WIND
    float gusted = gustAt(at, uGustShape.w); vGust = gusted * air.y; float lean1 = air.y * uGustShape.x * (0.25 + gusted + 0.12 * sin(uGustShape.w * 9.0 + at.x * 2.1 + at.y * 1.7));
    transformed += vec3(uGust.x * lean1, -0.4 * lean1, uGust.y * lean1) * mat3(instanceMatrix) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
    #endif`;

export const WIND_LIGHT = `#ifdef WIND
    #ifdef WIND_GROUND
    paint *= 1.0 + uGustShape.y * gustAt(vWorld.xz, uGustShape.w);
    #else
    paint *= 1.0 + uGustShape.y * vGust;
    #endif
    float shade = 1.0 - uCloud.z * smoothstep(uCloud.w - 0.09, uCloud.w + 0.09, texture2D(uWindMap, vWorld.xz * uCloud.x - uGust.xy * uCloud.y * uGustShape.w).b);
    #endif`;

export type WindUniforms = Readonly<{ uWindMap: { value: Texture }; uGust: { value: Vector4 }; uGustShape: { value: Vector4 }; uCloud: { value: Vector4 } }>;
export interface Wind { readonly uniforms: WindUniforms; readonly direction: Vector3; setTime(seconds: number): void }

export function setWind(material: ShaderMaterial, wind: WindUniforms): void {Object.assign(material.uniforms, wind);}

export function createWind({ shadeMap, blowsTo, metresBetweenGusts, metresPerSecond, bendMetres, sheen, cloudShadows }: WindLook): Wind {
  const l = Math.hypot(...blowsTo) || 1;
  const shape = new Vector4(bendMetres, sheen, 0, 0);
  const { tileMetres, darkness, threshold } = cloudShadows;
  return {
    uniforms: { uWindMap: { value: shadeMap }, uGust: { value: new Vector4(blowsTo[0] / l, blowsTo[1] / l, metresBetweenGusts, metresPerSecond) }, uGustShape: { value: shape }, uCloud: { value: new Vector4(1 / tileMetres, cloudShadows.metresPerSecond / tileMetres, darkness, threshold) } },
    direction: new Vector3(blowsTo[0] / l, 0, blowsTo[1] / l),
    setTime(seconds): void {shape.w = seconds;},
  };
}
