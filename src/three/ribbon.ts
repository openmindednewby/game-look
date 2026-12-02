import { BufferGeometry, Color, Float32BufferAttribute, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three';
import type { RibbonLook } from '../types';

const UP = new Vector3(0, 1, 0);

/** Builds a flat strip of the given width along a polyline; u runs across (0..1), v is metres along. */
export function buildRibbonGeometry(points: readonly Vector3[], width: number): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let travelled = 0;
  points.forEach((p, i) => {
    const prev = points[Math.max(0, i - 1)] as Vector3;
    const next = points[Math.min(points.length - 1, i + 1)] as Vector3;
    const forward = next.clone().sub(prev).normalize();
    const side = new Vector3().crossVectors(forward, UP).normalize().multiplyScalar(width / 2);
    if (i > 0) {travelled += p.distanceTo(prev);}
    const left = p.clone().sub(side);
    const right = p.clone().add(side);
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    uvs.push(0, travelled, 1, travelled);
    normals.push(0, 1, 0, 0, 1, 0);
    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

const RIBBON_VERTEX = `
#include <fog_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const RIBBON_FRAGMENT = `
#include <fog_pars_fragment>
uniform vec3 core;
uniform vec3 edge;
uniform vec3 edgeAlt;
uniform vec3 dash;
uniform float edgeWidth;
uniform float edgePeriod;
uniform float dashPeriod;
uniform float dashDuty;
uniform float glow;
varying vec2 vUv;
void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float aa = fwidth(across) * 1.5;
  float inEdge = smoothstep(1.0 - edgeWidth * 2.0 - aa, 1.0 - edgeWidth * 2.0, across);
  float alt = step(0.5, fract(vUv.y / max(edgePeriod, 0.001)));
  vec3 edgeCol = mix(edge, edgeAlt, alt);
  vec3 col = mix(core, edgeCol, inEdge);
  float dashOn = step(fract(vUv.y / max(dashPeriod, 0.001)), dashDuty) * (1.0 - smoothstep(0.035, 0.035 + aa, across));
  col = mix(col, dash, dashOn);
  gl_FragColor = vec4(col * glow, 1.0);
  #include <fog_fragment>
}`;

/** Creates the fog-aware ribbon-road material: core, alternating edge band, dashed centre, emissive glow for bloom. */
export function createRibbonMaterial(look: RibbonLook): ShaderMaterial {
  return new ShaderMaterial({
    fog: true,
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      {
        core: { value: new Color(look.core) },
        edge: { value: new Color(look.edge) },
        edgeAlt: { value: new Color(look.edgeAlt) },
        dash: { value: new Color(look.dash) },
        edgeWidth: { value: look.edgeWidth },
        edgePeriod: { value: look.edgePeriod },
        dashPeriod: { value: look.dashPeriod },
        dashDuty: { value: look.dashDuty },
        glow: { value: look.glow },
      },
    ]),
    vertexShader: RIBBON_VERTEX,
    fragmentShader: RIBBON_FRAGMENT,
  });
}
