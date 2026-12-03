import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';

const VERTEX = `
attribute vec2 aUv; varying vec2 vUv;
void main() { vUv = aUv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAGMENT = `
uniform vec3 uHead; uniform vec3 uEnd; uniform float uTime; uniform float uOpacity; uniform float uStrands; uniform float uSolid; uniform float uBody;
varying vec2 vUv;
float strand(float v, float u, float i) {
  float lane = (fract(i * 0.618) * 2.0 - 1.0) * 0.72;
  float c = lane * (1.0 - 0.35 * u) + 0.2 * sin(u * (5.0 + i) - uTime * 3.0 + i * 2.1) * smoothstep(0.0, 0.35, u);
  float w = mix(0.05, 0.014, u) * (1.0 + fract(i * 0.37));
  float x = (v - c) / w;
  return exp(-x * x) * smoothstep(1.0, 0.25 + 0.5 * fract(i * 0.71), u);
}
void main() {
  float u = vUv.x; float v = vUv.y;
  if (uSolid > 0.5) { gl_FragColor = vec4(1.0); return; }
  float edge = 1.0 - smoothstep(0.35, 1.0, abs(v));
  float sheet = edge * (0.24 + 0.14 * sin(v * 9.0 + u * 14.0 - uTime * 4.0) + 0.1 * sin(v * 21.0 - u * 9.0));
  float s = 0.0;
  for (float i = 1.0; i < 12.0; i += 1.0) { if (i > uStrands) break; s += strand(v, u, i); }
  float fade = pow(1.0 - u, 1.3);
  vec3 c = mix(uHead, uEnd, smoothstep(0.0, 0.75, u));
  float paint = edge * fade * uBody * (0.7 + 0.3 * sin(v * 7.0 + u * 10.0 - uTime * 4.0));
  gl_FragColor = vec4(c * (sheet + s * 0.85 * (1.0 - smoothstep(0.75, 1.0, abs(v)))) * fade * uOpacity + c * paint, paint);
}`;

export interface VeilLook {
  readonly head: string;
  readonly end: string;
  readonly opacity: number;
  /** Bright threads inside the sheet, up to 11. */
  readonly strands: number;
  /** Share of the sheet that covers what is behind it, so it also reads on a bright ground; 0 is pure light. */
  readonly body?: number;
}

export interface Veil {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** Writes the path from its pinned point with a half width per share of length, turned to `eye` if given. */
  write(points: readonly Vector3[], halfWidth: (share: number) => number, eye?: Vector3): void;
  setTime(time: number): void;
}

/** A light veil: one ribbon in the xy plane, pinned at its first point, made of a soft sheet with bright threads. */
export function createVeil(look: VeilLook, segments: number): Veil {
  const n = segments + 1;
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(n * 6), 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('aUv', new BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [i / segments, 1, i / segments, -1]).flat()), 2));
  geometry.setIndex(Array.from({ length: segments }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const time = { value: 0 };
  const material = new ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { uHead: { value: new Color(look.head) }, uEnd: { value: new Color(look.end) }, uTime: time, uOpacity: { value: look.opacity }, uStrands: { value: look.strands }, uSolid: { value: 0 }, uBody: { value: look.body ?? 0 } },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const side = new Vector3();
  const toEye = new Vector3();
  return {
    mesh,
    write(points, halfWidth, eye): void {
      if (points.length !== n) {throw new Error(`a veil of ${segments} segments needs ${n} points, got ${points.length}`);}
      points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)] ?? p;
        const b = points[Math.min(segments, i + 1)] ?? p;
        if (eye) {
          side.subVectors(b, a).cross(toEye.subVectors(eye, p)).normalize().multiplyScalar(halfWidth(i / segments));
          position.setXYZ(i * 2, p.x + side.x, p.y + side.y, p.z + side.z);
          position.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y, p.z - side.z);
          return;
        }
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const w = halfWidth(i / segments) / len;
        position.setXYZ(i * 2, p.x - (b.y - a.y) * w, p.y + (b.x - a.x) * w, p.z);
        position.setXYZ(i * 2 + 1, p.x + (b.y - a.y) * w, p.y - (b.x - a.x) * w, p.z);
      });
      position.needsUpdate = true;
    },
    setTime(t): void {time.value = t;},
  };
}
