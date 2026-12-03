import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { clumpOutline, smoothNoise1, splineSample, taper } from '../organic';
import { must } from '../must';
import type { Vec3 } from '../types';

export interface TubeSpec {
  readonly path: readonly Vec3[];
  readonly base: number;
  readonly tip: number;
  readonly taperCurve?: number;
}

export interface RidgeSpec {
  readonly z: number;
  readonly base: number;
  readonly amp: number;
  readonly span: number;
  readonly seed: number;
  readonly from: number;
  readonly to: number;
  readonly band: number;
  readonly floor?: number;
}

export interface ClumpSpec {
  readonly centre: Vec3;
  readonly radius: number;
  readonly lobes: number;
  readonly seed: number;
  readonly squash?: number;
}

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);
const RIDGE_SAMPLES_PER_SPAN = 8;
const DEFAULT_RIDGE_FLOOR = -40;

function ringFrame(tangent: Vector3): [Vector3, Vector3] {
  const ref = Math.abs(tangent.dot(UP)) > 0.9 ? SIDE : UP;
  const a = new Vector3().crossVectors(tangent, ref).normalize();
  const b = new Vector3().crossVectors(tangent, a).normalize();
  return [a, b];
}

function toGeometry(pos: number[], idx: number[], nor?: number[]): BufferGeometry {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  if (nor) {geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));}
  geo.setIndex(idx);
  return geo;
}

/** Many tapering curved tubes (trunks, branches, roots, grass, thorns) merged into one geometry: one draw call. */
export function buildTaperedTubes(specs: readonly TubeSpec[], radial = 6): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const s of specs) {
    const start = pos.length / 3;
    const n = s.path.length;
    for (let i = 0; i < n; i++) {
      const p = new Vector3(...must(s.path[i]));
      const prev = new Vector3(...must(s.path[Math.max(0, i - 1)]));
      const next = new Vector3(...must(s.path[Math.min(n - 1, i + 1)]));
      const [a, b] = ringFrame(next.sub(prev).normalize());
      const r = taper(i / (n - 1), s.base, s.tip, s.taperCurve ?? 1);
      for (let k = 0; k < radial; k++) {
        const ang = (k / radial) * Math.PI * 2;
        const d = a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b, Math.sin(ang));
        pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r);
        nor.push(d.x, d.y, d.z);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < radial; k++) {
        const a0 = start + i * radial + k;
        const a1 = start + i * radial + ((k + 1) % radial);
        idx.push(a0, a0 + radial, a1, a1, a0 + radial, a1 + radial);
      }
    }
  }
  return toGeometry(pos, idx, nor);
}

/** A canopy or hill silhouette whose crest is a smooth spline (no polyline zig-zag), as a flat strip at depth z. */
export function buildSplineRidge(r: RidgeSpec): BufferGeometry {
  const controls: number[] = [];
  for (let x = r.from; x <= r.to + r.span; x += r.span) {
    controls.push(r.base + r.amp * (smoothNoise1(x / r.span / 3, r.seed) * 0.65 + smoothNoise1(x / r.span, r.seed + 9) * 0.35));
  }
  const pos: number[] = [];
  const idx: number[] = [];
  splineSample(controls, RIDGE_SAMPLES_PER_SPAN).forEach((top, i) => {
    const x = r.from + (i / RIDGE_SAMPLES_PER_SPAN) * r.span;
    const bottom = r.band > 0 ? top - r.band * (0.7 + 0.3 * smoothNoise1(x * 0.2, r.seed + 4)) : (r.floor ?? DEFAULT_RIDGE_FLOOR);
    pos.push(x, top, r.z, x, bottom, r.z);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  return toGeometry(pos, idx);
}

/** Lobed leaf clumps / bushes as flat camera-facing fans, merged into one geometry. */
export function buildClumps(specs: readonly ClumpSpec[], points = 40): BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const c of specs) {
    const start = pos.length / 3;
    const [cx, cy, cz] = c.centre;
    pos.push(cx, cy, cz);
    clumpOutline(c.radius, c.lobes, c.seed, points).forEach(([x, y]) => pos.push(cx + x, cy + y * (c.squash ?? 1), cz));
    for (let i = 0; i < points; i++) {idx.push(start, start + 1 + i, start + 1 + ((i + 1) % points));}
  }
  return toGeometry(pos, idx);
}
