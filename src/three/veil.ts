import { BufferAttribute, BufferGeometry, type Camera, Color, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import { pathNeighbours, RING_WEAR } from '../ring-profile';
import { steadyWidths } from '../trail-width';

const VERTEX = `
attribute vec2 aUv; attribute float aHalf; varying vec3 vAt;
void main() { vAt = vec3(aUv.x, aUv.y * aHalf, aHalf); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAGMENT = `
uniform vec3 uHead; uniform vec3 uEnd; uniform float uTime; uniform float uOpacity; uniform float uStrands; uniform float uSolid; uniform float uBody; uniform float uTurned; uniform float uShown; uniform float uFadeIn; uniform vec3 uHot; uniform vec3 uEdge;
varying vec3 vAt;
float strand(float v, float u, float i) {
  float lane = (fract(i * 0.618) * 2.0 - 1.0) * 0.72;
  float c = lane * (1.0 - 0.35 * u) + 0.2 * sin(u * (5.0 + i) - uTime * 3.0 + i * 2.1) * smoothstep(0.0, 0.35, u);
  float w = mix(0.05, 0.014, u) * (1.0 + fract(i * 0.37));
  float x = (v - c) / w;
  return exp(-x * x) * smoothstep(1.0, 0.25 + 0.5 * fract(i * 0.71), u);
}
float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cell(i), cell(i + vec2(1.0, 0.0)), f.x), mix(cell(i + vec2(0.0, 1.0)), cell(i + 1.0), f.x), f.y); }
float cloud(vec2 p) { return soft(p) * 0.55 + soft(p * 2.1 + 7.0) * 0.3 + soft(p * 4.3 + 3.0) * 0.15; }
float bolt(float v, float u, float i) {
  float beat = floor(uTime * 11.0 + i * 0.37); float k = u * (9.0 + 3.0 * i); float n = floor(k);
  float c = mix(cell(vec2(n, beat + i * 7.0)), cell(vec2(n + 1.0, beat + i * 7.0)), k - n) * 2.0 - 1.0;
  float x = abs(v - c * 0.78 * smoothstep(0.0, 0.12, u));
  return (exp(-x * x * 900.0) * 1.8 + exp(-x * 9.0) * 0.28) * smoothstep(1.0, 0.45, u);
}
vec3 band(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
vec3 prism(float h) {
  float k = clamp(h, 0.0, 1.0) * 5.0; vec3 c = mix(vec3(1.0, 0.06, 0.12), vec3(1.0, 0.36, 0.03), clamp(k, 0.0, 1.0));
  c = mix(c, vec3(1.0, 0.8, 0.08), clamp(k - 1.0, 0.0, 1.0)); c = mix(c, vec3(0.06, 0.72, 0.3), clamp(k - 2.0, 0.0, 1.0)); c = mix(c, vec3(0.03, 0.3, 1.0), clamp(k - 3.0, 0.0, 1.0)); return mix(c, vec3(0.34, 0.06, 0.95), clamp(k - 4.0, 0.0, 1.0));
}
void main() {
  vec2 vUv = vec2(vAt.x, clamp(vAt.y / (abs(vAt.z) < 1e-6 ? 1e-6 : vAt.z), -1.0, 1.0)); float u = vUv.x * uShown; float v = vUv.y;
  if (uSolid > 0.5) { gl_FragColor = vec4(1.0); return; }
  float edge = 1.0 - smoothstep(0.35, 1.0, abs(v));
  float fade = pow(1.0 - u, 1.3);
  vec3 c = mix(uHead, uEnd, smoothstep(0.0, uTurned, u));
#ifdef OWN_PAINT
//OWN
#elif WEAVE == 1
  float s = 0.0;
  for (float i = 1.0; i < 12.0; i += 1.0) { if (i > uStrands) break; s += bolt(v, u, i); }
  float paint = edge * fade * uBody * 0.6;
  gl_FragColor = vec4((c * (s + 0.16 * edge) + vec3(0.5) * max(s - 1.2, 0.0)) * fade * uOpacity + c * 0.5 * paint, paint);
#elif WEAVE == 2
  float n = cloud(vec2(u * 9.0 - uTime * 2.2, v * 1.3 + 3.0)); float fine = cloud(vec2(u * 24.0 - uTime * 3.4, v * 3.4));
  float puff = n * 0.7 + fine * 0.3 + 0.62 * (1.0 - pow(abs(v), 1.6)) - 0.3 * u;
  float paint = smoothstep(0.42, 0.95, puff) * smoothstep(1.0, 0.45, u) * uBody * smoothstep(1.0, 0.75, abs(v));
  float hot = smoothstep(0.6, 0.74, fine) * pow(1.0 - u, 1.6) * edge;
  gl_FragColor = vec4(uEnd * (0.35 + 1.1 * n + 0.35 * fine) * paint + uHead * (hot * 1.1 + 0.7 * pow(1.0 - u, 12.0) * edge) * uOpacity, paint);
#elif WEAVE == 3
  float lane = floor((v * 0.5 + 0.5) * uStrands); float f = fract((v * 0.5 + 0.5) * uStrands);
  vec3 hue = mix(band(lane / uStrands * 0.82), vec3(1.0), 0.12) * (0.75 + 0.5 * f);
  float cut = smoothstep(1.0, 0.8, u + 0.35 * cell(vec2(lane, 4.0)));
  float paint = smoothstep(1.0, 0.94, abs(v)) * cut * uBody * (1.0 - 0.7 * u) * (0.75 + 0.25 * step(0.5, fract(u * 9.0 + lane * 0.37 - uTime)));
  gl_FragColor = vec4(mix(hue, uHead, 0.75 * pow(1.0 - u, 6.0)) * paint * uOpacity, paint);
#elif WEAVE == 4
  #ifdef CLOSED
    vec2 round = vec2(cos(vUv.x * 6.2832), sin(vUv.x * 6.2832)); float y = v + 0.55;
    float tongue = cloud(round * 5.5 + uTime * 1.5) * 0.65 + cloud(round * 15.0 - uTime * 2.0) * 0.35; float torn = cloud(round * 3.1 + 20.0);
    float far = 0.12 + 1.5 * smoothstep(0.32, 0.78, tongue); float out1 = clamp(y / far, 0.0, 1.0);
    vec3 blaze = mix(uHead, uEdge, smoothstep(0.1, 0.8, out1)); blaze = mix(blaze, uHot, smoothstep(0.2, 0.03, abs(y)) * mix(${RING_WEAR.hotKeep.toFixed(3)}, 1.0, smoothstep(0.3, 0.62, torn)));
    float paint = (y < 0.0 ? smoothstep(-0.3, -0.02, y) : 1.0 - smoothstep(0.35, 1.0, out1)) * mix(${RING_WEAR.coverKeep.toFixed(3)}, 1.0, smoothstep(0.25, 0.5, torn)) * uBody;
  #else
    float lick = cloud(vec2(u * 15.0 - uTime * 3.0, v * 1.5 + 4.0)); float fine = cloud(vec2(u * 34.0 - uTime * 5.0, v * 3.0 + 9.0)); float x = abs(v + 0.5 * (lick - 0.5) * smoothstep(0.0, 0.3, u));
    float heart = smoothstep(0.4, 0.08, x + 0.14 * fine) * smoothstep(0.85, 0.1, u); float middle = smoothstep(0.8, 0.3, x + 0.3 * (fine - 0.3));
    vec3 far = mix(uEdge, uEnd, smoothstep(0.0, uTurned, u) * 0.5); vec3 blaze = mix(far, c, middle * smoothstep(1.2, 0.2, u)) * (0.8 + 0.4 * lick); blaze = mix(blaze, uHot, heart);
    float paint = smoothstep(1.0, 0.8, abs(v) + fine * (0.12 + 0.5 * u)) * min(1.0, fade * 1.7) * uBody;
  #endif
  gl_FragColor = vec4(blaze * uOpacity, 1.0) * paint;
#elif WEAVE == 5
  #ifdef CLOSED
    float y = v + 0.6; float big = abs(fract(vUv.x * 13.0) - 0.5) * 2.0; float small = abs(fract(vUv.x * 31.0 + 0.3) - 0.5) * 2.0;
    float far = 0.34 + 1.2 * pow(big, 2.2) * (0.55 + 0.45 * sin(vUv.x * 18.8496 + 1.0)) + 0.4 * small * small; float out1 = clamp(y / far, 0.0, 1.0);
    vec3 light = mix(uHot, prism(1.0 - out1) * (0.6 + 0.35 * step(0.5, fract(vUv.x * 13.0))), smoothstep(0.04, 0.14, y));
    float paint = (y < 0.0 ? smoothstep(-0.3, -0.04, y) : 1.0 - smoothstep(0.82, 1.0, out1)) * uBody;
    gl_FragColor = vec4(light * uOpacity, 1.0) * paint;
  #else
    float apart = smoothstep(0.0, uTurned, u); float bend = 0.22 * uStrands * sin(u * 7.0 - uTime * 2.2) * apart; float x = v + bend * (1.0 - v * v);
    float fold = 0.5 + 0.5 * sin(x * 4.5 + uStrands * (u * 13.0 - uTime * 3.0 + 1.6 * sin(u * 6.0 + x * 2.0))); float thread = pow(0.5 + 0.5 * sin(x * 21.0 + uStrands * 2.5 * sin(u * 9.0 - uTime * 1.6)), 5.0);
    vec3 light = prism(x * 0.5 + 0.5) * (0.4 + 0.42 * fold); light += (0.12 + 0.6 * light) * thread * 0.5;
    float heart = exp(-x * x / mix(1.6, 0.02, sqrt(apart))) * (1.0 - 0.85 * apart); light = mix(light, mix(uHead, uHot, smoothstep(0.02, 0.2, u)), clamp(heart * 1.25, 0.0, 1.0)); light = mix(light, uEdge, smoothstep(0.8, 0.98, abs(v)) * 0.8);
    float open = smoothstep(0.0, 0.5, fold + thread * 0.6 + 1.0 - 1.5 * u * u); float paint = smoothstep(1.0, 0.94, abs(v)) * pow(1.0 - u, 0.4) * mix(1.0, open, 0.6) * uBody;
    gl_FragColor = vec4(light * uOpacity, 1.0) * paint;
  #endif
#elif WEAVE == 6
  #ifdef CLOSED
    vec2 round = vec2(cos(vUv.x * 6.2832), sin(vUv.x * 6.2832)); float y = v + 0.5; float uneven = soft(round * 1.6 + 4.0) * 0.7 + soft(round * 5.0 + 9.0) * 0.3; float out1 = clamp(y / (0.45 + 1.0 * uneven), 0.0, 1.0);
    float shaft = 0.65 + 0.7 * soft(round * 26.0 + 2.0); vec3 light = mix(uHot * 1.3, prism(1.0 - out1) * 1.15, smoothstep(0.05, 0.16, y));
    float paint = (y < 0.0 ? smoothstep(-0.22, -0.02, y) : mix(1.0, pow(1.0 - out1, 1.4) * shaft, smoothstep(0.06, 0.18, y))) * uBody;
    gl_FragColor = vec4(light * uOpacity, 1.0) * clamp(paint, 0.0, 1.0);
  #else
    float shaft = 1.0 + 0.1 * sin(v * 23.0 + 1.0) + 0.08 * sin(v * 41.0); vec3 light = mix(uHot * 1.4, prism((v * 0.5 + 0.36) / 0.84) * shaft * vec3(0.95, 0.9, 1.0), smoothstep(0.0, uTurned, u));
    float paint = smoothstep(1.0, 0.86, abs(v)) * (1.0 - smoothstep(0.5, 1.0, u)) * uBody;
    gl_FragColor = vec4(light * uOpacity, 1.0) * paint;
  #endif
#elif WEAVE == 7
  #ifdef CLOSED
    vec2 round = vec2(cos(vUv.x * 6.2832), sin(vUv.x * 6.2832)); float y = v + 0.6; float blown = soft(round * 2.3 + 3.0) * 0.6 + soft(round * 9.0 + vec2(1.0, uTime * 2.0)) * 0.4; float out1 = clamp(y / (0.3 + 1.3 * blown), 0.0, 1.0);
    float threads = 0.55 + 0.45 * sin(y * 34.0 + blown * 9.0); vec3 light = mix(uHot, mix(uHead, uEdge, out1), smoothstep(0.03, 0.2, y));
    float paint = (y < 0.0 ? smoothstep(-0.2, -0.02, y) : mix(1.0, pow(1.0 - out1, 1.2) * mix(1.0, threads, 0.6), smoothstep(0.05, 0.2, y))) * uBody;
  #else
    float wave = sin(v * 2.6 + u * 17.0 - uTime * 6.0) * 0.6 + 0.4 * sin(v * 6.5 - u * 11.0 + uTime * 3.0); vec3 light = c * (0.75 + 0.45 * wave);
    light = mix(light, uHot, (smoothstep(0.35, 0.0, abs(v + 0.25 * wave * u)) * 0.75 + 0.3 * smoothstep(0.7, 1.0, wave)) * (1.0 - smoothstep(0.0, 0.75, u)));
    light = mix(light, uEdge, smoothstep(0.74, 0.8, abs(v)) * smoothstep(1.0, 0.5, u)); float torn = cloud(vec2(u * 8.0 - uTime * 0.6, v * 2.4 + 5.0));
    float paint = smoothstep(1.0, 0.93, abs(v)) * smoothstep(0.0, 0.2, 1.12 - u - 0.55 * torn * smoothstep(0.3, 1.0, u)) * smoothstep(1.0, 0.9, u) * uBody;
  #endif
  gl_FragColor = vec4(light * uOpacity, 1.0) * clamp(paint, 0.0, 1.0);
#else
  float sheet = edge * (0.24 + 0.14 * sin(v * 9.0 + u * 14.0 - uTime * 4.0) + 0.1 * sin(v * 21.0 - u * 9.0));
  float s = 0.0;
  for (float i = 1.0; i < 12.0; i += 1.0) { if (i > uStrands) break; s += strand(v, u, i); }
  float paint = edge * fade * uBody * (0.7 + 0.3 * sin(v * 7.0 + u * 10.0 - uTime * 4.0));
  gl_FragColor = vec4(c * (sheet + s * 0.85 * (1.0 - smoothstep(0.75, 1.0, abs(v)))) * fade * uOpacity + c * paint, paint);
#endif
  gl_FragColor *= smoothstep(0.0, max(uFadeIn, 1e-4), vUv.x);
}`;

export type VeilWeave = 'silk' | 'arc' | 'smoke' | 'split' | 'blaze' | 'spectrum' | 'bow' | 'cloth';
const WEAVES: readonly VeilWeave[] = ['silk', 'arc', 'smoke', 'split', 'blaze', 'spectrum', 'bow', 'cloth'];

export interface VeilLook {
  readonly weave?: VeilWeave;
  readonly head: string;
  readonly end: string;
  readonly opacity: number;
  /** Bright threads inside the sheet, up to 11. */
  readonly strands: number;
  /** Share of the sheet that covers what is behind it, so it also reads on a bright ground; 0 is pure light. */
  readonly body?: number;
  readonly endColorAt?: number;
  /** For `blaze`, `spectrum` and `bow` (a plain fan of light, red at its second edge, or at its first when the widths are negative): the colour along the middle and along both edges. */
  readonly hot?: string;
  readonly edge?: string;
  /** For `blaze`, `spectrum` and `bow`: a ring, whose last point is its first one again. */
  readonly closed?: boolean;
  /** Shader text used instead of a weave; it writes gl_FragColor from u, v and c. See `FOAM_WEAVE`. */
  readonly paint?: string;
}

/** The view a veil is drawn in: its full width changes by at most `slope` pixels per pixel along it. */
export interface VeilScreen { readonly camera: Camera; readonly width: number; readonly height: number; readonly slope: number }

export interface Veil {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** Writes the path from its pinned point with a half width per share of length, turned to `eye` if given and kept even on screen if `screen` is given. */
  write(points: readonly Vector3[], halfWidth: (share: number) => number, eye?: Vector3, screen?: VeilScreen): void;
  setTime(time: number): void;
  setShown(share: number): void;
  /** The share of the drawn length over which it appears, so it can grow out of a body it lies on. */
  setFadeIn(share: number): void;
}

/** Half widths in world units, evened out as they land on the screen. */
function evenOnScreen(points: readonly Vector3[], half: readonly number[], { camera, width, height, slope }: VeilScreen): number[] {
  const seen = new Vector3();
  const scale = points.map((p) => ((camera.projectionMatrix.elements[5] ?? 1) * height) / Math.max(0.05, -seen.copy(p).applyMatrix4(camera.matrixWorldInverse).z));
  const flat = points.map((p) => { seen.copy(p).project(camera); return [seen.x * 0.5 * width, seen.y * 0.5 * height] as const; });
  return steadyWidths(flat, half.map((h, i) => h * (scale[i] ?? 1)), slope).map((w, i) => w / (scale[i] ?? 1));
}

/** A light veil: one ribbon in the xy plane, pinned at its first point, made of a soft sheet with bright threads. */
export function createVeil(look: VeilLook, segments: number): Veil {
  const n = segments + 1;
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(n * 6), 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('aUv', new BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [i / segments, 1, i / segments, -1]).flat()), 2));
  const wide = new BufferAttribute(new Float32Array(n * 2).fill(1), 1);
  geometry.setAttribute('aHalf', wide);
  geometry.setIndex(Array.from({ length: segments }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const time = { value: 0 };
  const shown = { value: 1 };
  const fadeIn = { value: 0 };
  const material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT.replace('//OWN', look.paint ?? ''), transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    defines: { WEAVE: WEAVES.indexOf(look.weave ?? 'silk'), ...(look.closed ? { CLOSED: '' } : {}), ...(look.paint ? { OWN_PAINT: '' } : {}) },
    uniforms: { uHead: { value: new Color(look.head) }, uEnd: { value: new Color(look.end) }, uTime: time, uOpacity: { value: look.opacity }, uStrands: { value: look.strands }, uSolid: { value: 0 }, uBody: { value: look.body ?? 0 }, uTurned: { value: look.endColorAt ?? 0.75 }, uShown: shown, uFadeIn: fadeIn, uHot: { value: new Color(look.hot ?? look.head) }, uEdge: { value: new Color(look.edge ?? look.head) } },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const side = new Vector3();
  const toEye = new Vector3();
  return {
    mesh,
    write(points, halfWidth, eye, screen): void {
      if (points.length !== n) {throw new Error(`a veil of ${segments} segments needs ${n} points, got ${points.length}`);}
      const wanted = points.map((_, i) => halfWidth((i / segments) * shown.value));
      const half = screen ? evenOnScreen(points, wanted, screen) : wanted;
      half.forEach((h, i) => { wide.setX(i * 2, h); wide.setX(i * 2 + 1, h); });
      wide.needsUpdate = true;
      points.forEach((p, i) => {
        const [before, after] = pathNeighbours(i, n, look.closed ?? false);
        const a = points[before] ?? p;
        const b = points[after] ?? p;
        if (eye) {
          side.subVectors(b, a).cross(toEye.subVectors(eye, p)).normalize().multiplyScalar(half[i] ?? 0);
          position.setXYZ(i * 2, p.x + side.x, p.y + side.y, p.z + side.z);
          position.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y, p.z - side.z);
          return;
        }
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const w = (half[i] ?? 0) / len;
        position.setXYZ(i * 2, p.x - (b.y - a.y) * w, p.y + (b.x - a.x) * w, p.z);
        position.setXYZ(i * 2 + 1, p.x + (b.y - a.y) * w, p.y - (b.x - a.x) * w, p.z);
      });
      position.needsUpdate = true;
    },
    setTime(t): void {time.value = t;},
    setShown(share): void {shown.value = share;},
    setFadeIn(share): void {fadeIn.value = share;},
  };
}
