import { AddEquation, AdditiveBlending, BufferGeometry, Color, CustomBlending, DetachedBindMode, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SkinnedMesh, type Vector3 } from 'three';
import { streakColumns } from '../surface-parts';

export interface FlakeLook { readonly base: string; readonly tip: string; readonly glow: number; readonly shape?: 'petal' | 'chip'; /** White light a chip throws back when a face turns up. */ readonly glint?: number }

export interface Flake { readonly matrix: Matrix4; readonly tone: Color }

export interface Flakes { readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>; write(flakes: readonly Flake[]): void }

const PETAL = { position: [0, -0.5, 0.1, -0.17, -0.22, 0.08, 0.17, -0.22, 0.08, 0, -0.1, -0.06, -0.31, 0.12, 0.09, 0.31, 0.12, 0.09, -0.2, 0.38, 0.16, 0.2, 0.38, 0.16, 0, 0.5, 0.24, 0, 0.2, -0.03], index: [0, 3, 1, 0, 2, 3, 1, 3, 4, 3, 2, 5, 3, 9, 4, 3, 5, 9, 4, 9, 6, 9, 5, 7, 6, 9, 8, 9, 7, 8] };
const CHIP = { position: [-0.1, -0.5, 0, 0.34, -0.2, 0.05, 0.22, 0.38, 0, -0.12, 0.5, 0.04, -0.36, 0.06, 0, 0.02, 0.02, 0.2, 0, 0, -0.16], index: [0, 1, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 0, 5, 1, 0, 6, 2, 1, 6, 3, 2, 6, 4, 3, 6, 0, 4, 6] };

/** Many small curved petals or chips in one draw; a petal is 1 long along y and bends toward z. */
export function createFlakes(look: FlakeLook, capacity: number): Flakes {
  const g = new BufferGeometry();
  const { position, index } = look.shape === 'chip' ? CHIP : PETAL;
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setIndex(index);
  const material = new ShaderMaterial({
    side: DoubleSide, defines: look.shape === 'chip' ? { CHIP: '' } : {},
    uniforms: { uBase: { value: new Color(look.base) }, uTip: { value: new Color(look.tip) }, uGlow: { value: look.glow }, uGlint: { value: look.glint ?? 0 } },
    vertexShader: `
varying vec3 vTone; varying vec2 vT; varying float vLit; varying vec3 vAt;
void main() { vTone = instanceColor; vT = vec2(position.x, position.y + 0.5); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vAt = w.xyz; vLit = abs(normalize(mat3(instanceMatrix) * vec3(position.x * 1.4, 0.3, 1.0)).y); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
uniform vec3 uBase; uniform vec3 uTip; uniform float uGlow; uniform float uGlint; varying vec3 vTone; varying vec2 vT; varying float vLit; varying vec3 vAt;
void main() {
  #ifdef CHIP
    float face = abs(normalize(cross(dFdx(vAt), dFdy(vAt))).y); gl_FragColor = vec4(mix(uBase, uTip, vT.y) * vTone * uGlow * (0.25 + 0.95 * face * face) + uGlint * smoothstep(0.45, 0.95, face), 1.0); return;
  #endif
  float rib = 1.0 - 0.35 * exp(-vT.x * vT.x * 900.0); gl_FragColor = vec4(mix(uBase, uTip, smoothstep(0.0, 0.8, vT.y)) * vTone * uGlow * rib * (0.4 + 0.6 * vLit), 1.0); }`,
  });
  const mesh = new InstancedMesh(g, material, capacity);
  mesh.setColorAt(0, new Color());
  mesh.frustumCulled = false;
  return {
    mesh,
    write(flakes): void {
      mesh.count = Math.min(capacity, flakes.length);
      mesh.visible = mesh.count > 0;
      flakes.slice(0, capacity).forEach((f, i) => { mesh.setMatrixAt(i, f.matrix); mesh.setColorAt(i, f.tone); });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {mesh.instanceColor.needsUpdate = true;}
    },
  };
}

export interface Ghost { readonly mesh: SkinnedMesh; show(offset: Vector3, strength: number): void }

const GHOST_VERTEX = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vEye;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0); vN = mat3(modelMatrix) * objectNormal; vEye = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const GHOST_FRAGMENT = `
uniform vec3 uColor; uniform float uStrength; varying vec3 vN; varying vec3 vEye;
void main() { float g = 1.0 - abs(dot(normalize(vN), normalize(vEye))); gl_FragColor = vec4(uColor * (0.04 + 0.96 * g * g * g) * uStrength, 1.0); }`;

/** Afterimages of a skinned model in its present pose, drawn as light on its outline. */
export function createGhosts(body: SkinnedMesh, colors: readonly string[]): Ghost[] {
  return colors.map((color) => {
    const uniforms = { uColor: { value: new Color(color) }, uStrength: { value: 0 } };
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms, vertexShader: GHOST_VERTEX, fragmentShader: GHOST_FRAGMENT });
    const mesh = new SkinnedMesh(body.geometry, material);
    mesh.bind(body.skeleton, body.bindMatrix);
    mesh.bindMode = DetachedBindMode;
    mesh.bindMatrixInverse.copy(body.bindMatrix).invert();
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    const move = new Matrix4();
    return {
      mesh,
      show(offset, strength): void {
        uniforms.uStrength.value = strength;
        mesh.visible = strength > 0.01;
        mesh.matrix.copy(move.makeTranslation(offset.x, offset.y, offset.z)).multiply(body.bindMatrix);
        mesh.updateMatrixWorld(true);
      },
    };
  });
}

export interface Streak { readonly from: Vector3; readonly to: Vector3; readonly halfWidth: number; readonly strength: number; /** Multiplies the colour of the set. */ readonly tone?: Color; /** 0 adds light, 1 paints over what is behind, so it shows on bright ground. */ readonly cover?: number }

export interface Streaks { readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>; write(streaks: readonly Streak[]): void }

/** Thin lines of light that always face the camera, bright at `from`, gone at `to`; one draw. */
export function createStreaks(color: string, glow: number, capacity: number): Streaks {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { uColor: { value: new Color(color).multiplyScalar(glow) } },
    vertexShader: `
varying vec3 vAcross; varying vec4 vTone;
void main() {
  vec3 a = instanceMatrix[0].xyz; vec3 b = instanceMatrix[1].xyz; vec3 p = mix(a, b, position.y); vec3 s = normalize(cross(b - a, cameraPosition - p) + 1e-5);
  vAcross = vec3(position.xy, instanceMatrix[2].y); vTone = vec4(instanceMatrix[3].xyz, instanceMatrix[2].z); gl_Position = projectionMatrix * viewMatrix * vec4(p + s * position.x * instanceMatrix[2].x * (1.0 - 0.85 * position.y), 1.0);
}`,
    fragmentShader: `
uniform vec3 uColor; varying vec3 vAcross; varying vec4 vTone;
void main() { float a = (1.0 - vAcross.x * vAcross.x) * (1.0 - vAcross.y) * smoothstep(0.0, 0.2, vAcross.y) * vAcross.z; gl_FragColor = vec4(uColor * vTone.rgb * a, min(a, 1.0) * vTone.a); }`,
  });
  const mesh = new InstancedMesh(g, material, capacity);
  mesh.frustumCulled = false;
  const m = new Matrix4();
  return {
    mesh,
    write(streaks): void {
      mesh.count = Math.min(capacity, streaks.length);
      mesh.visible = mesh.count > 0;
      streaks.slice(0, capacity).forEach((streak, i) => { mesh.setMatrixAt(i, m.fromArray(streakColumns(streak))); });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
