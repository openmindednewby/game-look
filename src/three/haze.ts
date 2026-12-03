import { Color, Vector3, Vector4 } from 'three';

export interface LowMistLook { readonly color: string; readonly amount: number; readonly height: number; readonly floor: number; readonly startsAt: number; readonly fullAt: number }

/** Air between the camera and the scene: its colours, its brighter sun side and how fast it thickens. */
export interface HazeLook {
  readonly low: string;
  readonly high: string;
  readonly sun: string;
  /** Direction to the sun, any length. */
  readonly sunDirection: readonly [number, number, number];
  /** Larger is a tighter bright side. */
  readonly sunFocus: number;
  /** Distance in world units at which about 63% of a thing is air. */
  readonly distance: number;
  /** 1 thickens evenly, above 1 keeps the near field clear. */
  readonly curve: number;
  readonly mist?: LowMistLook;
}

export type HazeUniforms = Readonly<Record<'uHazeLow' | 'uHazeHigh' | 'uHazeSun', { value: Color }>> & Readonly<Record<'uSunDir', { value: Vector3 }>> & Readonly<Record<'uSunFocus' | 'uHazeDistance' | 'uHazeCurve' | 'uMistFull', { value: number }>> & Readonly<Record<'uMist', { value: Color }>> & Readonly<Record<'uMistShape', { value: Vector4 }>>;

/** One set of haze uniforms, shared by every material of a scene so far things melt into the same sky. */
export function createHaze(look: HazeLook): HazeUniforms {
  return {
    uHazeLow: { value: new Color(look.low) }, uHazeHigh: { value: new Color(look.high) }, uHazeSun: { value: new Color(look.sun) },
    uSunDir: { value: new Vector3(...look.sunDirection).normalize() }, uSunFocus: { value: look.sunFocus },
    uHazeDistance: { value: look.distance }, uHazeCurve: { value: look.curve },
    uMist: { value: new Color(look.mist?.color ?? '#000000') }, uMistShape: { value: new Vector4(look.mist?.amount ?? 0, look.mist?.height ?? 1, look.mist?.floor ?? 0, look.mist?.startsAt ?? 0) }, uMistFull: { value: look.mist?.fullAt ?? 1 },
  };
}

/** GLSL functions `hazeColor(dir)`, `hazeAmount(distance)` and `mistOver(colour, dir, distance, height)`. */
export const HAZE_GLSL = `
uniform vec3 uHazeLow; uniform vec3 uHazeHigh; uniform vec3 uHazeSun; uniform vec3 uSunDir;
uniform float uSunFocus; uniform float uHazeDistance; uniform float uHazeCurve; uniform vec3 uMist; uniform vec4 uMistShape; uniform float uMistFull;
vec3 hazeColor(vec3 dir) {
  vec3 c = mix(uHazeLow, uHazeHigh, smoothstep(0.0, 0.4, dir.y));
  return c + uHazeSun * pow(max(dot(dir, uSunDir), 0.0), uSunFocus);
}
float hazeAmount(float d) { return 1.0 - exp(-pow(d / uHazeDistance, uHazeCurve)); }
vec3 mistOver(vec3 c, vec3 dir, float d, float y) {
  float k = uMistShape.x * smoothstep(uMistShape.w, uMistFull, d) * exp(-max(y - uMistShape.z, 0.0) / uMistShape.y);
  return mix(c, uMist * (0.55 + 0.75 * pow(max(dot(dir, uSunDir), 0.0), 6.0)), k);
}`;
