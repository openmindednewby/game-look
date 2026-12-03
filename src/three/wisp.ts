import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, NormalBlending,
  PlaneGeometry, PointLight, Points, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import {
  BILLBOARD_VERTEX, CORE_FRAGMENT, CORE_VERTEX, EMBER_FRAGMENT, EMBER_VERTEX, FLAT_VERTEX, GLOW_FRAGMENT, RING_FRAGMENT,
  TRAIL_FRAGMENT, TRAIL_VERTEX,
} from './wisp-shaders';

export type WispPose = 'run' | 'boost' | 'drift' | 'impact';
export type WispShape = 'orb' | 'teardrop' | 'facet' | 'flame';

export interface WispLook {
  readonly shape: WispShape;
  readonly core: string;
  readonly rim: string;
  readonly eye: string | null;
  readonly emissive: number;
  readonly rimPower: number;
  readonly toonSteps: number;
  readonly halo: string;
  readonly haloOpacity: number;
  readonly trailHead: string;
  readonly trailEnd: string;
  readonly trailWidth: number;
  readonly trailOpacity: number;
  readonly trailStreaks: number;
  readonly ember: string;
  readonly embers: number;
  readonly emberSize: number;
  readonly light: string;
  readonly lightIntensity: number;
  readonly pool: string;
  readonly poolOpacity: number;
  readonly ring: string;
  readonly additive: boolean;
}

export interface WispPoseSpec {
  readonly stretch: number;
  readonly squash: number;
  readonly lean: number;
  readonly trailLength: number;
  readonly trailBend: number;
  readonly halo: number;
  readonly light: number;
  readonly ring: 'none' | 'ground' | 'wake';
  readonly ringSize: number;
  readonly burst: number;
}

export const WISP_POSES: Readonly<Record<WispPose, WispPoseSpec>> = {
  run: { stretch: 0.15, squash: 0, lean: 0, trailLength: 5, trailBend: 0.35, halo: 1, light: 1, ring: 'none', ringSize: 0, burst: 0 },
  boost: { stretch: 0.7, squash: -0.12, lean: 0, trailLength: 11, trailBend: 0.05, halo: 1.35, light: 1.7, ring: 'wake', ringSize: 2.2, burst: 0.15 },
  drift: { stretch: 0.35, squash: 0, lean: 0.35, trailLength: 7, trailBend: 2.4, halo: 1.1, light: 1.3, ring: 'ground', ringSize: 2.6, burst: 0.35 },
  impact: { stretch: -0.1, squash: 0.35, lean: 0, trailLength: 3.5, trailBend: 0.1, halo: 1.9, light: 2.6, ring: 'ground', ringSize: 6, burst: 1 },
};

export const WISP_TRAIL_SEGMENTS = 48;
export const WISP_HOVER = 0.9;
const EMBER_SCALE_PX = 320;
const WAKE_TURN = 1.1;

export interface Wisp {
  readonly group: Group;
  readonly light: PointLight;
  readonly heroDraws: () => number;
  setPose(pose: WispPose, time: number): void;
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
      uFlame: { value: look.shape === 'flame' ? 0.9 : 0 }, uWobble: { value: look.shape === 'facet' ? 0 : 0.03 },
      uCore: { value: color(look.core) }, uRim: { value: color(look.rim) }, uEye: { value: color(look.eye ?? look.core) },
      uEyes: { value: look.eye ? 1 : 0 }, uRimPower: { value: look.rimPower }, uEmissive: { value: look.emissive },
      uSteps: { value: look.toonSteps },
    },
  });
}

function trailPath(spec: WispPoseSpec, s: number): Vector3 {
  const z = s * spec.trailLength;
  const x = -spec.trailBend * s * s * spec.trailLength * 0.35 + Math.sin(s * 7) * 0.12 * s;
  return new Vector3(x, Math.sin(s * 9) * 0.08 * s + s * 0.15, z);
}

function trailGeometry(): BufferGeometry {
  const n = WISP_TRAIL_SEGMENTS + 1;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute('aTangent', new BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute('aSide', new BufferAttribute(new Float32Array(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 1 : -1))), 1));
  g.setAttribute('aU', new BufferAttribute(new Float32Array(Array.from({ length: n * 2 }, (_, i) => Math.floor(i / 2) / (n - 1))), 1));
  const index: number[] = [];
  for (let i = 0; i < n - 1; i++) {index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);}
  g.setIndex(index);
  return g;
}

function writeTrail(g: BufferGeometry, spec: WispPoseSpec): void {
  const pos = g.getAttribute('position') as BufferAttribute;
  const tan = g.getAttribute('aTangent') as BufferAttribute;
  const step = 1 / WISP_TRAIL_SEGMENTS;
  for (let i = 0; i <= WISP_TRAIL_SEGMENTS; i++) {
    const p = trailPath(spec, i * step);
    const t = trailPath(spec, i * step + step * 0.5).sub(trailPath(spec, i * step - step * 0.5)).normalize();
    for (const k of [0, 1]) {
      pos.setXYZ(i * 2 + k, p.x, p.y, p.z);
      tan.setXYZ(i * 2 + k, t.x, t.y, t.z);
    }
  }
  pos.needsUpdate = true;
  tan.needsUpdate = true;
  g.computeBoundingSphere();
}

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function writeEmbers(g: BufferGeometry, spec: WispPoseSpec, count: number): void {
  const pos = g.getAttribute('position') as BufferAttribute;
  const rnd = seeded(7);
  for (let i = 0; i < count; i++) {
    const burst = rnd() < spec.burst;
    const s = rnd();
    const base = burst ? new Vector3() : trailPath(spec, s);
    const spread = burst ? 1.2 + rnd() * 2.4 : 0.15 + s * 0.9;
    const dir = new Vector3(rnd() - 0.5, rnd() * 0.9 - 0.2, rnd() - 0.5).normalize().multiplyScalar(spread);
    if (!burst && spec.trailBend > 1) {dir.x += 0.6 * s * spec.trailLength * 0.3;}
    pos.setXYZ(i, base.x + dir.x, Math.max(base.y + dir.y, -WISP_HOVER + 0.05), base.z + dir.z);
  }
  pos.needsUpdate = true;
  g.computeBoundingSphere();
}

function emberGeometry(count: number): BufferGeometry {
  const g = new BufferGeometry();
  const rnd = seeded(3);
  g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('aSize', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => 0.4 + rnd() * rnd() * 1.6)), 1));
  return g;
}

function glowMaterial(hex: string, opacity: number, falloff: number, look: WispLook): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: BILLBOARD_VERTEX, fragmentShader: GLOW_FRAGMENT, ...blend(look),
    uniforms: { uSize: { value: 1 }, uColor: { value: color(hex) }, uOpacity: { value: opacity }, uFalloff: { value: falloff } },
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
      uWidth: { value: look.trailWidth }, uTaper: { value: 0.7 }, uHead: { value: color(look.trailHead) }, uEnd: { value: color(look.trailEnd) },
      uOpacity: { value: look.trailOpacity }, uStreaks: { value: look.trailStreaks }, uFade: { value: 0.85 },
    },
  }));
  const embers = new Points(emberGeometry(look.embers), new ShaderMaterial({
    vertexShader: EMBER_VERTEX, fragmentShader: EMBER_FRAGMENT, ...blend(look),
    uniforms: { uSize: { value: look.emberSize }, uScale: { value: 1 }, uColor: { value: color(look.ember) }, uOpacity: { value: 1 } },
  }));
  const flatMaterial = (hex: string, opacity: number, frag: string): ShaderMaterial => new ShaderMaterial({
    vertexShader: FLAT_VERTEX, fragmentShader: frag, ...blend(look),
    uniforms: { uColor: { value: color(hex) }, uOpacity: { value: opacity }, uFalloff: { value: 1.6 }, uWidth: { value: 0.09 } },
  });
  const pool = new Mesh(new PlaneGeometry(1, 1), flatMaterial(look.pool, look.poolOpacity, GLOW_FRAGMENT));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -WISP_HOVER + 0.02;
  const ring = new Mesh(new PlaneGeometry(1, 1), flatMaterial(look.ring, 1, RING_FRAGMENT));
  const light = new PointLight(look.light, look.lightIntensity, 14, 2);
  body.add(core);
  group.add(halo, trail, embers, pool, ring, light);
  for (const o of [halo, trail, embers, pool, ring]) {o.frustumCulled = false;}
  const parts = [core, halo, trail, embers, pool, ring];

  return {
    group, light,
    heroDraws: () => parts.filter((p) => p.visible).length,
    setPose(pose: WispPose, time: number): void {
      const spec = WISP_POSES[pose];
      setUniform(coreMat, 'uStretch', spec.stretch);
      setUniform(coreMat, 'uSquash', spec.squash);
      setUniform(coreMat, 'uTime', time);
      body.rotation.z = spec.lean;
      body.rotation.y = -spec.lean * 0.6;
      setUniform(halo.material as ShaderMaterial, 'uSize', 2.6 * spec.halo);
      pool.scale.setScalar(3.2 * spec.light);
      light.intensity = look.lightIntensity * spec.light;
      writeTrail(trail.geometry, spec);
      writeEmbers(embers.geometry, spec, look.embers);
      ring.visible = spec.ring !== 'none';
      ring.scale.setScalar(spec.ringSize);
      ring.rotation.set(spec.ring === 'ground' ? -Math.PI / 2 : 0, spec.ring === 'wake' ? WAKE_TURN : 0, 0);
      ring.position.set(0, spec.ring === 'ground' ? -WISP_HOVER + 0.04 : 0, spec.ring === 'wake' ? 1.4 : 0);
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
