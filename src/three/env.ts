import {
  BackSide,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  type Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { FogLook, LightLook, SkyLook, Vec3 } from '../types';

const SKY_WIDTH_SEGMENTS = 48;
const SKY_HEIGHT_SEGMENTS = 24;
const KEY_DISTANCE = 60;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_EXTENT = 70;
const SHADOW_BIAS = -0.0004;

const SKY_VERTEX = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FRAGMENT = `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 groundColor;
uniform vec3 sunColor;
uniform vec3 sunDir;
uniform float sunSize;
uniform float sunIntensity;
uniform float glowPower;
uniform float glowStrength;
uniform float horizonSharpness;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h > 0.0
    ? mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), horizonSharpness))
    : mix(horizon, groundColor, clamp(-h * 6.0, 0.0, 1.0));
  float c = dot(d, normalize(sunDir));
  float disc = smoothstep(cos(sunSize), cos(sunSize * 0.8), c);
  float glow = pow(max(c, 0.0), glowPower) * glowStrength;
  float haze = exp(-abs(h) * 9.0) * pow(max(c, 0.0), 2.0) * glowStrength * 0.6;
  col += sunColor * (disc * sunIntensity + glow + haze);
  gl_FragColor = vec4(col, 1.0);
}`;

function vec(v: Vec3): Vector3 {
  return new Vector3(v[0], v[1], v[2]).normalize();
}

/** Builds a camera-independent gradient sky dome with a sun disc, glow and horizon haze, drawn behind everything. */
export function createSky(sky: SkyLook, radius: number): Mesh {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new Color(sky.zenith) },
      horizon: { value: new Color(sky.horizon) },
      groundColor: { value: new Color(sky.ground) },
      sunColor: { value: new Color(sky.sunColor) },
      sunDir: { value: vec(sky.sunDir) },
      sunSize: { value: sky.sunSize },
      sunIntensity: { value: sky.sunIntensity },
      glowPower: { value: sky.glowPower },
      glowStrength: { value: sky.glowStrength },
      horizonSharpness: { value: sky.horizonSharpness },
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
  });
  const mesh = new Mesh(new SphereGeometry(radius, SKY_WIDTH_SEGMENTS, SKY_HEIGHT_SEGMENTS), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

export interface LightRig {
  readonly key: DirectionalLight;
  readonly fill: HemisphereLight;
  readonly rim: DirectionalLight | null;
}

/** Applies linear fog and the one-key-light rig (key, hemisphere fill, optional rim) to a scene. */
export function applyLookRig(scene: Scene, fog: FogLook, light: LightLook): LightRig {
  scene.fog = new Fog(new Color(fog.color), fog.near, fog.far);
  scene.background = new Color(fog.color);
  const fill = new HemisphereLight(new Color(light.hemiSky), new Color(light.hemiGround), light.hemiIntensity);
  const key = new DirectionalLight(new Color(light.key), light.keyIntensity);
  key.position.copy(vec(light.keyDir).multiplyScalar(KEY_DISTANCE));
  if (light.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    key.shadow.camera.left = -SHADOW_EXTENT;
    key.shadow.camera.right = SHADOW_EXTENT;
    key.shadow.camera.top = SHADOW_EXTENT;
    key.shadow.camera.bottom = -SHADOW_EXTENT;
    key.shadow.camera.far = KEY_DISTANCE * 3;
    key.shadow.bias = SHADOW_BIAS;
  }
  scene.add(fill, key, key.target);
  let rim: DirectionalLight | null = null;
  if (light.rim) {
    rim = new DirectionalLight(new Color(light.rim.color), light.rim.intensity);
    rim.position.copy(vec(light.rim.dir).multiplyScalar(KEY_DISTANCE));
    scene.add(rim);
  }
  return { key, fill, rim };
}
