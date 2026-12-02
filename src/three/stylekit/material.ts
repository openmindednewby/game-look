import { BackSide, Color, FrontSide, Mesh, ShaderMaterial, SphereGeometry, UniformsLib, UniformsUtils, Vector3 } from 'three';
import type { EnvRecipe, ShadeRecipe } from '../../style';

const VERT = `
attribute vec3 aColor;
attribute float aGlow;
uniform float uOutline;
varying vec3 vColor;
varying float vGlow;
varying vec3 vNormal;
varying vec3 vView;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 model = modelMatrix;
#ifdef USE_INSTANCING
  model = modelMatrix * instanceMatrix;
#endif
  vec4 wp = model * vec4(position + normal * uOutline, 1.0);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  vNormal = normalize(mat3(model) * normal);
  vView = cameraPosition - wp.xyz;
  vColor = aColor;
  vGlow = aGlow;
#include <fog_vertex>
}`;

const FRAG = `
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform vec3 uSkyAmb;
uniform vec3 uGroundAmb;
uniform vec3 uRimColor;
uniform float uRimPow;
uniform float uRimStr;
uniform float uBands;
uniform float uWrap;
uniform float uSpec;
uniform float uGlowBoost;
uniform float uFlat;
uniform vec3 uShadowTint;
uniform float uLine;
uniform vec3 uLineColor;
varying vec3 vColor;
varying float vGlow;
varying vec3 vNormal;
varying vec3 vView;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 col = uLineColor;
  if (uLine < 0.5) {
    vec3 n = normalize(vNormal);
    if (uFlat > 0.5) n = normalize(cross(dFdx(vView), dFdy(vView)));
    vec3 v = normalize(vView);
    float d = clamp((dot(n, uKeyDir) + uWrap) / (1.0 + uWrap), 0.0, 1.0);
    if (uBands > 0.5) {
      float x = d * uBands;
      d = (floor(x) + smoothstep(0.42, 0.58, fract(x))) / uBands;
    }
    vec3 amb = mix(uGroundAmb, uSkyAmb, n.y * 0.5 + 0.5);
    col = vColor * (amb + uKeyColor * d) * mix(uShadowTint, vec3(1.0), d);
    if (uSpec > 0.0) {
      float s = pow(max(dot(n, normalize(uKeyDir + v)), 0.0), uSpec);
      col += uKeyColor * smoothstep(0.45, 0.55, s) * 0.45;
    }
    float r = pow(1.0 - max(dot(n, v), 0.0), uRimPow);
    if (uBands > 0.5) r = smoothstep(0.4, 0.5, r);
    col += uRimColor * r * uRimStr;
    col += vColor * vGlow * uGlowBoost;
  }
  gl_FragColor = vec4(col, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`;

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FRAG = `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunSize;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 c = d.y > 0.0 ? mix(uHorizon, uZenith, pow(d.y, 0.35)) : mix(uHorizon, uGround, pow(-d.y, 0.35));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSunColor * (smoothstep(1.0 - uSunSize * 0.02, 1.0 - uSunSize * 0.012, s) * 2.0 + pow(s, 12.0) * 0.45 + pow(s, 3.0) * 0.12);
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

export interface StyleMaterialOptions {
  readonly line?: boolean;
  readonly terrain?: boolean;
}

/** The lit material of a style (bands, rim, spec, glow, facets), or its inverted-hull outline. */
export function createStyleMaterial(shade: ShadeRecipe, env: EnvRecipe, o: StyleMaterialOptions = {}): ShaderMaterial {
  const line = o.line === true && shade.outline !== null;
  const terrain = o.terrain === true;
  return new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, {
      uKeyDir: { value: new Vector3(...env.key.dir).normalize() },
      uKeyColor: { value: new Color(env.key.color).multiplyScalar(env.key.intensity) },
      uSkyAmb: { value: new Color(env.ambient.sky) },
      uGroundAmb: { value: new Color(env.ambient.ground) },
      uRimColor: { value: new Color(shade.rim.color) },
      uRimPow: { value: shade.rim.power },
      uRimStr: { value: terrain ? 0 : shade.rim.strength },
      uBands: { value: shade.bands },
      uWrap: { value: shade.wrap },
      uSpec: { value: terrain ? 0 : shade.spec },
      uGlowBoost: { value: shade.glowBoost },
      uFlat: { value: shade.flat ? 1 : 0 },
      uShadowTint: { value: new Color(shade.shadowTint) },
      uLine: { value: line ? 1 : 0 },
      uLineColor: { value: new Color(shade.outline?.color ?? '#000000') },
      uOutline: { value: line ? shade.outline?.width ?? 0 : 0 },
    }]),
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
    side: line ? BackSide : FrontSide,
  });
}

/** A camera-locked gradient sky with a sun disk and halo, drawn behind everything. */
export function createGradientSky(env: EnvRecipe): Mesh {
  const s = env.sky;
  const m = new Mesh(new SphereGeometry(1, 32, 16), new ShaderMaterial({
    uniforms: {
      uZenith: { value: new Color(s.zenith) }, uHorizon: { value: new Color(s.horizon) }, uGround: { value: new Color(s.ground) },
      uSunDir: { value: new Vector3(...s.sunDir).normalize() }, uSunColor: { value: new Color(s.sunColor) }, uSunSize: { value: s.sunSize },
    },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: BackSide, depthWrite: false,
  }));
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}
