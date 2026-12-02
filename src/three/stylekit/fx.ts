import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, Points, PointsMaterial, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three';
import type { EnvRecipe, FxRecipe } from '../../style';
import { seeded } from '../../style';

const TEX = 64;
const TRAIL_STEPS = 28;
const textures = new Map<string, CanvasTexture>();

interface TrailRing {
  readonly up: Vector3;
  readonly down: Vector3;
  readonly t: number;
  readonly alpha: number;
}

function radial(key: string, rgb: string, stops: readonly (readonly [number, number])[]): CanvasTexture {
  const hit = textures.get(key);
  if (hit) {return hit;}
  const c = document.createElement('canvas');
  c.width = TEX;
  c.height = TEX;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(TEX / 2, TEX / 2, 0, TEX / 2, TEX / 2, TEX / 2);
    stops.forEach(([at, a]) => g.addColorStop(at, `rgba(${rgb},${a})`));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TEX, TEX);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  textures.set(key, t);
  return t;
}

/** The shared soft round glow texture. */
export function glowTexture(): CanvasTexture {
  return radial('glow', '255,255,255', [[0, 1], [0.22, 0.5], [0.55, 0.12], [1, 0]]);
}

/** An additive camera-facing glow card. */
export function createGlowSprite(color: string, size: number): Sprite {
  const s = new Sprite(new SpriteMaterial({ map: glowTexture(), color, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.set(size, size, 1);
  return s;
}

/** A soft contact shadow under a model. */
export function createBlobShadow(radius: number, opacity: number): Mesh {
  const map = radial('shadow', '0,0,0', [[0, 1], [0.6, 0.5], [1, 0]]);
  const m = new Mesh(new PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity }));
  m.position.y = 0.025;
  return m;
}

/** Floating particles in a box: one draw. */
export function createMotes(m: EnvRecipe['motes'], box: { x: readonly [number, number]; y: readonly [number, number]; z: readonly [number, number] }, seed: number, additive: boolean): Points {
  const rnd = seeded(seed);
  const pos = new Float32Array(m.count * 3);
  const span = (r: readonly [number, number]): number => r[0] + rnd() * (r[1] - r[0]);
  for (let i = 0; i < m.count; i++) {pos.set([span(box.x), span(box.y), span(box.z)], i * 3);}
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  return new Points(g, new PointsMaterial({ color: m.color, size: m.size, map: glowTexture(), transparent: true, depthWrite: false, blending: additive ? AdditiveBlending : NormalBlending }));
}

/** A tapering cross-ribbon speed trail along a path sampled by distance behind the runner. */
export function createTrail(fx: FxRecipe, at: (d: number) => Vector3): Mesh {
  const pos: number[] = [];
  const rgba: number[] = [];
  const a = new Color(fx.trail.from);
  const b = new Color(fx.trail.to);
  const c = new Color();
  const ring = (k: number, vertical: boolean): TrailRing => {
    const t = k / (TRAIL_STEPS - 1);
    const p = at(0.3 + t * fx.trail.length);
    const w = fx.trail.width * 0.5 * Math.pow(1 - t, 0.8);
    const off = vertical ? new Vector3(0, w, 0) : new Vector3(w, 0, 0);
    return { up: p.clone().add(off), down: p.clone().sub(off), t, alpha: 0.75 * Math.pow(1 - t, 1.6) };
  };
  const push = (p: Vector3, r: TrailRing): void => {
    c.copy(a).lerp(b, r.t);
    pos.push(p.x, p.y, p.z);
    rgba.push(c.r, c.g, c.b, r.alpha);
  };
  [true, false].forEach((vertical) => {
    for (let k = 0; k < TRAIL_STEPS - 1; k++) {
      const r0 = ring(k, vertical);
      const r1 = ring(k + 1, vertical);
      push(r0.up, r0); push(r0.down, r0); push(r1.up, r1);
      push(r1.up, r1); push(r0.down, r0); push(r1.down, r1);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aRgba', new BufferAttribute(new Float32Array(rgba), 4));
  return new Mesh(g, new ShaderMaterial({
    vertexShader: 'attribute vec4 aRgba; varying vec4 vC; void main() { vC = aRgba; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec4 vC; void main() { gl_FragColor = vC; \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, side: DoubleSide, blending: fx.additive ? AdditiveBlending : NormalBlending,
  }));
}

/** The impact burst at time t (0..1): sparks thrown out and falling, with a flash at the start. */
export function createBurst(fx: FxRecipe, t: number, seed: number): Group {
  const rnd = seeded(seed);
  const n = fx.burst.count;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const reach = fx.burst.radius * (1 - Math.pow(1 - t, 2));
  const c = new Color();
  for (let i = 0; i < n; i++) {
    const dir = new Vector3(rnd() * 2 - 1, rnd() * 1.6 - 0.4, rnd() * 2 - 1).normalize().multiplyScalar(reach * (0.5 + rnd() * 0.5));
    pos.set([dir.x, dir.y - t * t * 0.6, dir.z], i * 3);
    c.set(fx.burst.colors[i % fx.burst.colors.length] ?? '#ffffff');
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  const group = new Group();
  group.add(new Points(g, new PointsMaterial({
    size: fx.burst.size * (1 - t * 0.6), map: glowTexture(), vertexColors: true, transparent: true, opacity: 1 - t * 0.6, depthWrite: false,
    blending: fx.additive ? AdditiveBlending : NormalBlending,
  })));
  if (t < 0.35) {group.add(createGlowSprite(fx.burst.colors[0] ?? '#ffffff', fx.burst.radius * 1.6 * (1 - t * 2)));}
  return group;
}
