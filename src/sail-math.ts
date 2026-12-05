import { must } from './must';

type Point = readonly [x: number, y: number, z: number];

export interface SailShape { readonly heart: Point; readonly tips: readonly Point[]; readonly edges: readonly Point[]; readonly full: number; readonly folds: number }

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const mixPoint = (a: Point, b: Point, k: number): Point => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

export function mixSails(a: SailShape, b: SailShape, k: number): SailShape {
  if (a.tips.length !== b.tips.length) {throw new Error(`sails need the same corners, got ${a.tips.length} and ${b.tips.length}`);}
  return { heart: mixPoint(a.heart, b.heart, k), tips: a.tips.map((p, i) => mixPoint(p, must(b.tips[i]), k)), edges: a.edges.map((p, i) => mixPoint(p, must(b.edges[i]), k)), full: mix(a.full, b.full, k), folds: mix(a.folds, b.folds, k) };
}

export function hemPoint({ tips, edges }: SailShape, round: number): Point {
  const n = tips.length;
  const at = ((round % n) + n) % n;
  const i = Math.floor(at);
  const f = at - i;
  const [a, e, b] = [must(tips[i]), must(edges[i]), must(tips[(i + 1) % n])];
  const [p, q, r] = [(1 - f) * (1 - 2 * f), 4 * f * (1 - f), f * (2 * f - 1)];
  return [a[0] * p + e[0] * q + b[0] * r, a[1] * p + e[1] * q + b[1] * r, a[2] * p + e[2] * q + b[2] * r];
}

export function pushOf({ heart, tips }: SailShape): Point {
  const mean = (k: 0 | 1 | 2): number => tips.reduce((sum, p) => sum + p[k], 0) / tips.length;
  return [heart[0] - mean(0), heart[1] - mean(1), heart[2] - mean(2)];
}

export function sailPoint(shape: SailShape, round: number, out: number, flutter = 0, time = 0): Point {
  const hem = hemPoint(shape, round);
  const push = pushOf(shape);
  const long = Math.hypot(...push) || 1;
  const free = Math.abs(Math.sin(Math.PI * round));
  const swell = shape.full * out * (1 - out) + (shape.folds * out * (1 - 0.6 * out) * (0.7 * Math.cos(2 * Math.PI * round) + 0.3 * Math.cos(6 * Math.PI * round + 1)) + flutter * out ** 3 * free * Math.sin(round * 9.4 - time * 13)) / long;
  return [0, 1, 2].map((k) => mix(must(shape.heart[k]), must(hem[k]), out) + must(push[k]) * swell) as unknown as Point;
}
