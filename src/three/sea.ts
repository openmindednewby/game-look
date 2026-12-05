import { Color, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, PlaneGeometry, RepeatWrapping, RGBAFormat, ShaderMaterial, type Texture, Vector2, Vector3, Vector4 } from 'three';
import { paintWaveTile, type WaveTile } from '../wave-tile';
import { HAZE_GLSL, type HazeUniforms } from './haze';

const ANISOTROPY = 4;

/** The waves of `paintWaveTile` as a repeating texture. */
export function createWaveTexture(tile: WaveTile): DataTexture {
  const t = new DataTexture(paintWaveTile(tile), tile.pixels, tile.pixels, RGBAFormat);
  Object.assign(t, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: ANISOTROPY, needsUpdate: true });
  return t;
}

/** The middle of a path at every step along -z, so water can lap at its sides. */
export interface ShorePath { readonly from: number; readonly step: number; readonly middles: readonly number[]; readonly halfWidth: number }

/** A far thing seen in the water: its picture, with premultiplied alpha. */
export interface SeaPicture { readonly map: Texture; readonly strength: number }

export interface SeaLook {
  readonly deep: string; readonly shallow: string; readonly foam: string;
  readonly shelf: number;
  readonly waves: Texture; readonly tilesPerMetre: number; readonly steep: number;
  readonly net: Texture;
  readonly sky: Texture; readonly skyAzimuth: number; readonly skyLow: number; readonly skyHigh: number; readonly skyStrength: number;
  readonly glitter: string; readonly glitterStrength: number;
  readonly level: number; readonly size: number;
  readonly shore: ShorePath;
  readonly picture?: SeaPicture;
}

export interface Sea {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  /** Keeps the water round the eye and the far picture at the place where that thing stands. */
  update(time: number, eye: Vector3, picture?: { readonly foot: Vector3; readonly width: number; readonly height: number }): void;
}

const VERTEX = `
varying vec3 vWorld;
void main() { vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`;

const FRAGMENT = `
uniform sampler2D uWaves; uniform sampler2D uNet; uniform sampler2D uSkyMap; uniform sampler2D uShore; uniform vec3 uShallow; uniform vec3 uDeepSea; uniform vec3 uFoam; uniform vec3 uGlitter;
uniform vec4 uSea; uniform vec3 uShoreShape; uniform vec4 uSkyShape; uniform float uTime; varying vec3 vWorld;
#ifdef PICTURE
uniform sampler2D uPicture; uniform vec3 uFoot; uniform vec3 uPictureSize;
#endif
${HAZE_GLSL}
void main() {
  vec3 ray = vWorld - cameraPosition; float d = length(ray); ray /= d; vec2 p = vWorld.xz;
  vec4 slow = texture2D(uWaves, p * uSea.x + uTime * vec2(0.006, 0.014)); vec4 quick = texture2D(uWaves, p.yx * uSea.x * 3.3 + slow.xy * 0.05 - uTime * vec2(0.03, 0.017));
  vec2 slope = (slow.xy - 0.5) * 1.2 + (quick.xy - 0.5) * 0.8 * smoothstep(130.0, 10.0, d); float tall = slow.z * 0.65 + quick.z * 0.35;
  vec3 n = normalize(vec3(-slope.x * uSea.y, 1.0, -slope.y * uSea.y));
  float off = abs(p.x - texture2D(uShore, vec2((-p.y - uShoreShape.x) * uShoreShape.y, 0.5)).r) - uShoreShape.z;
  float shelf = exp(-max(off, 0.0) / uSea.z); vec3 body = mix(uDeepSea, uShallow, shelf) * (0.72 + 0.56 * tall);
  vec4 net = texture2D(uNet, p * 0.11 + slope * 0.16 + uTime * vec2(0.01, 0.006)); float line = 1.0 - smoothstep(0.02, 0.13, net.r);
  body += uShallow * line * line * shelf * smoothstep(45.0, 5.0, d) * 0.45;
  vec3 back = reflect(ray, n); back.y = abs(back.y) + 0.01; float rise = back.y / max(length(back.xz), 0.001);
  vec3 sky = texture2D(uSkyMap, clamp(vec2(atan(back.x, -back.z) / uSkyShape.x + 0.5, (rise - uSkyShape.y) / (uSkyShape.z - uSkyShape.y)), 0.002, 0.998)).rgb;
  sky = mix(sky, hazeColor(back), 0.9 * exp(-rise * 14.0)) * uSkyShape.w;
  #ifdef PICTURE
    vec3 far = uFoot - vWorld; vec2 toward = normalize(far.xz); float go = dot(far.xz, toward) / max(dot(back.xz, toward), 0.05); vec2 hit = vec2(dot((vWorld.xz + back.xz * go - uFoot.xz), vec2(-toward.y, toward.x)), vWorld.y + back.y * go - uFoot.y) / uPictureSize.xy;
    vec4 seen = texture2D(uPicture, vec2(hit.x + 0.5, hit.y)) * step(abs(hit.x), 0.499) * step(abs(hit.y - 0.5), 0.499); sky = mix(sky, seen.rgb / max(seen.a, 0.01), seen.a * uPictureSize.z);
  #endif
  float flat1 = max(dot(-ray, n), 0.0); float mirror = 0.04 + 0.96 * pow(1.0 - flat1, 4.0);
  vec3 c = mix(body, sky, clamp(mirror, 0.0, 0.93));
  float toSun = max(dot(normalize(back * vec3(1.0, 0.45, 1.0)), normalize(uSunDir * vec3(1.0, 0.45, 1.0))), 0.0); c += uGlitter * (pow(toSun, 420.0) * 1.6 + 0.35 * pow(toSun, 40.0) * smoothstep(0.6, 0.95, quick.a));
  float lap = 0.5 * sin(uTime * 0.9 + p.y * 0.35) + 0.35 * sin(p.y * 0.83 - uTime * 0.6); float foam = 0.0;
  if (off < 9.0) { float edge1 = off - 0.35 - 0.35 * lap; float edge2 = off - 2.1 - 0.9 * lap - 1.1 * (tall - 0.5); float edge3 = off - 4.6 - 1.2 * lap - 2.0 * (slow.z - 0.5);
    float lace = smoothstep(0.35, 0.05, net.r + 0.25 * (quick.z - 0.5)); foam = smoothstep(0.3, 0.0, abs(edge1)) * (0.45 + 0.55 * lace) + smoothstep(0.12, 0.0, abs(edge2)) * 0.7 * smoothstep(0.3, 0.6, quick.z + 0.2) + 0.22 * lace * smoothstep(-0.2, -1.0, edge2) * smoothstep(-0.6, 0.3, off) + smoothstep(0.16, 0.0, abs(edge3)) * 0.4 * smoothstep(0.4, 0.65, quick.z); }
  foam += smoothstep(0.80, 0.9, slow.z * 0.6 + quick.z * 0.4) * 0.6 * smoothstep(170.0, 30.0, d) * smoothstep(1.0, 6.0, off);
  c = mix(c, uFoam, clamp(foam, 0.0, 0.94));
  c = mix(c, hazeColor(ray), hazeAmount(d) * 0.75); c = mistOver(c, ray, d, vWorld.y);
  gl_FragColor = vec4(c, clamp(max(smoothstep(-1.0, 0.9, off), foam), 0.16, 1.0));
}`;

/** Open water round a path in one draw: waves, mirrored sky and one far thing, foam lines at the shore. */
export function createSea(look: SeaLook, haze: HazeUniforms): Sea {
  const { shore } = look;
  const middles = new DataTexture(new Float32Array(shore.middles.flatMap((x) => [x, 0, 0, 1])), shore.middles.length, 1, RGBAFormat, FloatType);
  Object.assign(middles, { minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true });
  if (shore.middles.length < 2) {middles.minFilter = NearestFilter;}
  const foot = new Vector3();
  const pictureSize = new Vector3(1, 1, look.picture?.strength ?? 0);
  const time = { value: 0 };
  const material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: true, defines: look.picture ? { PICTURE: '' } : {},
    uniforms: {
      ...haze, uTime: time, uWaves: { value: look.waves }, uNet: { value: look.net }, uSkyMap: { value: look.sky }, uShore: { value: middles },
      uShallow: { value: new Color(look.shallow) }, uDeepSea: { value: new Color(look.deep) }, uFoam: { value: new Color(look.foam) }, uGlitter: { value: new Color(look.glitter).multiplyScalar(look.glitterStrength) },
      uSea: { value: new Vector4(look.tilesPerMetre, look.steep, look.shelf, 0) }, uShoreShape: { value: new Vector3(shore.from, 1 / (shore.step * shore.middles.length), shore.halfWidth) },
      uSkyShape: { value: new Vector4(look.skyAzimuth, look.skyLow, look.skyHigh, look.skyStrength) },
      ...(look.picture ? { uPicture: { value: look.picture.map }, uFoot: { value: foot }, uPictureSize: { value: pictureSize } } : {}),
    },
  });
  const mesh = new Mesh(new PlaneGeometry(look.size, look.size).rotateX(-Math.PI / 2), material);
  mesh.frustumCulled = false;
  const at = new Vector2();
  return {
    mesh,
    update(t, eye, picture): void {
      time.value = t;
      at.set(eye.x, eye.z);
      mesh.position.set(at.x, look.level, at.y);
      if (picture) {
        foot.copy(picture.foot);
        pictureSize.setX(picture.width).setY(picture.height);
      }
    },
  };
}
