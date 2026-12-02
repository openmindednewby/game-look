import { BackSide, Color, DoubleSide, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three';
import type { Vec3 } from '../types';

export interface RimMaterialOptions {
  readonly color: string | Color;
  readonly rim: string | Color;
  readonly rimStrength: number;
  readonly rimPower: number;
  readonly backLightDir?: Vec3;
  readonly fog?: boolean;
}

const DEFAULT_BACK_LIGHT: Vec3 = [0, 0.3, -1];

const RIM_VERTEX = `
#include <fog_pars_vertex>
varying vec3 vNormalW;
varying vec3 vViewW;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewW = normalize(cameraPosition - world.xyz);
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const RIM_FRAGMENT = `
#include <fog_pars_fragment>
uniform vec3 baseColor;
uniform vec3 rimColor;
uniform float rimPower;
uniform vec3 lightDir;
varying vec3 vNormalW;
varying vec3 vViewW;
void main() {
  vec3 n = normalize(vNormalW);
  if (!gl_FrontFacing) n = -n;
  float fres = pow(1.0 - clamp(dot(n, normalize(vViewW)), 0.0, 1.0), rimPower);
  float facing = 0.25 + 0.75 * clamp(dot(n, lightDir) * 0.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(baseColor + rimColor * fres * facing, 1.0);
  #include <fog_fragment>
}`;

const OUTLINE_VERTEX = `
#include <fog_pars_vertex>
uniform float width;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position + normal * width, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const OUTLINE_FRAGMENT = `
#include <fog_pars_fragment>
uniform vec3 color;
void main() {
  gl_FragColor = vec4(color, 1.0);
  #include <fog_fragment>
}`;

/** Unlit silhouette material with a fresnel back-light rim (lit edges on figures and trunks), fog-aware. */
export function createRimMaterial(o: RimMaterialOptions): ShaderMaterial {
  const dir = new Vector3(...(o.backLightDir ?? DEFAULT_BACK_LIGHT)).normalize();
  return new ShaderMaterial({
    vertexShader: RIM_VERTEX,
    fragmentShader: RIM_FRAGMENT,
    uniforms: UniformsUtils.merge([UniformsLib.fog, {
      baseColor: { value: new Color(o.color) },
      rimColor: { value: new Color(o.rim).multiplyScalar(o.rimStrength) },
      rimPower: { value: o.rimPower },
      lightDir: { value: dir },
    }]),
    fog: o.fog ?? true,
    side: DoubleSide,
  });
}

/** Inverted-hull ink outline: a second mesh with the same geometry and this material draws a drawn edge. */
export function createOutlineMaterial(color: string | Color, width: number, fog = true): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: OUTLINE_VERTEX,
    fragmentShader: OUTLINE_FRAGMENT,
    uniforms: UniformsUtils.merge([UniformsLib.fog, { color: { value: new Color(color) }, width: { value: width } }]),
    fog,
    side: BackSide,
  });
}
