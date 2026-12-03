import { Color, Vector3 } from 'three';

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
}

export type HazeUniforms = Readonly<Record<'uHazeLow' | 'uHazeHigh' | 'uHazeSun', { value: Color }>> & Readonly<Record<'uSunDir', { value: Vector3 }>> & Readonly<Record<'uSunFocus' | 'uHazeDistance' | 'uHazeCurve', { value: number }>>;

/** One set of haze uniforms, shared by every material of a scene so far things melt into the same sky. */
export function createHaze(look: HazeLook): HazeUniforms {
  return {
    uHazeLow: { value: new Color(look.low) }, uHazeHigh: { value: new Color(look.high) }, uHazeSun: { value: new Color(look.sun) },
    uSunDir: { value: new Vector3(...look.sunDirection).normalize() }, uSunFocus: { value: look.sunFocus },
    uHazeDistance: { value: look.distance }, uHazeCurve: { value: look.curve },
  };
}

/** GLSL: `hazeColor(dir)` for a view direction and `hazeAmount(distance)` in 0..1. */
export const HAZE_GLSL = `
uniform vec3 uHazeLow; uniform vec3 uHazeHigh; uniform vec3 uHazeSun; uniform vec3 uSunDir;
uniform float uSunFocus; uniform float uHazeDistance; uniform float uHazeCurve;
vec3 hazeColor(vec3 dir) {
  vec3 c = mix(uHazeLow, uHazeHigh, smoothstep(0.0, 0.4, dir.y));
  return c + uHazeSun * pow(max(dot(dir, uSunDir), 0.0), uSunFocus);
}
float hazeAmount(float d) { return 1.0 - exp(-pow(d / uHazeDistance, uHazeCurve)); }`;
