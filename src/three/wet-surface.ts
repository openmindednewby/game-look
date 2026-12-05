import { Color, type ShaderMaterial, type Texture, Vector4 } from 'three';

/** A film of water: `smooth` 0 follows the form, 1 lies flat; `dry` is how much the map leaves bare. */
export interface WetLook { readonly high: string; readonly low: string; readonly share: number; readonly least: number; readonly smooth: number; readonly sun: number; readonly map?: Texture; readonly tilesPerMetre?: number; readonly dry?: number }

export const WET_PARS = `
#ifdef WET
uniform vec3 uWetHigh; uniform vec3 uWetLow; uniform vec4 uWet; uniform vec4 uWetMap;
#ifdef WET_MAP
uniform sampler2D uWetTile;
#endif
#endif`;

export const WET_LIGHT = `  #ifdef WET
    float pool = 1.0;
    #ifdef WET_MAP
    vec4 tide = texture2D(uWetTile, vWorld.xz * uWetMap.x); pool = mix(1.0, smoothstep(0.42, 0.62, tide.z), uWetMap.y); c *= 1.0 - 0.22 * pool * uWetMap.y;
    #endif
    vec3 film = normalize(mix(n, vec3(0.0, 1.0, 0.0), uWet.z * pool)); vec3 off1 = reflect(ray, film); float edge1 = uWet.y + (1.0 - uWet.y) * pow(1.0 - max(dot(film, -ray), 0.0), 3.5);
    c = mix(c, mix(uWetLow, uWetHigh, smoothstep(0.02, 0.6, off1.y)) * mix(0.55, 1.0, open), clamp(edge1 * uWet.x * (0.3 + 0.7 * pool), 0.0, 0.9)); c += uKey * lit * uWet.w * pow(max(dot(off1, uKeyDir), 0.0), 90.0) * (0.3 + 0.7 * pool);
  #endif`;

/** The shader parts a wet surface switches on. */
export const wetDefines = (wet: WetLook | undefined): Record<string, string> => (wet ? { WET: '', ...(wet.map ? { WET_MAP: '' } : {}) } : {});

/** Gives a material the numbers of its water. */
export function setWet(material: ShaderMaterial, w: WetLook): void {
  Object.assign(material.uniforms, { uWetHigh: { value: new Color(w.high) }, uWetLow: { value: new Color(w.low) }, uWet: { value: new Vector4(w.share, w.least, w.smooth, w.sun) }, uWetMap: { value: new Vector4(w.tilesPerMetre ?? 0.1, w.dry ?? 0, 0, 0) } }, w.map ? { uWetTile: { value: w.map } } : {});
}
