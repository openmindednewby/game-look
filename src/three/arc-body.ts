import { CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Sphere, type Vector3, Vector4 } from 'three';
import { type Bound, cardSpan, chainBound } from '../arc-bounds';
import { ARC_LIGHT_GLSL, arcUniforms, type ArcColors } from './arc-light';

export interface ArcBodyPoint { readonly at: Vector3; readonly radius: number; readonly tone?: number }
export interface ArcBodyLook extends ArcColors { readonly points: number; readonly join: number; readonly chains?: number; readonly core?: { readonly strength: number; readonly reach: number } }
export interface ArcBodyCore { readonly from: Vector3; readonly to: Vector3; readonly radius: number; readonly tip: number; readonly wings?: readonly [Vector3, Vector3] }

export interface ArcBody {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  write(chains: readonly (readonly ArcBodyPoint[])[], core?: ArcBodyCore): void;
  setPower(power: number): void;
  setSolid(on: boolean): void;
}

const VERTEX = `
uniform vec4 uBall; uniform vec4 uSpan; varying vec3 vWorld;
void main() {
  vec3 to = normalize(cameraPosition - uBall.xyz); vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), to)); vec3 up = cross(to, right);
  vec2 at = uSpan.y > uSpan.x ? vec2(mix(uSpan.x, uSpan.y, position.x + 0.5), mix(uSpan.z, uSpan.w, position.y + 0.5)) : position.xy * uBall.w * 2.0;
  vWorld = uBall.xyz + right * at.x + up * at.y; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const FRAGMENT = `
uniform vec4 uPoint[POINTS]; uniform vec2 uKind[POINTS]; uniform vec4 uBound[CHAINS]; uniform int uCount; uniform float uJoin; uniform float uPower; uniform float uSolid;
uniform vec4 uCoreFrom; uniform vec4 uCoreTo; uniform vec2 uCoreGlow; uniform vec4 uWingA; uniform vec4 uWingB; varying vec3 vWorld;
vec2 capsule(vec3 ray, vec3 a, vec3 b, float ra, float rb) { vec3 ca = cross(a - cameraPosition, ray); vec3 cw = cross(b - cameraPosition, ray) - ca; float k = clamp(-dot(ca, cw) / (dot(cw, cw) + 1e-7), 0.0, 1.0); float r = mix(ra, rb, k); return vec2(length(ca + cw * k) - r, r); }
${ARC_LIGHT_GLSL}
vec3 join(vec3 a, vec3 b) { float h = clamp(0.5 + 0.5 * (b.x - a.x) / uJoin, 0.0, 1.0); vec3 m = mix(b, a, h); m.x -= uJoin * h * (1.0 - h); return m; }
void main() {
  vec3 ray = normalize(vWorld - cameraPosition); vec3 total = vec3(1e3, 0.1, 0.0); vec3 own = total; vec3 last = vec3(0.0); vec3 before = vec3(0.0); int chain = 0; bool skip = false;
  for (int i = 0; i < POINTS; i++) {
    if (i >= uCount) break;
    vec2 kind = uKind[i];
    if (kind.x > 0.5) { total = join(total, own); own = vec3(1e3, 0.1, 0.0); vec4 b = uBound[chain < CHAINS ? chain : CHAINS - 1]; skip = chain < CHAINS && length(cross(b.xyz - cameraPosition, ray)) > b.w; chain++; }
    if (skip) continue;
    vec4 p = uPoint[i]; vec3 here = cross(p.xyz - cameraPosition, ray); vec3 now = vec3(0.0, p.w, kind.y);
    if (kind.x < 0.5) {
      vec3 way = here - last; float k = clamp(-dot(last, way) / (dot(way, way) + 1e-7), 0.0, 1.0); vec3 m = mix(before, now, k); m.x = length(last + way * k) - m.y;
      if (m.x < own.x) own = m;
    }
    last = here; before = now;
  }
  total = join(total, own);
  vec2 cc = capsule(ray, uCoreFrom.xyz, uCoreTo.xyz, uCoreFrom.w, uCoreTo.w);
  if (uWingA.w > 0.0) { vec2 wa = capsule(ray, uCoreFrom.xyz, uWingA.xyz, uCoreFrom.w * 0.8, uWingA.w); vec2 wb = capsule(ray, uCoreFrom.xyz, uWingB.xyz, uCoreFrom.w * 0.8, uWingB.w); if (wa.x < cc.x) cc = vec2(wa.x, uCoreFrom.w); if (wb.x < cc.x) cc = vec2(wb.x, uCoreFrom.w); }
  float cr = cc.y; float cd = cc.x;
  if (uSolid < 0.5 && total.x > uArcHalo.y && cd > uCoreGlow.y * 2.0) discard;
  if (uSolid > 0.5) { if (total.x > 0.0 && cd > 0.0) discard; gl_FragColor = vec4(1.0); return; }
  vec4 arc = arcLight(total.x, max(total.y, 0.012), total.z, uPower, max(fwidth(total.x), 1e-4) * 0.8, uArcHalo.y);
  float cs = max(fwidth(cd), 1e-4); float cin = smoothstep(cs, -cs, cd) * (0.55 + 0.45 * clamp(-cd / max(cr, 1e-4), 0.0, 1.0)); float cglow = exp(-max(cd, 0.0) / max(uCoreGlow.y, 1e-4) * 3.0) * 0.35;
  float heat = uCoreGlow.x * (cin + cglow) * step(1e-5, cr) * uPower;
  gl_FragColor = vec4(arc.rgb + uArcHot * heat, max(arc.a, min(cin * uCoreGlow.x, 1.0) * min(uPower, 1.0)));
}`;

const DEFAULT_CHAINS = 16;

export function createArcBody(look: ArcBodyLook): ArcBody {
  const points = Array.from({ length: look.points }, () => new Vector4());
  const kinds = Array.from({ length: look.points * 2 }, () => 0);
  const chainCount = look.chains ?? DEFAULT_CHAINS;
  const bounds = Array.from({ length: chainCount }, () => new Vector4());
  const [coreFrom, coreTo, wingA, wingB, span] = [new Vector4(), new Vector4(), new Vector4(), new Vector4(), new Vector4()];
  const fit: Bound[] = [];
  const uniforms = { ...arcUniforms(look), uPoint: { value: points }, uKind: { value: kinds }, uCount: { value: 0 }, uJoin: { value: look.join }, uPower: { value: 1 }, uSolid: { value: 0 }, uBall: { value: new Vector4(0, 0, 0, 1) }, uBound: { value: bounds }, uCoreFrom: { value: coreFrom }, uCoreTo: { value: coreTo }, uCoreGlow: { value: [look.core?.strength ?? 0, look.core?.reach ?? 1] }, uWingA: { value: wingA }, uWingB: { value: wingB }, uSpan: { value: span } };
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { POINTS: look.points, CHAINS: chainCount }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  const ball = new Sphere();
  mesh.onBeforeRender = (_r, _s, camera): void => {
    if (fit.length === 0) {span.set(0, 0, 0, 0); return;}
    const [l, r, lo, hi] = cardSpan(fit, [ball.center.x, ball.center.y, ball.center.z], [camera.matrixWorld.elements[12] ?? 0, camera.matrixWorld.elements[13] ?? 0, camera.matrixWorld.elements[14] ?? 0]);
    span.set(l, r, lo, hi);
  };
  return {
    mesh,
    write(chains, core): void {
      const all = chains.flatMap((chain) => chain.map((p, i) => ({ ...p, first: i === 0 })));
      if (all.length > look.points) {throw new Error(`an arc body of ${look.points} points cannot hold ${all.length}`);}
      all.forEach((p, n) => {
        points[n]?.set(p.at.x, p.at.y, p.at.z, p.radius);
        kinds[n * 2] = p.first ? 1 : 0;
        kinds[n * 2 + 1] = p.tone ?? 0;
      });
      uniforms.uCount.value = all.length;
      chains.slice(0, chainCount).forEach((chain, c) => {bounds[c]?.set(...chainBound(chain.map((p) => [p.at.x, p.at.y, p.at.z, p.radius] as const), look.haloReach + look.join));});
      coreFrom.set(core?.from.x ?? 0, core?.from.y ?? 0, core?.from.z ?? 0, core?.radius ?? 0);
      coreTo.set(core?.to.x ?? 0, core?.to.y ?? 0, core?.to.z ?? 0, core?.tip ?? 0);
      const [a, b] = core?.wings ?? [];
      wingA.set(a?.x ?? 0, a?.y ?? 0, a?.z ?? 0, a ? core?.tip ?? 0 : 0); wingB.set(b?.x ?? 0, b?.y ?? 0, b?.z ?? 0, b ? core?.tip ?? 0 : 0);
      fit.length = 0;
      if (chains.length <= chainCount) {
        bounds.slice(0, chains.length).forEach((v) => {fit.push([v.x, v.y, v.z, v.w]);});
        if (core) {const glow = (look.core?.reach ?? 1) * 2 + core.radius; [core.from, core.to, a ?? core.to, b ?? core.to].forEach((p) => {fit.push([p.x, p.y, p.z, glow]);});}
      }
      const seen = core ? [...all.map((p) => p.at), core.from, core.to, ...(core.wings ?? [])] : all.map((p) => p.at);
      ball.setFromPoints(seen);
      uniforms.uBall.value.set(ball.center.x, ball.center.y, ball.center.z, (ball.radius + Math.max(...all.map((p) => p.radius), core?.radius ?? 0) + look.haloReach) * 1.08);
    },
    setPower(power): void {uniforms.uPower.value = power;},
    setSolid(on): void {uniforms.uSolid.value = on ? 1 : 0;},
  };
}
