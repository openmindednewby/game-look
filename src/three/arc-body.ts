import { CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Sphere, type Vector3, Vector4 } from 'three';
import { ARC_LIGHT_GLSL, arcUniforms, type ArcColors } from './arc-light';

export interface ArcBodyPoint { readonly at: Vector3; readonly radius: number; readonly tone?: number }
export interface ArcBodyLook extends ArcColors { readonly points: number; readonly join: number }

export interface ArcBody {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  write(chains: readonly (readonly ArcBodyPoint[])[]): void;
  setPower(power: number): void;
  setSolid(on: boolean): void;
}

const VERTEX = `
uniform vec4 uBall; varying vec3 vWorld;
void main() {
  vec3 to = normalize(cameraPosition - uBall.xyz); vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), to)); vec3 up = cross(to, right);
  vWorld = uBall.xyz + (right * position.x + up * position.y) * uBall.w * 2.0; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAGMENT = `
uniform vec4 uPoint[POINTS]; uniform vec2 uKind[POINTS]; uniform int uCount; uniform float uJoin; uniform float uPower; uniform float uSolid; varying vec3 vWorld;
${ARC_LIGHT_GLSL}
vec3 join(vec3 a, vec3 b) { float h = clamp(0.5 + 0.5 * (b.x - a.x) / uJoin, 0.0, 1.0); vec3 m = mix(b, a, h); m.x -= uJoin * h * (1.0 - h); return m; }
void main() {
  vec3 ray = normalize(vWorld - cameraPosition); vec3 total = vec3(1e3, 0.1, 0.0); vec3 own = total; vec3 last = vec3(0.0); vec3 before = vec3(0.0);
  for (int i = 0; i < POINTS; i++) {
    if (i >= uCount) break;
    vec4 p = uPoint[i]; vec2 kind = uKind[i]; vec3 here = cross(p.xyz - cameraPosition, ray); vec3 now = vec3(0.0, p.w, kind.y);
    if (kind.x > 0.5) { total = join(total, own); own = vec3(1e3, 0.1, 0.0); }
    else {
      vec3 way = here - last; float k = clamp(-dot(last, way) / (dot(way, way) + 1e-7), 0.0, 1.0); vec3 m = mix(before, now, k); m.x = length(last + way * k) - m.y;
      if (m.x < own.x) own = m;
    }
    last = here; before = now;
  }
  total = join(total, own);
  if (uSolid > 0.5) { if (total.x > 0.0) discard; gl_FragColor = vec4(1.0); return; }
  gl_FragColor = arcLight(total.x, max(total.y, 0.012), total.z, uPower, max(fwidth(total.x), 1e-4) * 0.8, uArcHalo.y);
}`;

export function createArcBody(look: ArcBodyLook): ArcBody {
  const points = Array.from({ length: look.points }, () => new Vector4());
  const kinds = Array.from({ length: look.points * 2 }, () => 0);
  const uniforms = { ...arcUniforms(look), uPoint: { value: points }, uKind: { value: kinds }, uCount: { value: 0 }, uJoin: { value: look.join }, uPower: { value: 1 }, uSolid: { value: 0 }, uBall: { value: new Vector4(0, 0, 0, 1) } };
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { POINTS: look.points }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  const ball = new Sphere();
  return {
    mesh,
    write(chains): void {
      const all = chains.flatMap((chain) => chain.map((p, i) => ({ ...p, first: i === 0 })));
      if (all.length > look.points) {throw new Error(`an arc body of ${look.points} points cannot hold ${all.length}`);}
      all.forEach((p, n) => {
        points[n]?.set(p.at.x, p.at.y, p.at.z, p.radius);
        kinds[n * 2] = p.first ? 1 : 0;
        kinds[n * 2 + 1] = p.tone ?? 0;
      });
      uniforms.uCount.value = all.length;
      ball.setFromPoints(all.map((p) => p.at));
      uniforms.uBall.value.set(ball.center.x, ball.center.y, ball.center.z, (ball.radius + Math.max(...all.map((p) => p.radius)) + look.haloReach) * 1.08);
    },
    setPower(power): void {uniforms.uPower.value = power;},
    setSolid(on): void {uniforms.uSolid.value = on ? 1 : 0;},
  };
}
