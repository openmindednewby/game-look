import { must } from './must';
import type { PainterlyLook, Vec3 } from './types';

export type Vec2 = readonly [number, number];

const TAU = Math.PI * 2;

/** Deterministic hash of a number into [0, 1). */
export function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth 1-D value noise in [0, 1) for a coordinate and a seed. */
export function smoothNoise1(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i + seed * 101) * (1 - u) + hash1(i + 1 + seed * 101) * u;
}

/** Radius along a tapering stroke: base at t=0, tip at t=1, `curve` > 1 keeps it thick for longer. */
export function taper(t: number, base: number, tip: number, curve = 1): number {
  const k = Math.min(1, Math.max(0, t)) ** curve;
  return base + (tip - base) * k;
}

export interface BentPathOptions {
  readonly origin: Vec3;
  readonly height: number;
  readonly bend: number;
  readonly lean: number;
  readonly seed: number;
  readonly segments: number;
}

/** A rising, curving centre line (trunk, stem, blade, thorn): lean grows with height, bend adds an S-curve. */
export function bentPath(o: BentPathOptions): Vec3[] {
  const phase = hash1(o.seed) * TAU;
  const out: Vec3[] = [];
  for (let i = 0; i <= o.segments; i++) {
    const t = i / o.segments;
    const side = o.lean * t * t + o.bend * Math.sin(t * Math.PI * 1.3 + phase) * t;
    const depth = o.bend * 0.4 * Math.cos(t * Math.PI + phase) * t;
    out.push([o.origin[0] + side, o.origin[1] + o.height * t, o.origin[2] + depth]);
  }
  return out;
}

/** Catmull-Rom through evenly spaced control values, sampled `perSpan` times per span. */
export function splineSample(values: readonly number[], perSpan: number): number[] {
  if (values.length < 2) {return [...values];}
  const at = (i: number): number => must(values[Math.min(values.length - 1, Math.max(0, i))]);
  const out: number[] = [];
  for (let i = 0; i < values.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < perSpan; s++) {
      const t = s / perSpan;
      out.push(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t));
    }
  }
  out.push(at(values.length - 1));
  return out;
}

/** Closed lobed outline (leaf clump, bush, cloud) around the origin: lobes plus smooth noise, never self-crossing. */
export function clumpOutline(radius: number, lobes: number, seed: number, points: number): Vec2[] {
  const phase = hash1(seed + 3) * TAU;
  const out: Vec2[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * TAU;
    const wobble = 0.22 * Math.abs(Math.sin((lobes * a) / 2 + phase)) + 0.18 * smoothNoise1((a / TAU) * lobes * 2, seed);
    const r = radius * (0.72 + wobble);
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Problems with a painterly post setting; empty when it is usable. */
export function validatePainterly(p: PainterlyLook): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(p.radius) || p.radius < 1 || p.radius > 6) {errors.push('painterly radius must be an integer in [1, 6]');}
  if (p.warp < 0 || p.warp > 0.02) {errors.push('painterly warp must be in [0, 0.02]');}
  if (p.strokes < 0 || p.strokes >= 1) {errors.push('painterly strokes must be in [0, 1)');}
  if (p.strokeScale <= 0) {errors.push('painterly strokeScale must be > 0');}
  return errors;
}
