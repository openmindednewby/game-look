export type BoundPoint = readonly [x: number, y: number, z: number, radius: number];
export type Bound = readonly [x: number, y: number, z: number, reach: number];

export function chainBound(points: readonly BoundPoint[], halo: number): Bound {
  if (points.length === 0) {return [0, 0, 0, 0];}
  const low = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k] ?? 0)));
  const high = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k] ?? 0)));
  const [x = 0, y = 0, z = 0] = low.map((v, k) => (v + (high[k] ?? v)) / 2);
  const reach = Math.max(...points.map((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) + p[3]));
  return [x, y, z, reach + halo];
}

export function rayMisses(bound: Bound, from: readonly [number, number, number], way: readonly [number, number, number]): boolean {
  const [dx, dy, dz] = [bound[0] - from[0], bound[1] - from[1], bound[2] - from[2]];
  const [wx, wy, wz] = way;
  return Math.hypot(dy * wz - dz * wy, dz * wx - dx * wz, dx * wy - dy * wx) > bound[3];
}

export type Span = readonly [left: number, right: number, low: number, high: number];
type Triple = readonly [number, number, number];

const dot3 = (a: Triple, b: Triple): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function cardSpan(bounds: readonly Bound[], centre: Triple, eye: Triple): Span {
  const away: Triple = [eye[0] - centre[0], eye[1] - centre[1], eye[2] - centre[2]];
  const far = Math.hypot(...away);
  if (bounds.length === 0 || far < 1e-6) {return [0, 0, 0, 0];}
  const to: Triple = [away[0] / far, away[1] / far, away[2] / far];
  const flat = Math.hypot(to[0], to[2]) || 1;
  const right: Triple = [to[2] / flat, 0, -to[0] / flat];
  const up: Triple = [to[1] * right[2] - to[2] * right[1], to[2] * right[0] - to[0] * right[2], to[0] * right[1] - to[1] * right[0]];
  const span = [Infinity, -Infinity, Infinity, -Infinity];
  for (const b of bounds) {
    const off: Triple = [b[0] - centre[0], b[1] - centre[1], b[2] - centre[2]];
    const grow = far / Math.max(far - dot3(off, to) - b[3], far * 0.1);
    const [x, y, r] = [dot3(off, right) * grow, dot3(off, up) * grow, b[3] * grow];
    span[0] = Math.min(span[0] ?? 0, x - r); span[1] = Math.max(span[1] ?? 0, x + r);
    span[2] = Math.min(span[2] ?? 0, y - r); span[3] = Math.max(span[3] ?? 0, y + r);
  }
  return [span[0] ?? 0, span[1] ?? 0, span[2] ?? 0, span[3] ?? 0];
}
