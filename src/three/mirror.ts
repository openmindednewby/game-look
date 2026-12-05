import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, Plane, PlaneGeometry, RepeatWrapping, RGBAFormat, RGBFormat, type Scene, ShaderMaterial, type Texture, UnsignedInt101111Type, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { rippleTile } from '../fork-math';
import { HAZE_GLSL, type HazeUniforms } from './haze';

export interface MirrorLook { readonly height: number; readonly share: number; readonly keepBelow?: number }
export interface Mirror {
  readonly uniforms: { readonly uMirror: { value: Texture }; readonly uMirrorAt: { value: Matrix4 } };
  setSize(width: number, height: number): void;
  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void;
}

export const ONLY_DIRECT = 1;
const HALF = 0.5;
const BYTE = 255;
const LEAST = 8;

export function createMirror(look: MirrorLook): Mirror {
  const target = new WebGLRenderTarget(LEAST, LEAST, { type: UnsignedInt101111Type, format: RGBFormat, minFilter: LinearFilter, magFilter: LinearFilter });
  const seen = new PerspectiveCamera();
  const at = new Matrix4();
  const half = new Matrix4().set(HALF, 0, 0, HALF, 0, HALF, 0, HALF, 0, 0, HALF, HALF, 0, 0, 0, 1);
  const [eye, aim, plane, cut, corner] = [new Vector3(), new Vector3(), new Plane(), new Vector4(), new Vector4()];
  return {
    uniforms: { uMirror: { value: target.texture }, uMirrorAt: { value: at } },
    setSize(width, height): void {target.setSize(Math.max(LEAST, Math.round(width * look.share)), Math.max(LEAST, Math.round(height * look.share)));},
    render(renderer, scene, camera): void {
      const e = camera.matrixWorld.elements;
      eye.setFromMatrixPosition(camera.matrixWorld);
      aim.set(-e[8], -e[9], -e[10]).add(eye);
      seen.up.set(e[4], -e[5], e[6]);
      seen.position.set(eye.x, 2 * look.height - eye.y, eye.z);
      seen.lookAt(aim.x, 2 * look.height - aim.y, aim.z);
      seen.updateMatrixWorld();
      seen.projectionMatrix.copy(camera.projectionMatrix);
      at.copy(half).multiply(seen.projectionMatrix).multiply(seen.matrixWorldInverse);
      plane.setFromNormalAndCoplanarPoint(aim.set(0, 1, 0), eye.set(0, look.height - (look.keepBelow ?? 0), 0)).applyMatrix4(seen.matrixWorldInverse);
      cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const p = seen.projectionMatrix.elements;
      corner.set((Math.sign(cut.x) + p[8]) / p[0], (Math.sign(cut.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
      cut.multiplyScalar(2 / cut.dot(corner));
      p[2] = cut.x; p[6] = cut.y; p[10] = cut.z + 1; p[14] = cut.w;
      seen.projectionMatrixInverse.copy(seen.projectionMatrix).invert();
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, seen);
      renderer.setRenderTarget(before);
    },
  };
}

export function createRippleTexture(size = 128, waves = 22, seed = 5): DataTexture {
  const flat = rippleTile(size, waves, seed);
  const bytes = new Uint8Array(size * size * 4).fill(BYTE);
  flat.forEach((v, i) => {bytes[Math.floor(i / 3) * 4 + (i % 3)] = Math.max(0, Math.min(BYTE, Math.round((v * HALF + HALF) * BYTE)));});
  const t = new DataTexture(bytes, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export interface MirrorWaterLook {
  readonly deep: string;
  readonly sheen: string;
  readonly tint: string;
  readonly strength: number;
  readonly leastMirror: number;
  readonly ripple: number;
  readonly tilesPerMetre: number;
  readonly streak: number;
  readonly drift: number;
  readonly lampStrength: number;
  readonly lampReach: number;
  readonly haze?: number;
}

export interface MirrorWaterParts { readonly mirror: Mirror; readonly haze: HazeUniforms; readonly ripple: Texture; readonly light: Readonly<Record<string, { value: unknown }>> }
export interface MirrorWater { readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>; follow(eye: Vector3, time: number): void }

const WATER_VERTEX = `
uniform mat4 uMirrorAt; varying vec4 vSeen; varying vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vSeen = uMirrorAt * w; gl_Position = projectionMatrix * viewMatrix * w; }`;

const WATER_FRAGMENT = `
uniform sampler2D uMirror; uniform sampler2D uRipple; uniform vec3 uDeepWater; uniform vec3 uSheen; uniform vec3 uTint; uniform vec4 uShape; uniform vec4 uMove; uniform float uTime; uniform vec3 uLamp; uniform vec3 uLampColor; uniform float uHazeScale;
varying vec4 vSeen; varying vec3 vWorld;
${HAZE_GLSL}
void main() {
  vec3 ray = vWorld - cameraPosition; float d = length(ray); ray /= d; vec2 at = vWorld.xz * uShape.x;
  vec3 a = texture2D(uRipple, at + uTime * uMove.y * vec2(0.6, 1.0)).rgb * 2.0 - 1.0; vec3 b = texture2D(uRipple, at * 0.31 - uTime * uMove.y * vec2(0.5, -0.3)).rgb * 2.0 - 1.0;
  float rough = smoothstep(-0.55, 0.35, b.z); vec2 slope = (a.xy * 0.6 + b.xy * 0.7) * uShape.y * mix(0.25, 1.0, rough);
  vec2 uv = vSeen.xy / vSeen.w + slope / (1.0 + d * 0.03) * vec2(0.5, 1.0); vec2 drawn = vec2(0.0, uMove.x * (0.4 + rough)) / (1.0 + d * 0.012);
  vec3 seen = texture2D(uMirror, uv).rgb * 0.5 + texture2D(uMirror, uv + drawn).rgb * 0.3 + texture2D(uMirror, uv - drawn * 0.8).rgb * 0.2;
  vec3 n = normalize(vec3(-slope.x * 1.6, 1.0, -slope.y * 1.6)); float graze = 1.0 - max(dot(n, -ray), 0.0);
  vec3 c = uDeepWater * (0.7 + 0.5 * a.z) + seen * uTint * mix(uShape.w, 1.0, pow(graze, 3.0)) * uShape.z; c += uSheen * pow(graze, 5.0) * (0.25 + 0.25 * rough);
  vec3 toLamp = uLamp - vWorld; vec3 h = normalize(normalize(toLamp) - ray); c += uLampColor * uMove.z * pow(max(dot(n, h), 0.0), 60.0) / (1.0 + dot(toLamp, toLamp) / (uMove.w * uMove.w));
  c = mix(c, hazeColor(ray), hazeAmount(d) * uHazeScale); gl_FragColor = vec4(clamp(mistOver(c, ray, d, vWorld.y), 0.0, 32.0), 1.0);
}`;

export function createMirrorWater(look: MirrorWaterLook, parts: MirrorWaterParts, place: { readonly level: number; readonly size: number }): MirrorWater {
  const uTime = { value: 0 };
  const material = new ShaderMaterial({
    vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT,
    uniforms: {
      ...parts.haze, ...parts.mirror.uniforms, uRipple: { value: parts.ripple }, uDeepWater: { value: new Color(look.deep) }, uSheen: { value: new Color(look.sheen) }, uTint: { value: new Color(look.tint) }, uTime, uHazeScale: { value: look.haze ?? 1 },
      uShape: { value: new Vector4(look.tilesPerMetre, look.ripple, look.strength, look.leastMirror) }, uMove: { value: new Vector4(look.streak, look.drift, look.lampStrength, look.lampReach) }, uLamp: parts.light['uLamp'] ?? { value: new Vector3() }, uLampColor: parts.light['uLampColor'] ?? { value: new Color() },
    },
  });
  const mesh = new Mesh(new PlaneGeometry(place.size, place.size).rotateX(-Math.PI / 2), material);
  mesh.position.y = place.level;
  mesh.frustumCulled = false;
  mesh.layers.set(ONLY_DIRECT);
  return { mesh, follow(eye, time): void {mesh.position.x = eye.x; mesh.position.z = eye.z; uTime.value = time;} };
}
