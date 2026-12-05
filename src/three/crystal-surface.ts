import { Color, type ShaderMaterial, type Texture, Vector3, Vector4 } from 'three';

export interface CrystalLook {
  readonly high: string; readonly low: string; readonly deep: string;
  readonly line: string; readonly lineStrength: number; readonly lineWidth: number;
  readonly through: number;
  readonly mirror: number; readonly mirrorShare: number;
  readonly planesPerMetre: number; readonly planes: number; readonly split: number;
  readonly glass?: GlassLook;
}

/** A crystal one can see into: `share` of the painted face replaced by what it bends into view, coloured more where `depth` is higher; `cover` below 1 lets the scene behind show through the middle of a face. `light` and `lightReach` are the lamp seen from inside. With `byGlow` only the glowing paint is glass, and its edges take its own colour. */
export interface GlassLook { readonly share: number; readonly depth: number; readonly cover?: number; readonly light?: number; readonly lightReach?: number; readonly byGlow?: boolean; readonly solidFrom?: number; readonly spill?: number; readonly fadesBy?: number }

/** Bare ice between frost: `level` is how much is bare, `slope` how fast steep faces lose their frost, `mirror` how much sky the ice shows. */
export interface FrostLook { readonly ice: string; readonly level: number; readonly slope: number; readonly share: number; readonly mirror: number }

/** Long bands of split light that lie on the ground and drift: the direction they are counted along, one every `every` metres, `width` metres wide. */
export interface BandLook { readonly direction: readonly [x: number, z: number]; readonly every: number; readonly width: number; readonly strength: number; readonly driftPerSecond: number; readonly breaksPerMetre: number; readonly bend: number }

export interface FacetLook { readonly map: Texture; readonly tilesPerMetre: number; readonly tone: number; readonly tilt: number; readonly line: string; readonly lineShare: number; readonly glint: number; readonly split: number; readonly splitPerMetre: number; readonly patchScale: number; readonly flat?: boolean; readonly frost?: FrostLook; readonly bands?: BandLook;
  /** Six coloured rays on the ground round the point given to `wake`. */ readonly cast?: { readonly strength: number; readonly reach: number } }

/** What the crystal and ground parts of the modelled shader read. */
export const CRYSTAL_PARS = `#if defined(CRYSTAL) || defined(FACETS)
vec3 split(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
#endif
#ifdef CRYSTAL
uniform vec3 uGemHigh; uniform vec3 uGemLow; uniform vec3 uGemDeep; uniform vec3 uGemLine; uniform vec4 uGemShape; uniform vec3 uGemInside;
#endif
#ifdef GLASS
uniform vec4 uGlass; uniform vec4 uGlassLight; uniform float uGlassByGlow;
vec3 around(vec3 r) {
  vec3 s = mix(uGemDeep, uGemLow, smoothstep(-0.3, 0.12, r.y)); s = mix(s, uGemHigh, smoothstep(0.2, 0.8, r.y));
  float pane = smoothstep(-0.25, 0.35, sin(dot(r, vec3(5.3, 2.1, -3.7)))); float window = smoothstep(0.55, 0.95, dot(r, uKeyDir));
  return s * mix(0.2, 1.2, pane) + uKey * (0.7 * window + 0.1 * pane * smoothstep(-0.1, 0.4, r.y));
}
#endif
#ifdef FACETS
uniform sampler2D uFacets; uniform vec4 uFacetShape; uniform vec4 uFacetLight; uniform vec3 uFacetLine;
#endif
#ifdef FROST
uniform vec3 uIce; uniform vec4 uFrost;
#endif
#ifdef BANDS
uniform vec4 uBands; uniform vec4 uBandLight; uniform float uTime;
#endif
#ifdef CAST
uniform vec3 uCast; uniform vec4 uWakeAt;
#endif`;

/** What is seen inside a crystal; leaves `cover`, how much of the scene behind it hides. */
export const CRYSTAL_INSIDE = `  #ifdef CRYSTAL
    vec3 bent = refract(ray, n, 0.7); vec3 at1 = vWorld * uGemInside.x; float p1 = fract(dot(bent, vec3(1.9, 1.1, -1.6)) + dot(at1, vec3(0.37, 0.11, 0.29))); float p2 = fract(dot(bent, vec3(-1.3, 2.3, 1.2)) - dot(at1, vec3(0.21, 0.17, -0.33)));
    float plane = smoothstep(0.46, 0.54, p1) * smoothstep(1.0, 0.94, p1); float plane2 = smoothstep(0.6, 0.66, p2) * smoothstep(1.0, 0.95, p2); float sliver = smoothstep(0.36, 0.45, p1) * smoothstep(0.54, 0.47, p1);
    #if !defined(GLASS) || defined(FADES)
    c *= mix(1.0, 0.62 + 0.62 * plane + 0.5 * plane2, uGemInside.y);
    #endif
    c += split(p2 * 0.9) * sliver * uGemInside.z * (0.3 + 0.7 * open);
    float behind = 0.35 + 0.65 * pow(max(dot(ray, uKeyDir) * 0.5 + 0.5, 0.0), 3.0); c += paint * vLook.x * uGemShape.y * behind;
  #endif
  float cover = 1.0;
  #ifdef GLASS
    float close = 1.0;
    #ifdef FADES
    close = smoothstep(uGlass.w, uGlass.w * 0.5, d);
    #endif
    float solid = uGlassLight.z > 0.0 ? smoothstep(0.35 * uGlassLight.z, uGlassLight.z, sqrt(l2)) : 0.0;
    float thick = 1.0 - 0.75 * border; float turn1 = fwidth(p1); if (close > 0.0) { vec3 stain = pow(clamp(paint * 1.25 + 0.04, 0.02, 1.0), vec3(0.25 + uGlass.y * thick * (1.0 + 0.6 * solid)));
    vec3 seen = around(bent); seen = mix(seen, vec3(0.25 + 1.1 * dot(seen, vec3(0.3, 0.5, 0.2))), uGlassByGlow); vec3 inside = seen * stain * (0.7 + 0.5 * plane + 0.5 * plane2) + split(p2 * 0.9) * sliver * uGemInside.z * 0.5;
    float crease = (1.0 - smoothstep(0.6, 1.8, abs(p1 - 0.5) / max(turn1, 1e-4))) * step(turn1, 0.08); inside += uGemLow * crease * 0.5 * uGemInside.y * step(d, 45.0);
    c = mix(c, inside, close * uGlass.x * mix(1.0, vLook.x, uGlassByGlow)); } c *= mix(1.0, 1.0 - 0.15 * thick, uGlassByGlow * vLook.x);
    float heart = exp(-l2 / (uGlassLight.y * uGlassLight.y)) * vLook.x; c += (paint * 0.8 + vec3(0.9) * heart) * heart * uGlassLight.x;
    c += uGemLow * uGlassLight.w * (1.0 - vLook.x) * exp(-l2 / (uGlassLight.y * uGlassLight.y * 4.0)) * (0.35 + 0.9 * plane + 0.5 * plane2);
  #endif`;

/** The mirrored sky and the bright edges of a crystal. */
export const CRYSTAL_EDGES = `  #ifdef CRYSTAL
    vec3 back = reflect(ray, n); vec3 sky = mix(uGemLow, uGemHigh, smoothstep(0.05, 0.75, back.y)); sky = mix(uGemDeep, sky, smoothstep(-0.25, 0.06, back.y)); sky += uKey * (smoothstep(0.93, 0.97, dot(back, uKeyDir)) * 1.6 + 0.35 * smoothstep(0.02, 0.0, abs(back.y - 0.32 - 0.2 * back.x) - 0.04));
    c = mix(c, sky * mix(0.5, 1.0, open), clamp(uGemShape.z + (1.0 - uGemShape.z) * pow(graze, 3.0), 0.0, 0.9) * uGemShape.w);
    vec3 rimLine = uGemLine;
    #ifdef GLASS
    rimLine = mix(uGemLine, paint * 1.1 + 0.5, vLook.x * uGlassByGlow); c += uGemLow * uGlassLight.w * 0.6 * (1.0 - vLook.x) * pow(graze, 2.5);
    #endif
    float wide = clamp(uGemShape.x * 640.0 / d, 1.1, 7.0); float onLine = (1.0 - smoothstep(wide * 0.45, wide, toLine)) * smoothstep(0.0, 0.02, 1.0 - border) * (0.35 + 0.6 * smoothstep(90.0, 10.0, d)) * smoothstep(3.0, 16.0, toLine / max(border, 1e-3));
    #ifdef FADES
    onLine *= close;
    #endif
    #ifdef GLASS
    cover = mix(1.0, clamp(uGlass.z + (1.0 - uGlass.z) * (solid + pow(graze, 3.0) + 0.45 * thick * plane + heart) + onLine, 0.0, 1.0), mix(1.0, smoothstep(0.3, 0.7, vLook.x), uGlassByGlow));
    #endif
    c = mix(c, rimLine * (0.55 + 0.6 * max(facing * 0.5 + 0.5, lit)), onLine);
  #endif`;

/** Glints, patches, frost and split light on a facet ground. */
export const GROUND_LIGHT = `  #ifdef FACETS
    c += uKey * lit * uFacetLight.x * smoothstep(0.965, 0.995, dot(n, h)) * smoothstep(0.02, 0.1, net.r);
    #ifdef PATCHES
    vec4 wider = texture2D(uFacets, vWorld.xz * uFacetShape.x * uFacetLight.w + 0.37); float caught = smoothstep(0.66, 0.7, wider.b) * smoothstep(0.02, 0.12, wider.r) * (0.4 + 0.6 * net.b);
    vec3 hue = split(dot(vWorld.xz, vec2(0.83, 0.55)) * uFacetLight.z); c = mix(c, c * (0.45 + 0.95 * hue) + hue * 0.06, caught * uFacetLight.y);
    #endif
    #ifdef FROST
    vec3 up = reflect(ray, n); c += uSky * bare * uFrost.w * (0.15 + pow(graze, 3.0)) * (0.4 + smoothstep(0.1, 0.5, up.y)); if (d < 16.0) c += uKey * lit * (1.0 - bare) * 1.4 * step(0.985, fract(sin(dot(floor(vWorld.xz * 26.0), vec2(12.9898, 78.233))) * 43758.5453)) * smoothstep(16.0, 3.0, d);
    #endif
    #ifdef BANDS
    float across = (dot(vWorld.xz, uBands.xy) + (net.b - 0.5) * uBandLight.w + uTime * uBandLight.y) / uBands.z; float run = dot(vWorld.xz, vec2(-uBands.y, uBands.x)); float lane = floor(across); float in1 = fract(across) / uBands.w; if (in1 < 1.0) {
    vec3 bow = split(0.8 * (1.0 - clamp(in1, 0.0, 1.0))); float lies = smoothstep(0.0, 0.12, in1) * smoothstep(1.0, 0.88, in1) * smoothstep(-0.5, 0.35, sin(run * uBandLight.z + lane * 2.4)) * (0.35 + 0.65 * lit);
    c = mix(c, bow * (0.12 + 1.15 * dot(c, vec3(0.3, 0.5, 0.2))) + c * 0.22, lies * uBandLight.x); }
    #endif
    #ifdef CAST
    vec2 rel = vWorld.xz - uWakeAt.xy; float far1 = length(rel); if (far1 < 6.0) { float turned = atan(dot(rel, vec2(-uWakeAt.w, uWakeAt.z)), dot(rel, uWakeAt.zw)) / 5.2 + 0.5; float blade = abs(fract(turned * 6.0) - 0.5) * 2.0;
    float thrown = exp(-far1 / uCast.y) * smoothstep(0.25, 0.9, far1) * smoothstep(0.0, 0.06, turned) * smoothstep(1.0, 0.94, turned) * smoothstep(1.0, 0.45, blade - 0.35 * exp(-far1));
    vec3 ray6 = split(0.8 * clamp((floor(turned * 6.0) + 0.5) / 6.0, 0.0, 1.0)); c = mix(c, ray6 * (0.2 + 1.2 * dot(c, vec3(0.3, 0.5, 0.2))) + c * 0.2, clamp(thrown * uCast.x, 0.0, 1.0)); }
    #endif
  #endif`;

/** Gives a material the numbers of its crystal. */
export function setCrystal(material: ShaderMaterial, g: CrystalLook): void {
  Object.assign(material.uniforms, { uGemHigh: { value: new Color(g.high) }, uGemLow: { value: new Color(g.low) }, uGemDeep: { value: new Color(g.deep) }, uGemLine: { value: new Color(g.line).multiplyScalar(g.lineStrength) }, uGemShape: { value: new Vector4(g.lineWidth, g.through, g.mirror, g.mirrorShare) }, uGemInside: { value: new Vector3(g.planesPerMetre, g.planes, g.split) } });
  if (g.glass) {
    const { share, depth, cover, light: inner, lightReach, byGlow, solidFrom, spill, fadesBy } = g.glass;
    Object.assign(material.uniforms, { uGlass: { value: new Vector4(share, depth, cover ?? 1, fadesBy ?? 0) }, uGlassLight: { value: new Vector4(inner ?? 0, lightReach ?? 1, solidFrom ?? 0, spill ?? 0) }, uGlassByGlow: { value: byGlow ? 1 : 0 } });
    material.transparent = (cover ?? 1) < 1;
  }
}

/** Gives a material the numbers of its facet ground. */
export function setFacets(material: ShaderMaterial, f: FacetLook): void {
  Object.assign(material.uniforms, { uFacets: { value: f.map }, uFacetShape: { value: new Vector4(f.tilesPerMetre, f.tone, f.tilt, f.lineShare) }, uFacetLight: { value: new Vector4(f.glint, f.split, f.splitPerMetre, f.patchScale) }, uFacetLine: { value: new Color(f.line) } });
  if (f.frost) {Object.assign(material.uniforms, { uIce: { value: new Color(f.frost.ice) }, uFrost: { value: new Vector4(f.frost.level, f.frost.slope, f.frost.share, f.frost.mirror) } });}
  if (f.bands) {
    const b = f.bands; const l = Math.hypot(...b.direction) || 1;
    Object.assign(material.uniforms, { uBands: { value: new Vector4(b.direction[0] / l, b.direction[1] / l, b.every, b.width / b.every) }, uBandLight: { value: new Vector4(b.strength, b.driftPerSecond, b.breaksPerMetre, b.bend) } });
  }
  if (f.cast) {material.uniforms['uCast'] = { value: new Vector3(f.cast.strength, f.cast.reach, 0) };}
}

export interface PolishLook { readonly mirror: Readonly<Record<'uMirror' | 'uMirrorAt', { value: unknown }>>; readonly ripple: Texture; readonly tint: string; readonly least: number; readonly most: number; readonly wet: number; readonly tilesPerMetre: number }

export const POLISH_VERTEX_PARS = `#ifdef MIRROR
uniform mat4 uMirrorAt; varying vec4 vSeen;
#endif
`;

export const POLISH_VERTEX = `#ifdef MIRROR
    vSeen = uMirrorAt * vec4(vWorld, 1.0);
  #endif
`;

export const POLISH_PARS = `
#ifdef MIRROR
uniform sampler2D uMirror; uniform sampler2D uMirrorRipple; uniform vec4 uMirrorShape; uniform vec3 uMirrorTint; varying vec4 vSeen;
#endif`;

export const POLISH_SURFACE = `
  #ifdef MIRROR
    vec3 wet = texture2D(uMirrorRipple, vWorld.xz * uMirrorShape.w).rgb * 2.0 - 1.0; vec2 seenAt = vSeen.xy / vSeen.w + (n.xz * 1.1 + wet.xy * uMirrorShape.z) / (1.0 + d * 0.04) * vec2(0.7, 1.0); vec2 drawn = vec2(0.0, 0.012 + 0.012 * wet.z);
    vec3 shown = texture2D(uMirror, seenAt).rgb * 0.5 + texture2D(uMirror, seenAt + drawn).rgb * 0.3 + texture2D(uMirror, seenAt - drawn).rgb * 0.2;
    c += shown * uMirrorTint * smoothstep(0.6, 0.95, n.y) * mix(uMirrorShape.x, uMirrorShape.y, pow(graze, 2.5)) * (0.75 + 0.35 * wet.z) * open;
  #endif`;

export function setPolish(material: ShaderMaterial, look: PolishLook): void {
  material.defines['MIRROR'] = '';
  Object.assign(material.uniforms, look.mirror, { uMirrorRipple: { value: look.ripple }, uMirrorTint: { value: new Color(look.tint) }, uMirrorShape: { value: new Vector4(look.least, look.most, look.wet, look.tilesPerMetre) } });
}
