import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial, type Texture, Vector3 } from 'three';
import type { CardLight } from './lit-card';
import { HAZE_GLSL, type HazeUniforms } from './haze';

/** One point of a cross-section: metres to the right of the path, height above it, and its place across the texture. */
export type ProfilePoint = readonly [offset: number, height: number, u: number];

/** Sweeps a cross-section along a path (road with raised edges, banks, hills); v is metres along. */
export function buildProfileGeometry(points: readonly Vector3[], profile: (index: number, along: number) => readonly ProfilePoint[]): BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const side = new Vector3();
  let along = 0;
  points.forEach((p, i) => {
    const prev = points[Math.max(0, i - 1)] ?? p;
    const next = points[Math.min(points.length - 1, i + 1)] ?? p;
    if (i > 0) {along += p.distanceTo(prev);}
    side.set(-(next.z - prev.z), 0, next.x - prev.x).normalize();
    const row = profile(i, along);
    row.forEach(([offset, height, u], k) => {
      position.push(p.x + side.x * offset, p.y + height, p.z + side.z * offset);
      uv.push(u, along);
      if (i > 0 && k > 0) {
        const b = i * row.length + k;
        const a = b - row.length;
        index.push(a - 1, a, b - 1, a, b, b - 1);
      }
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const VERTEX = `
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormal2;
void main() { vUv = uv; vNormal2 = normal; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`;

const FRAGMENT = `
uniform sampler2D uMap; uniform vec2 uRepeat; uniform vec3 uTint; uniform vec3 uSheen; uniform float uGloss; uniform float uBump;
uniform vec3 uLight; uniform vec3 uLightColor; uniform float uGain; uniform float uRadius; uniform vec3 uShadow; uniform float uMacro; uniform float uDetail;
varying vec2 vUv; varying vec3 vWorld; varying vec3 vNormal2;
${HAZE_GLSL}
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + vec2(1.0), vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main() {
  vec3 ray = vWorld - cameraPosition; float d = length(ray); ray /= d;
  vec3 t = texture2D(uMap, vUv * uRepeat).rgb;
  float close = uDetail * (1.0 - smoothstep(4.0, 22.0, d));
  if (close > 0.0) { t *= 1.0 + close * (soft(mat2(0.92, -0.39, 0.39, 0.92) * vWorld.xz * 8.0) * 0.45 + soft(mat2(0.8, 0.6, -0.6, 0.8) * vWorld.xz * 23.0) * 0.55 - 0.5); }
  float lum = dot(t, vec3(0.2126, 0.7152, 0.0722));
  vec3 n = normalize(vNormal2);
  if (!gl_FrontFacing) n = -n;
  n = normalize(n + vec3(dFdx(lum), 0.0, dFdy(lum)) * uBump / max(d * 0.02, 0.4));
  float patch_ = mix(1.0, 0.55 + 0.9 * (soft(vWorld.xz * 0.06) * 0.65 + soft(vWorld.xz * 0.21) * 0.35), uMacro);
  float sun = 0.62 + 0.55 * max(dot(n, normalize(uSunDir + vec3(0.0, 0.35, 0.0))), 0.0);
  vec3 c = t * uTint * patch_ * sun;
  vec3 bounce = reflect(ray, n);
  c += uSheen * pow(max(dot(normalize(bounce * vec3(1.0, 0.75, 1.0)), uSunDir), 0.0), uGloss) * (0.25 + lum * 1.6) * (0.3 + 0.7 * pow(1.0 - max(dot(-ray, n), 0.0), 2.0));
  vec3 away = vWorld - uLight;
  float k = 1.0 / (1.0 + dot(away, away) / (uRadius * uRadius));
  c += (t + 0.02) * uLightColor * uGain * k * k;
  vec2 foot = (vWorld.xz - uLight.xz - vec2(0.0, 0.35)) / vec2(0.62, 0.95);
  c *= 1.0 - uShadow * exp(-dot(foot, foot)) * step(uLight.y - 4.0, vWorld.y);
  gl_FragColor = vec4(mix(c, hazeColor(ray), hazeAmount(d)), 1.0);
}`;

export interface PathGroundLook {
  readonly map: Texture;
  /** Texture repeats per unit of u and per metre along. */
  readonly repeat: readonly [number, number];
  readonly haze: HazeUniforms;
  readonly light: CardLight;
  readonly tint?: string;
  readonly brightness?: number;
  /** Colour and tightness of the sun's streak along the surface. */
  readonly sheen?: string;
  readonly sheenStrength?: number;
  readonly gloss?: number;
  readonly bump?: number;
  readonly gain?: number;
  readonly radius?: number;
  /** Darkness of the contact shadow under the moving light (the runner), 0..1. */
  readonly shadow?: number;
  /** Large light and dark patches that hide the tiling, 0..1. */
  readonly macro?: number;
  /** Fine grain close to the eye, where the painting is stretched, 0..1. */
  readonly detail?: number;
}

/** Painted ground that shares the cards' haze and moving light, with a sun streak and a contact shadow. */
export function createPathGroundMaterial(look: PathGroundLook): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide,
    uniforms: {
      ...look.haze, uMap: { value: look.map }, uRepeat: { value: look.repeat }, uTint: { value: new Color(look.tint ?? '#ffffff').multiplyScalar(look.brightness ?? 1) },
      uSheen: { value: new Color(look.sheen ?? '#000000').multiplyScalar(look.sheenStrength ?? 1) }, uGloss: { value: look.gloss ?? 24 }, uBump: { value: look.bump ?? 0 },
      uLight: look.light.position, uLightColor: look.light.color, uGain: { value: look.gain ?? 0 }, uRadius: { value: look.radius ?? 2 },
      uShadow: { value: new Vector3().setScalar(look.shadow ?? 0) }, uMacro: { value: look.macro ?? 0 }, uDetail: { value: look.detail ?? 0 },
    },
  });
}
