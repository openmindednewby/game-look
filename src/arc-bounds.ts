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
