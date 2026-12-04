import { AddEquation, BufferGeometry, Color, CustomBlending, DataTexture, DoubleSide, Float32BufferAttribute, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, type Object3D, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, RedFormat, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, type Texture, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { type BrushTile, type CrackTile, type HairFan, paintBrushTile, paintCrackTile, paintHairFan, paintPuff, paintSprinkleTile, type PuffTile, type SprinkleTile } from '../paint-tiles';
import type { TuftMesh } from '../tuft-math';
import { HAZE_GLSL, type HazeUniforms } from './haze';

const ANISOTROPY = 4;

/** The hair fan as a texture that thins out evenly with distance. */
export function createHairTexture(fan: HairFan): DataTexture {
  const t = new DataTexture(paintHairFan(fan), fan.pixels, fan.pixels, RGBAFormat);
  Object.assign(t, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: ANISOTROPY, needsUpdate: true });
  return t;
}

/** The brush strokes as a repeating one-channel texture, for `createModelledMaterial`. */
export function createBrushTexture(tile: BrushTile): DataTexture {
  const t = new DataTexture(paintBrushTile(tile), tile.pixels, tile.pixels, RedFormat);
  Object.assign(t, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: ANISOTROPY, needsUpdate: true });
  return t;
}

/** Flowers and blades as a repeating texture, for the `sprinkle` of `createModelledMaterial`. */
export function createSprinkleTexture(tile: SprinkleTile): DataTexture {
  const t = new DataTexture(paintSprinkleTile(tile), tile.pixels, tile.pixels, RGBAFormat);
  Object.assign(t, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: ANISOTROPY, needsUpdate: true });
  return t;
}

/** The net of cracks as a repeating texture, for the `cracks` of `createModelledMaterial`. */
export function createCrackTexture(tile: CrackTile): DataTexture {
  const t = new DataTexture(paintCrackTile(tile), tile.pixels, tile.pixels, RGBAFormat);
  Object.assign(t, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: ANISOTROPY, needsUpdate: true });
  return t;
}

/** A puff of smoke as a texture for path cards. */
export function createPuffTexture(tile: PuffTile): DataTexture {
  const t = new DataTexture(paintPuff(tile), tile.pixels, tile.pixels, RGBAFormat);
  Object.assign(t, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, needsUpdate: true });
  return t;
}

/** Geometry of `tuftBall` or of seeds added one by one. */
export function tuftGeometry(mesh: TuftMesh): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(mesh.position, 3));
  g.setAttribute('axis', new Float32BufferAttribute(mesh.axis, 3));
  g.setAttribute('hair', new Float32BufferAttribute(mesh.hair, 3));
  g.setAttribute('shade', new Float32BufferAttribute(mesh.shade, 1));
  g.setIndex(mesh.index);
  g.computeBoundingSphere();
  return g;
}

export interface TuftLook {
  readonly map: Texture;
  readonly haze: HazeUniforms;
  readonly middle: string;
  readonly hairTip: string;
  readonly stem: string;
  readonly stemHalfWidth: number;
  readonly glow: number;
  readonly cover: number;
  readonly hazeShare?: number;
  readonly farSideShade?: number;
  readonly seedDot?: number;
}

const VERTEX = `
attribute vec3 axis; attribute vec3 hair; attribute float shade; uniform float uStem; uniform float uBack;
varying vec3 vHair; varying float vShade; varying vec3 vWorld;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  vec3 w = (m * vec4(position, 1.0)).xyz; vec3 a = normalize(mat3(m) * axis); vec3 eye = normalize(isOrthographic ? vec3(0.0, 0.0, 1.0) : cameraPosition - w);
  if (hair.z != 0.0) { w += normalize(cross(a, eye) + 1e-4) * hair.z * uStem * length(m[0].xyz); }
  vHair = hair; vWorld = w; vShade = shade * mix(uBack, 1.0, smoothstep(-0.5, 0.35, dot(a, eye)));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uMap; uniform vec3 uInner; uniform vec3 uOuter; uniform vec3 uStemColor; uniform float uGlow; uniform float uBody; uniform float uHazeScale; uniform float uDot;
varying vec3 vHair; varying float vShade; varying vec3 vWorld;
${HAZE_GLSL}
void main() {
  float a = texture2D(uMap, vHair.xy).a; float r = length(vHair.xy - 0.5) * 2.0;
  vec3 c = mix(uInner, uOuter, smoothstep(0.05, 0.75, r)); a = min(1.0, a + uDot * exp(-r * r * 60.0));
  if (vHair.y == 0.0) { a = 0.75 * (1.0 - abs(vHair.z)); c = mix(uInner, uStemColor, smoothstep(0.0, 0.6, vHair.x)); }
  if (a < 0.004) discard;
  vec3 ray = vWorld - cameraPosition; float d = length(ray);
  c = mix(c * uGlow * vShade, hazeColor(ray / d), isOrthographic ? 0.0 : hazeAmount(d) * uHazeScale);
  gl_FragColor = vec4(c * a, a * uBody);
}`;

/** Material of seeds with fine glowing hairs; needs no sorting, works on plain and instanced meshes. */
export function createTuftMaterial(look: TuftLook): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      ...look.haze, uMap: { value: look.map }, uInner: { value: new Color(look.middle) }, uOuter: { value: new Color(look.hairTip) }, uStemColor: { value: new Color(look.stem) },
      uStem: { value: look.stemHalfWidth }, uGlow: { value: look.glow }, uBody: { value: look.cover }, uHazeScale: { value: look.hazeShare ?? 1 }, uBack: { value: look.farSideShade ?? 0.5 }, uDot: { value: look.seedDot ?? 0.5 },
    },
  });
}

/** Renders a glowing object once from the front into a picture for additive cards. */
export function bakeLightCard(renderer: WebGLRenderer, object: Object3D, half: number, pixels: number): Texture {
  const target = new WebGLRenderTarget(pixels, pixels, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const scene = new Scene();
  scene.add(object);
  const camera = new OrthographicCamera(-half, half, half, -half, 0.1, half * 6);
  camera.position.set(0, 0, half * 3);
  const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(), color: renderer.getClearColor(new Color()) };
  renderer.setRenderTarget(target);
  renderer.setClearColor('#000000', 1);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  scene.remove(object);
  return target.texture;
}
