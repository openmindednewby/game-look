import { BackSide, Mesh, ShaderMaterial, SphereGeometry, type Texture } from 'three';
import { HAZE_GLSL, type HazeUniforms } from './haze';

const VERTEX = `
varying vec3 vRay;
void main() { vRay = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`;

const FRAGMENT = `
uniform sampler2D uMap; uniform float uAzimuth; uniform vec2 uRange; varying vec3 vRay;
${HAZE_GLSL}
void main() {
  vec3 ray = normalize(vRay);
  float rise = ray.y / max(length(ray.xz), 0.001);
  vec2 uv = vec2(atan(ray.x, -ray.z) / uAzimuth + 0.5, (rise - uRange.x) / (uRange.y - uRange.x));
  vec3 c = texture2D(uMap, clamp(uv, 0.001, 0.999)).rgb;
  gl_FragColor = vec4(mix(c, hazeColor(ray), 0.9 * exp(-max(rise, 0.0) * 22.0)), 1.0);
}`;

/** How much of the sky the painting covers: its width in radians and its height as the tangent of elevation. */
export interface SkyDomeLook { readonly azimuth: number; readonly low: number; readonly high: number; readonly radius: number }

/** A painted sky ahead of the camera that melts into the shared haze at the horizon; move it with the camera. */
export function createSkyDome(map: Texture, haze: HazeUniforms, look: SkyDomeLook): Mesh<SphereGeometry, ShaderMaterial> {
  const mesh = new Mesh(new SphereGeometry(look.radius, 24, 16), new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: BackSide, depthWrite: false,
    uniforms: { ...haze, uMap: { value: map }, uAzimuth: { value: look.azimuth }, uRange: { value: [look.low, look.high] } },
  }));
  mesh.frustumCulled = false;
  return mesh;
}
