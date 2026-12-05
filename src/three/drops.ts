import { BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Matrix4, ShaderMaterial, type Vector3 } from 'three';

/** Colours of a drop: its body, its bright rim and the spot of light in it. */
export interface DropLook { readonly body: string; readonly rim: string; readonly glow: number }

/** One drop; it stretches from where it was a moment `before`, and `foam` 1 is all rim colour. */
export interface Drop { readonly at: Vector3; readonly before: Vector3; readonly size: number; readonly foam: number }

export interface Drops { readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>; write(drops: readonly Drop[]): void }

/** Solid round drops of liquid or foam that face the camera and stretch as they fly, in one draw. */
export function createDrops(look: DropLook, capacity: number): Drops {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const material = new ShaderMaterial({
    uniforms: { uBody: { value: new Color(look.body) }, uRim: { value: new Color(look.rim) }, uGlow: { value: look.glow } },
    vertexShader: `
varying vec2 vAt; varying float vFoam;
void main() {
  vec3 a = instanceMatrix[0].xyz; vec3 b = instanceMatrix[1].xyz; float size = instanceMatrix[2].x; vFoam = instanceMatrix[2].y; vAt = position.xy;
  vec3 eye = normalize(cameraPosition - a); vec3 way = a - b; way -= eye * dot(way, eye); float fast = length(way); vec3 up = fast > 1e-4 ? way / fast : vec3(0.0, 1.0, 0.0); vec3 side = normalize(cross(up, eye));
  gl_Position = projectionMatrix * viewMatrix * vec4(a + side * position.x * size + up * (position.y * size - (0.5 - 0.5 * position.y) * min(fast, size * 3.0)), 1.0);
}`,
    fragmentShader: `
uniform vec3 uBody; uniform vec3 uRim; uniform float uGlow; varying vec2 vAt; varying float vFoam;
void main() {
  float thin = 0.55 + 0.45 * smoothstep(-1.0, 0.0, vAt.y); vec2 q = vec2(vAt.x / thin, vAt.y); float r = dot(q, q); if (r > 1.0) discard;
  float spot = smoothstep(0.3, 0.05, length(q - vec2(-0.25, 0.35))); vec3 c = mix(uBody * (0.7 + 0.5 * vAt.y), uRim, max(vFoam, smoothstep(0.45, 0.95, r))); gl_FragColor = vec4((c + spot * (1.0 - vFoam)) * uGlow, 1.0);
}`,
  });
  const mesh = new InstancedMesh(g, material, capacity);
  mesh.frustumCulled = false;
  const m = new Matrix4();
  return {
    mesh,
    write(drops): void {
      mesh.count = Math.min(capacity, drops.length);
      mesh.visible = mesh.count > 0;
      drops.slice(0, capacity).forEach(({ at, before, size, foam }, i) => { mesh.setMatrixAt(i, m.fromArray([at.x, at.y, at.z, 0, before.x, before.y, before.z, 0, size, foam, 0, 0, 0, 0, 0, 1])); });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
