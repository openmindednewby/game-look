import { Color } from 'three';

export interface ArcColors {
  readonly hot: string;
  readonly hotStrength: number;
  readonly hue: string;
  readonly hueStrength: number;
  readonly second: string;
  readonly secondStrength: number;
  readonly edge: string;
  readonly halo: number;
  readonly haloReach: number;
  readonly shade?: number;
  readonly hotFrom?: number;
  readonly hotTo?: number;
}

const DEFAULT_HOT = [0.36, 0.8] as const;

export const ARC_LIGHT_GLSL = `
uniform vec3 uArcHot; uniform vec3 uArcHue; uniform vec3 uArcSecond; uniform vec3 uArcEdge; uniform vec3 uArcHalo; uniform vec2 uArcCore;
vec4 arcLight(float sd, float r, float tone, float power, float soft, float reach) {
  float in1 = clamp(-sd / max(r, 1e-4), 0.0, 1.0); vec3 hue = mix(uArcHue, uArcSecond, tone);
  vec3 c = mix(uArcEdge * (0.35 + hue), hue, smoothstep(0.02, 0.34, in1)); c = mix(c, uArcHot, smoothstep(uArcCore.x, uArcCore.y, in1));
  float cover = smoothstep(soft, -soft, sd); float out1 = max(sd, 0.0) / reach; float end = smoothstep(1.0, 0.55, out1);
  float glow = uArcHalo.x * (exp(-out1 * 3.2) * 0.8 + 0.2 * exp(-out1 * 1.1)) * end;
  float dark = uArcHalo.z * exp(-out1 * 4.0) * end;
  return vec4(mix(hue * glow, c, cover) * power, mix(dark, 1.0, cover) * min(power, 1.0));
}`;

export const arcUniforms = (look: ArcColors): Record<string, { value: unknown }> => ({
  uArcHot: { value: new Color(look.hot).multiplyScalar(look.hotStrength) },
  uArcHue: { value: new Color(look.hue).multiplyScalar(look.hueStrength) },
  uArcSecond: { value: new Color(look.second).multiplyScalar(look.secondStrength) },
  uArcEdge: { value: new Color(look.edge) },
  uArcHalo: { value: [look.halo, look.haloReach, look.shade ?? 0] },
  uArcCore: { value: [look.hotFrom ?? DEFAULT_HOT[0], look.hotTo ?? DEFAULT_HOT[1]] },
});
