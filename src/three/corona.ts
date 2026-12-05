import { Color, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';

const VERTEX = `
varying vec2 vAt; uniform float uReach;
void main() { vAt = position.xy * uReach; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * uReach, 0.0, 1.0); }`;

const FRAGMENT = `
uniform vec3 uDark; uniform vec3 uHot; uniform vec3 uWarm; uniform vec3 uFar; uniform vec4 uShape; uniform vec4 uRays; uniform vec2 uToward; uniform float uReach; uniform float uTime; uniform float uStrength; uniform float uCover;
varying vec2 vAt;
float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cell(i), cell(i + vec2(1.0, 0.0)), f.x), mix(cell(i + vec2(0.0, 1.0)), cell(i + 1.0), f.x), f.y); }
void main() {
  float r = length(vAt); vec2 dir = vAt / max(r, 1e-4); float px = fwidth(r); float disc = 1.0 - smoothstep(1.0 - px, 1.0 + px, r); float out1 = max(r - 1.0, 0.0);
  float wide = max(uShape.x, px * 1.2); float rim = exp(-out1 * out1 / (wide * wide)); float air = exp(-out1 * uShape.y);
  float big = soft(dir * uRays.x + 11.0 + uTime * 0.06); float fine = soft(dir * uRays.x * 3.3 + 5.0 - uTime * 0.1); float far = 0.12 + big * big * 1.5 + 0.35 * fine * big;
  float toward = pow(max(dot(dir, uToward), 0.0), 14.0); far += toward * uShape.w;
  float ray = exp(-out1 / (uRays.y * far)) * smoothstep(0.1, 0.75, big * 0.55 + fine * 0.6) * (1.0 + toward * 0.8);
  vec3 light = uHot * rim + uWarm * air * uShape.z + mix(uWarm, uFar, smoothstep(0.0, uRays.y * 1.6, out1)) * ray * uRays.z;
  light *= smoothstep(uReach, uReach * 0.55, r) * uStrength * (1.0 - disc); float inner = exp(-(1.0 - min(r, 1.0)) / 0.035) * disc;
  gl_FragColor = vec4(light + (uDark + uWarm * inner * 0.22 * uStrength) * disc * uCover, clamp(disc * uCover + (1.0 - disc) * uRays.w * uStrength * (rim + 0.6 * ray), 0.0, 1.0));
}`;

/** A dark disc with a burning rim and streamers of light, as at a total eclipse. Lengths are in radii of the disc. */
export interface CoronaLook {
  readonly dark: string; readonly hot: string; readonly hotStrength: number; readonly warm: string; readonly warmStrength: number; readonly far: string; readonly farStrength: number;
  readonly rim: number;
  /** How fast the even glow round the rim ends, and its strength. */
  readonly glowFalls: number; readonly glow: number;
  readonly rays: { readonly count: number; readonly long: number; readonly strength: number; /** Share of the light that also covers what is behind, for bright ground. */ readonly cover: number };
  /** One side where the streamers reach further. */
  readonly toward?: { readonly direction: readonly [x: number, y: number]; readonly longer: number };
  /** How far out the light is drawn. */
  readonly reach: number;
}

export interface Corona { readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>; /** Puts the disc at `centre`, its plane across `normal`. */ place(centre: Vector3, normal: Vector3, radius: number): void; set(time: number, strength: number, cover: number): void }

const FORWARD = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);

/** One plane with a disc, its rim and its streamers in one draw. */
export function createCorona(look: CoronaLook): Corona {
  const [time, strength, cover] = [{ value: 0 }, { value: 1 }, { value: 1 }];
  const toward = new Vector2(...(look.toward?.direction ?? [0, 1])).normalize();
  const material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      uDark: { value: new Color(look.dark) }, uHot: { value: new Color(look.hot).multiplyScalar(look.hotStrength) }, uWarm: { value: new Color(look.warm).multiplyScalar(look.warmStrength) }, uFar: { value: new Color(look.far).multiplyScalar(look.farStrength) },
      uShape: { value: new Vector4(look.rim, look.glowFalls, look.glow, look.toward?.longer ?? 0) }, uRays: { value: new Vector4(look.rays.count, look.rays.long, look.rays.strength, look.rays.cover) }, uToward: { value: toward }, uReach: { value: look.reach }, uTime: time, uStrength: strength, uCover: cover,
    },
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  const [right, up, out] = [new Vector3(), new Vector3(), new Vector3()];
  return {
    mesh,
    place(centre, normal, radius): void {
      out.copy(normal).normalize();
      right.crossVectors(Math.abs(out.y) > 0.99 ? FORWARD : UP, out).normalize();
      up.crossVectors(out, right);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.makeBasis(right, up, out).scale(new Vector3(radius, radius, radius)).setPosition(centre);
      mesh.matrixWorldNeedsUpdate = true;
    },
    set(t, s, c): void { time.value = t; strength.value = s; cover.value = c; mesh.visible = s > 0.003; },
  };
}
