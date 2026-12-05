import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import { ARC_LIGHT_GLSL, arcUniforms, type ArcColors } from './arc-light';

export interface ArcPoint { readonly at: Vector3; readonly radius: number; readonly strength?: number; readonly tone?: number }
export interface Arc { readonly points: readonly ArcPoint[]; readonly seed?: number; readonly live?: number; readonly closed?: boolean }
export interface ArcsLook extends ArcColors {
  readonly fadeFrom: number;
  readonly fadeTo: number;
  readonly beatsPerSecond: number;
  readonly jitter: number;
  readonly flicker: number;
  readonly pulse?: { readonly every: number; readonly speed: number; readonly low: number };
  readonly leastPixels?: number;
}

export interface Arcs {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  write(arcs: readonly Arc[]): void;
  setTime(time: number): void;
  setHeight(pixels: number): void;
  setSolid(on: boolean): void;
  setPower(power: number): void;
}

const VERTEX = `
attribute vec3 aNext; attribute vec4 aArc; attribute vec4 aLife;
uniform float uTime; uniform vec4 uBeat; uniform vec2 uFade; uniform vec3 uPulse; uniform float uHeight; uniform float uLeast; uniform float uReach;
varying vec4 vArc; varying float vPower; varying float vSoft;
float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 cell3(float i, float b) { return vec3(cell(vec2(i, b)), cell(vec2(i + 3.1, b)), cell(vec2(i + 7.7, b))); }
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0); vec3 way = normalize(mat3(modelMatrix) * aNext); float size = length(modelMatrix[1].xyz);
  float beat = uTime * uBeat.x + aLife.x * 7.0; float b0 = floor(beat);
  w.xyz += (mix(cell3(aLife.y, b0), cell3(aLife.y, b0 + 1.0), smoothstep(0.55, 1.0, beat - b0)) - 0.5) * aLife.w * uBeat.y * size;
  float d = distance(w.xyz, cameraPosition); float perPixel = d * 2.0 / (projectionMatrix[1][1] * uHeight);
  float wanted = aArc.y * size; float r = max(wanted, uLeast * perPixel); float wide = r + min(uReach * size, max(r * 5.0, perPixel * 2.0));
  vec3 side = cross(way, cameraPosition - w.xyz); side /= max(length(side), 1e-5);
  vArc = vec4(aArc.x * wide, r, aArc.w, wide - r); vSoft = perPixel * 0.9;
  float blink = mix(1.0, step(0.14, cell(vec2(aLife.x, b0))) * (0.72 + 0.5 * cell(vec2(aLife.x + 5.0, b0))), uBeat.z);
  float run = uPulse.x > 0.0 ? mix(uPulse.z, 1.0, pow(0.5 + 0.5 * sin((aLife.z - uTime * uPulse.y) * 6.2832 / uPulse.x + aLife.x * 5.0), 3.0)) : 1.0;
  vPower = aArc.z * blink * run * (wanted / r) * (1.0 - smoothstep(uFade.x, uFade.y, d));
  gl_Position = projectionMatrix * viewMatrix * vec4(w.xyz + side * aArc.x * wide, 1.0);
}`;

const FRAGMENT = `
uniform float uSolid; uniform float uPower; varying vec4 vArc; varying float vPower; varying float vSoft;
${ARC_LIGHT_GLSL}
void main() {
  if (vPower < 0.004) discard;
  float sd = abs(vArc.x) - vArc.y;
  if (uSolid > 0.5) { if (sd > 0.0 || vPower < 0.35) discard; gl_FragColor = vec4(1.0); return; }
  gl_FragColor = arcLight(sd, vArc.y, vArc.z, vPower * uPower, vSoft, vArc.w) * (1.0 - smoothstep(0.55, 1.0, max(sd, 0.0) / max(vArc.w, 1e-4)));
}`;

const SLOTS = { position: 3, aNext: 3, aArc: 4, aLife: 4 } as const;

export function createArcs(look: ArcsLook, capacity: number): Arcs {
  const geometry = new BufferGeometry();
  const slot = Object.fromEntries(Object.entries(SLOTS).map(([name, size]) => {
    const a = new BufferAttribute(new Float32Array(capacity * 2 * size), size);
    a.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return [name, a];
  })) as Record<keyof typeof SLOTS, BufferAttribute>;
  const index = new BufferAttribute(new Uint32Array(capacity * 6), 1);
  geometry.setIndex(index);
  const uniforms = {
    ...arcUniforms(look), uTime: { value: 0 }, uBeat: { value: [look.beatsPerSecond, look.jitter, look.flicker, 0] }, uFade: { value: [look.fadeFrom, look.fadeTo] },
    uPulse: { value: [look.pulse?.every ?? 0, look.pulse?.speed ?? 0, look.pulse?.low ?? 1] }, uHeight: { value: 800 }, uLeast: { value: look.leastPixels ?? 0.6 }, uReach: { value: look.haloReach }, uSolid: { value: 0 }, uPower: { value: 1 },
  };
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const before = new Vector3();
  const after = new Vector3();
  const put = (n: number, arc: Arc, i: number, along: number, seed: number): void => {
    const { points, closed } = arc;
    const last = points.length - 1;
    const p = points[i];
    if (!p) {return;}
    const held = !closed && (i === 0 || i === last);
    before.subVectors(p.at, (points[closed && i === 0 ? last - 1 : Math.max(0, i - 1)] ?? p).at).normalize();
    after.subVectors((points[closed && i === last ? 1 : Math.min(last, i + 1)] ?? p).at, p.at).normalize().add(before);
    for (const k of [0, 1]) {
      const v = n * 2 + k;
      slot.position.setXYZ(v, p.at.x, p.at.y, p.at.z);
      slot.aNext.setXYZ(v, after.x, after.y, after.z);
      slot.aArc.setXYZW(v, k * 2 - 1, p.radius, p.strength ?? 1, p.tone ?? 0);
      slot.aLife.setXYZW(v, seed, (closed && i === last ? 0 : i) + seed * 13, along, held ? 0 : arc.live ?? 0);
    }
  };
  return {
    mesh,
    write(arcs): void {
      let [n, q] = [0, 0];
      arcs.forEach((arc, which) => {
        const { points } = arc;
        if (points.length < 2) {return;}
        if (n + points.length > capacity) {throw new Error(`arcs of ${capacity} points are full`);}
        let along = 0;
        points.forEach((p, i) => {
          along += p.at.distanceTo((points[i - 1] ?? p).at);
          put(n, arc, i, along, arc.seed ?? which);
          if (i < points.length - 1) {index.array.set([n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2], q); q += 6;}
          n++;
        });
      });
      for (const a of Object.values(slot)) {a.clearUpdateRanges(); a.addUpdateRange(0, n * 2 * a.itemSize); a.needsUpdate = true;}
      index.clearUpdateRanges(); index.addUpdateRange(0, q); index.needsUpdate = true;
      geometry.setDrawRange(0, q);
      mesh.visible = q > 0;
    },
    setTime(t): void {uniforms.uTime.value = t;},
    setHeight(pixels): void {uniforms.uHeight.value = pixels;},
    setSolid(on): void {uniforms.uSolid.value = on ? 1 : 0;},
    setPower(power): void {uniforms.uPower.value = power;},
  };
}
