import { must } from './must';

type Point = readonly [x: number, y: number, z: number];

/** One cross-section of a tube along a rising axis: its centre, and how many times wider it is on its -x side, its +x side and front to back. */
export interface TubeStop { readonly at: Point; readonly left?: number; readonly right?: number; readonly deep?: number }

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const ease = (v: number): number => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };

/** Smooth value through evenly numbered stops at i + f. */
function through(values: readonly number[], i: number, f: number): number {
  const at = (k: number): number => must(values[Math.min(values.length - 1, Math.max(0, k))]);
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3);
}

/** Turns `v` by the shortest way that takes direction `a` to direction `b` (unit length, not opposite). */
function turned(v: Point, a: Point, b: Point): Point {
  const [x, y, z] = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const k = (x * v[0] + y * v[1] + z * v[2]) / (1 + c);
  return [v[0] * c + y * v[2] - z * v[1] + x * k, v[1] * c + z * v[0] - x * v[2] + y * k, v[2] * c + x * v[1] - y * v[0] + z * k];
}

/**
 * Reshapes a tube-like body: a point sitting on the axis `from` (whose y rises from stop to stop) moves to the same place on the axis `to`,
 * turned with it and scaled by its widths. Equal axes without widths leave every point where it is.
 */
export function tubeShape(from: readonly Point[], to: readonly TubeStop[], radius: number): (p: Point) => Point {
  if (from.length !== to.length || from.length < 2) {throw new Error(`a tube shape needs the same stops on both axes, got ${from.length} and ${to.length}`);}
  const heights = from.map((p) => p[1]);
  const axis = (points: readonly Point[], i: number, f: number): Point => [0, 1, 2].map((k) => through(points.map((p) => must(p[k])), i, f)) as unknown as Point;
  const way = (points: readonly Point[], i: number, f: number): Point => {
    const [a, b] = [axis(points, i, f - 0.02), axis(points, i, f + 0.02)];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const l = Math.hypot(...d);
    return [d[0] / l, d[1] / l, d[2] / l];
  };
  const target = to.map((s) => s.at);
  const [left, right, deep] = [to.map((s) => s.left ?? 1), to.map((s) => s.right ?? 1), to.map((s) => s.deep ?? 1)];
  return (p) => {
    let i = 0;
    while (i < heights.length - 2 && p[1] > must(heights[i + 1])) {i += 1;}
    const [low, high] = [must(heights[i]), must(heights[i + 1])];
    let f = Math.min(1, Math.max(0, (p[1] - low) / (high - low)));
    for (let n = 0; n < 4; n++) {f = Math.min(1, Math.max(0, f - (axis(from, i, f)[1] - p[1]) / (high - low)));}
    const centre = axis(from, i, f);
    const off: Point = [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
    const wide = mix(through(left, i, f), through(right, i, f), ease(0.5 + off[0] / (2 * radius)));
    const moved = turned([off[0] * wide, off[1], off[2] * through(deep, i, f)], way(from, i, f), way(target, i, f));
    const at = axis(target, i, f);
    return [at[0] + moved[0], at[1] + moved[1], at[2] + moved[2]];
  };
}

/** Where a surface facing `normal` at `p` faces once `shape` has moved it. */
export function shapedNormal(shape: (p: Point) => Point, p: Point, normal: Point, step = 1e-3): Point {
  const [x, y, z] = normal;
  const flat: Point = Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const side: Point = [flat[1] * z - flat[2] * y, flat[2] * x - flat[0] * z, flat[0] * y - flat[1] * x];
  const l = Math.hypot(...side);
  const a: Point = [side[0] / l, side[1] / l, side[2] / l];
  const b: Point = [y * a[2] - z * a[1], z * a[0] - x * a[2], x * a[1] - y * a[0]];
  const along = (d: Point): Point => {
    const [m, n] = [shape([p[0] - d[0] * step, p[1] - d[1] * step, p[2] - d[2] * step]), shape([p[0] + d[0] * step, p[1] + d[1] * step, p[2] + d[2] * step])];
    return [n[0] - m[0], n[1] - m[1], n[2] - m[2]];
  };
  const [u, v] = [along(a), along(b)];
  const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
  const k = Math.hypot(...out) || 1;
  return [out[0] / k, out[1] / k, out[2] / k];
}
