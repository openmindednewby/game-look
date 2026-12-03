import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, NormalBlending,
  PlaneGeometry, PointLight, Points, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import {
  BILLBOARD_VERTEX, CORE_FRAGMENT, CORE_VERTEX, EMBER_FRAGMENT, EMBER_VERTEX, FLAT_VERTEX, GLOW_FRAGMENT, RING_FRAGMENT,
  TRAIL_FRAGMENT, TRAIL_VERTEX,
} from './wisp-shaders';
import { createTrailBuffer } from './trail-buffer';
import { emberSize, haloReach, seeded } from '../wisp-math';

export type WispPose = 'run' | 'boost' | 'drift' | 'impact';
export type WispShape = 'orb' | 'teardrop' | 'facet' | 'flame';

export interface WispLook {
  readonly shape: WispShape;
  readonly core: string;
  readonly mid: string;
  readonly rim: string;
  readonly eye: string | null;
  readonly eyeSize: number;
  readonly emissive: number;
  readonly rimPower: number;
  readonly toonSteps: number;
  readonly spec: number;
  readonly notch: number;
  readonly halo: string;
  readonly haloOpacity: number;
  readonly trailHead: string;
  readonly trailEnd: string;
  readonly trailWidth: number;
  readonly trailOpacity: number;
  readonly trailStreaks: number;
  readonly trailScale: number;
  readonly ember: string;
  readonly embers: number;
  readonly emberSize: number;
  readonly emberDiamond: number;
  readonly light: string;
  readonly lightIntensity: number;
  readonly pool: string;
  readonly poolOpacity: number;
  readonly ring: string;
  readonly ringBands: number;
  readonly ringWidth: number;
  readonly additive: boolean;
  readonly coreBand: number;
  readonly noise: number;
  readonly bodyScale: readonly [number, number, number];
  readonly wobble: number;
  readonly trailMode: 0 | 1 | 2 | 3;
  readonly wake: boolean;
  readonly impactRing: boolean;
  readonly curlSign: 1 | -1;
  readonly hot?: number;
  readonly edge?: string;
  readonly edgeAlpha?: number;
  readonly edgeWidth?: number;
  readonly edgeFalloff?: number;
  readonly trailTaper?: number;
  readonly emberSpread?: number;
}

export interface WispPoseSpec {
  readonly stretch: number;
  readonly squash: number;
  readonly lean: number;
  readonly pitch: number;
  readonly trailLength: number;
  readonly curl: number;
  readonly rise: number;
  readonly halo: number;
  readonly light: number;
  readonly ring: 'none' | 'ground' | 'wake' | 'contact';
  readonly ringSize: number;
  readonly burst: number;
}

export const WISP_POSES: Readonly<Record<WispPose, WispPoseSpec>> = {
  run: { stretch: 0.25, squash: 0, lean: 0, pitch: 0, trailLength: 7, curl: 0, rise: 0.03, halo: 1, light: 1, ring: 'none', ringSize: 0, burst: 0 },
  boost: { stretch: 0.9, squash: -0.18, lean: 0, pitch: 0.12, trailLength: 16, curl: 0, rise: 0.1, halo: 1.35, light: 1.7, ring: 'wake', ringSize: 2.2, burst: 0.1 },
  drift: { stretch: 0.45, squash: 0, lean: 0.45, pitch: 0, trailLength: 9, curl: 2.2, rise: 0.02, halo: 1.1, light: 1.3, ring: 'none', ringSize: 0, burst: 0.4 },
  impact: { stretch: 0.55, squash: 0.15, lean: 0, pitch: -0.25, trailLength: 8, curl: 0, rise: 0.12, halo: 2.2, light: 2.8, ring: 'contact', ringSize: 4.5, burst: 1 },
};

export interface WispPoseOptions {
  readonly phase?: number;
  readonly faceTo?: Vector3;
}

export const WISP_TRAIL_SEGMENTS = 64;
export const WISP_HOVER = 0.9;
export const WISP_CONTACT_Z = -0.75;
const EMBER_SCALE_PX = 320;
const WAKE_TURN = 1.1;
const HEAD_WIDTH = 0.36;

export interface Wisp {
  readonly group: Group;
  readonly light: PointLight;
  readonly heroDraws: () => number;
  setPose(pose: WispPose, time: number, options?: WispPoseOptions): void;
  setViewHeight(px: number): void;
  dispose(): void;
}

const blend = (look: WispLook): Partial<ShaderMaterial> => ({
  transparent: true, depthWrite: false, premultipliedAlpha: true, side: DoubleSide,
  blending: look.additive ? AdditiveBlending : NormalBlending,
});

const setUniform = (m: ShaderMaterial, key: string, value: unknown): void => {
  const u = m.uniforms[key];
  if (u) {u.value = value;}
};

const color = (hex: string): Color => new Color(hex);

function coreGeometry(shape: WispShape): BufferGeometry {
  if (shape === 'facet') {
    const g = new IcosahedronGeometry(0.5, 1).toNonIndexed();
    g.computeVertexNormals();
    return g;
  }
  return new SphereGeometry(0.5, 40, 28);
}

function coreMaterial(look: WispLook): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: CORE_VERTEX, fragmentShader: CORE_FRAGMENT,
    uniforms: {
      uStretch: { value: 0 }, uSquash: { value: 0 }, uTime: { value: 0 },
      uTail: { value: look.shape === 'orb' || look.shape === 'facet' ? 0 : 0.55 },
      uFlame: { value: look.shape === 'flame' ? 0.9 : 0 }, uWobble: { value: look.wobble },
      uCoreBand: { value: look.coreBand }, uHot: { value: look.hot ?? 0 }, uNoise: { value: look.noise },
      uCore: { value: color(look.core) }, uMid: { value: color(look.mid) }, uSpec: { value: look.spec }, uNotch: { value: look.notch },
      uEyeSize: { value: look.eyeSize }, uRim: { value: color(look.rim) }, uEye: { value: color(look.eye ?? look.core) },
      uEyes: { value: look.eye ? 1 : 0 }, uRimPower: { value: look.rimPower }, uEmissive: { value: look.emissive },
      uSteps: { value: look.toonSteps },
    },
  });
}

function trailPath(spec: WispPoseSpec, s: number, scale: number): Vector3 {
  const length = spec.trailLength * scale;
  if (spec.curl > 0) {
    const radius = length / spec.curl;
    const angle = s * spec.curl;
    return new Vector3(radius * (1 - Math.cos(angle)), s * 0.1, radius * Math.sin(angle));
  }
  const z = s * length;
  return new Vector3(Math.sin(s * 5) * 0.15 * s, -z * spec.rise + Math.sin(s * 9) * 0.06 * s, z);
}

function trailGeometry(): BufferGeometry {
  const n = WISP_TRAIL_SEGMENTS + 1;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute('aTangent', new BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute('aMiter', new BufferAttribute(new Float32Array(n * 2).fill(1), 1));
  g.setAttribute('aSide', new BufferAttribute(new Float32Array(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 1 : -1))), 1));
  g.setAttribute('aU', new BufferAttribute(new Float32Array(Array.from({ length: n * 2 }, (_, i) => Math.floor(i / 2) / (n - 1))), 1));
  const index: number[] = [];
  for (let i = 0; i < n - 1; i++) {index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);}
  g.setIndex(index);
  return g;
}

const TRAIL_SPACING = 0.12;
const TRAIL_SIM_STEPS = 400;
const MITRE_LIMIT = 2;

function writeTrail(g: BufferGeometry, spec: WispPoseSpec, scale: number): void {
  const pos = g.getAttribute('position') as BufferAttribute;
  const tan = g.getAttribute('aTangent') as BufferAttribute;
  const mitre = g.getAttribute('aMiter') as BufferAttribute;
  const buffer = createTrailBuffer(TRAIL_SPACING * scale, TRAIL_SIM_STEPS);
  for (let i = TRAIL_SIM_STEPS; i > 0; i--) {buffer.push(trailPath(spec, i / TRAIL_SIM_STEPS, scale));}
  const pts = buffer.sample(new Vector3(), WISP_TRAIL_SEGMENTS + 1);
  for (let i = 0; i <= WISP_TRAIL_SEGMENTS; i++) {
    const p = pts[i] as Vector3;
    const prev = pts[Math.max(i - 1, 0)] as Vector3;
    const next = pts[Math.min(i + 1, WISP_TRAIL_SEGMENTS)] as Vector3;
    const inDir = p.clone().sub(prev).normalize();
    const outDir = next.clone().sub(p).normalize();
    const t = (i === 0 ? outDir : i === WISP_TRAIL_SEGMENTS ? inDir : inDir.clone().add(outDir).normalize());
    const m = i === 0 || i === WISP_TRAIL_SEGMENTS ? 1 : Math.min(MITRE_LIMIT, 1 / Math.max(t.dot(outDir), 1 / MITRE_LIMIT));
    for (const k of [0, 1]) {
      pos.setXYZ(i * 2 + k, p.x, p.y, p.z);
      tan.setXYZ(i * 2 + k, t.x, t.y, t.z);
      mitre.setX(i * 2 + k, m);
    }
  }
  pos.needsUpdate = true;
  tan.needsUpdate = true;
  mitre.needsUpdate = true;
  g.computeBoundingSphere();
}

function writeEmbers(g: BufferGeometry, spec: WispPoseSpec, count: number, phase: number, scale: number): void {
  const pos = g.getAttribute('position') as BufferAttribute;
  const rnd = seeded(7);
  for (let i = 0; i < count; i++) {
    const burst = rnd() < spec.burst;
    const s = rnd();
    const base = burst ? new Vector3(0, 0, spec.ring === 'contact' ? WISP_CONTACT_Z : 0) : trailPath(spec, s, scale);
    const spread = burst ? (0.6 + rnd() * 3.2) * (0.25 + phase) : 0.15 + s * 0.9;
    const dir = new Vector3(rnd() - 0.5, rnd() * 0.9 - 0.2, rnd() - 0.5).normalize().multiplyScalar(spread);
    if (burst && spec.ring === 'contact') {dir.z = -Math.abs(dir.z) * 1.6;}
    if (burst && spec.curl > 0) {dir.set(Math.abs(dir.x) + 0.4, -0.6 + rnd() * 0.5, dir.z);}
    pos.setXYZ(i, base.x + dir.x, Math.max(base.y + dir.y, -WISP_HOVER + 0.05), base.z + dir.z);
  }
  pos.needsUpdate = true;
  g.computeBoundingSphere();
}

function emberGeometry(count: number, spread: number): BufferGeometry {
  const g = new BufferGeometry();
  const rnd = seeded(3);
  g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('aSize', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => emberSize(rnd() * rnd(), spread))), 1));
  return g;
}

const edgeStart = (look: WispLook): number => 0.5 * Math.max(look.bodyScale[0], look.bodyScale[1]);

function glowMaterial(hex: string, opacity: number, falloff: number, look: WispLook): ShaderMaterial {
  const edgeAlpha = look.edgeAlpha ?? 0;
  return new ShaderMaterial({
    vertexShader: BILLBOARD_VERTEX, fragmentShader: GLOW_FRAGMENT, ...blend(look),
    ...(edgeAlpha > 0 ? { blending: NormalBlending } : {}),
    uniforms: {
      uSize: { value: 1 }, uReach: { value: 1 }, uFloor: { value: WISP_HOVER }, uColor: { value: color(hex) }, uOpacity: { value: opacity }, uFalloff: { value: falloff },
      uEdge: { value: color(look.edge ?? '#000000') }, uEdgeAlpha: { value: edgeAlpha }, uEdgeIn: { value: edgeStart(look) },
      uEdgeWidth: { value: look.edgeWidth ?? 1 }, uEdgeFalloff: { value: look.edgeFalloff ?? 1 }, uAdditive: { value: look.additive ? 1 : 0 },
    },
  });
}

/** Builds a code-made energy wisp hero (core, halo, trail, embers, light pool, shock ring, point light) from a style look. */
export function createWisp(look: WispLook): Wisp {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const coreMat = coreMaterial(look);
  const core = new Mesh(coreGeometry(look.shape), coreMat);
  const halo = new Mesh(new PlaneGeometry(1, 1), glowMaterial(look.halo, look.haloOpacity, 2.2, look));
  const trail = new Mesh(trailGeometry(), new ShaderMaterial({
    vertexShader: TRAIL_VERTEX, fragmentShader: TRAIL_FRAGMENT, ...blend(look),
    uniforms: {
      uWidth: { value: look.trailWidth }, uTaper: { value: look.trailTaper ?? 0.45 },
      uHeadWidth: { value: HEAD_WIDTH * Math.min(look.bodyScale[0], look.bodyScale[1]) }, uHead: { value: color(look.trailHead) }, uEnd: { value: color(look.trailEnd) },
      uOpacity: { value: look.trailOpacity }, uStreaks: { value: look.trailStreaks }, uFade: { value: 0.7 }, uTime: { value: 0 }, uMode: { value: look.trailMode },
    },
  }));
  const embers = new Points(emberGeometry(look.embers, look.emberSpread ?? 1), new ShaderMaterial({
    vertexShader: EMBER_VERTEX, fragmentShader: EMBER_FRAGMENT, ...blend(look),
    uniforms: { uSize: { value: look.emberSize }, uScale: { value: 1 }, uColor: { value: color(look.ember) }, uOpacity: { value: 1 },
      uDiamond: { value: look.emberDiamond } },
  }));
  const flatMaterial = (hex: string, opacity: number, frag: string): ShaderMaterial => new ShaderMaterial({
    vertexShader: FLAT_VERTEX, fragmentShader: frag, ...blend(look),
    uniforms: { uColor: { value: color(hex) }, uOpacity: { value: opacity }, uFalloff: { value: 1.6 }, uReach: { value: 1 }, uWidth: { value: look.ringWidth },
      uBands: { value: look.ringBands } },
  });
  const pool = new Mesh(new PlaneGeometry(1, 1), flatMaterial(look.pool, look.poolOpacity, GLOW_FRAGMENT));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -WISP_HOVER + 0.02;
  const ring = new Mesh(new PlaneGeometry(1, 1), flatMaterial(look.ring, 1, RING_FRAGMENT));
  const light = new PointLight(look.light, look.lightIntensity, 14, 2);
  body.add(core);
  core.scale.set(look.bodyScale[0], look.bodyScale[1], look.bodyScale[2]);
  trail.scale.x = look.curlSign;
  embers.scale.x = look.curlSign;
  group.add(halo, trail, embers, pool, ring, light);
  for (const o of [halo, trail, embers, pool, ring]) {o.frustumCulled = false;}
  if ((look.edgeAlpha ?? 0) > 0) {halo.renderOrder = -1;}
  const parts = [core, halo, trail, embers, pool, ring];

  return {
    group, light,
    heroDraws: () => parts.filter((p) => p.visible).length,
    setPose(pose: WispPose, time: number, options: WispPoseOptions = {}): void {
      const spec = WISP_POSES[pose];
      const phase = options.phase ?? 1;
      setUniform(coreMat, 'uStretch', spec.stretch);
      setUniform(coreMat, 'uSquash', spec.squash);
      setUniform(coreMat, 'uTime', time);
      setUniform(trail.material as ShaderMaterial, 'uTime', time);
      body.rotation.set(spec.pitch, -spec.lean * 0.6, spec.lean);
      trail.rotation.set(spec.pitch, 0, 0);
      const flash = spec.ring === 'contact' ? 1 + 1.4 * (1 - phase) : 1;
      const haloSize = 2.6 * spec.halo * flash;
      setUniform(halo.material as ShaderMaterial, 'uSize', haloSize);
      setUniform(halo.material as ShaderMaterial, 'uReach', haloReach(haloSize, edgeStart(look), (look.edgeAlpha ?? 0) > 0 ? look.edgeWidth ?? 1 : 0));
      pool.scale.setScalar(3.2 * spec.light);
      light.intensity = look.lightIntensity * spec.light * flash;
      writeTrail(trail.geometry, spec, look.trailScale);
      writeEmbers(embers.geometry, spec, look.embers, phase, look.trailScale);
      ring.visible = spec.ring === 'ground' || (spec.ring === 'wake' && look.wake) || (spec.ring === 'contact' && look.impactRing);
      ring.scale.setScalar(spec.ringSize * (0.3 + 0.7 * phase));
      setUniform(ring.material as ShaderMaterial, 'uOpacity', 1 - 0.55 * phase);
      ring.rotation.set(spec.ring === 'ground' ? -Math.PI / 2 : 0, spec.ring === 'wake' ? WAKE_TURN : 0, 0);
      ring.position.set(0, spec.ring === 'ground' ? -WISP_HOVER + 0.04 : 0, spec.ring === 'wake' ? 1.4 : (spec.ring === 'contact' ? WISP_CONTACT_Z : 0));
      if (spec.ring === 'contact' && options.faceTo) {
        group.updateMatrixWorld();
        ring.lookAt(options.faceTo);
      }
    },
    setViewHeight(px: number): void {
      setUniform(embers.material as ShaderMaterial, 'uScale', px / EMBER_SCALE_PX);
    },
    dispose(): void {
      for (const p of parts) {
        p.geometry.dispose();
        (p.material as ShaderMaterial).dispose();
      }
    },
  };
}
