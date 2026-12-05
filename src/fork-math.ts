import { chance } from './throw-math';

export type Spot = readonly [x: number, y: number, z: number];
export interface ForkPoint { readonly at: Spot; readonly radius: number }
export interface Fork { readonly points: readonly ForkPoint[]; readonly depth: number }
export interface ForkLook {
  readonly from: Spot;
  readonly to: Spot;
  readonly radius: number;
  readonly tip: number;
  readonly jag: number;
  readonly halvings: number;
  readonly depth: number;
  readonly branches: number;
  readonly branchLong: number;
  readonly branchRadius: number;
  readonly spread: number;
  readonly flat?: number;
  readonly seed: number;
}

const FIRST_BRANCH = 0.22;
const LAST_BRANCH = 0.9;
const HALF = 0.5;
const SHRINK = 0.82;
const SEED_STEP = 97;

const minus = (a: Spot, b: Spot): Spot => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const between = (a: Spot, b: Spot, k: number): Spot => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

function across(way: Spot): readonly [Spot, Spot] {
  const l = Math.hypot(...way) || 1;
  const [x, y, z] = [way[0] / l, way[1] / l, way[2] / l];
  const flat = Math.hypot(x, y);
  const side: Spot = flat < 1e-4 ? [1, 0, 0] : [y / flat, -x / flat, 0];
  return [side, [y * side[2] - z * side[1], z * side[0] - x * side[2], x * side[1] - y * side[0]]];
}

export function jagged(line: readonly Spot[], halvings: number, jag: number, seed: number, flat = 1): Spot[] {
  let out = [...line];
  let share = jag;
  for (let h = 0; h < halvings; h++) {
    const next: Spot[] = [];
    out.forEach((a, i) => {
      next.push(a);
      const b = out[i + 1];
      if (!b) {return;}
      const way = minus(b, a);
      const [side, rise] = across(way);
      const push = Math.hypot(...way) * share;
      const u = (chance(i + seed, h * 2 + 1) * 2 - 1) * push;
      const v = (chance(i + seed, h * 2 + 2) * 2 - 1) * push * flat;
      const m = between(a, b, HALF);
      next.push([m[0] + side[0] * u + rise[0] * v, m[1] + side[1] * u + rise[1] * v, m[2] + side[2] * u + rise[2] * v]);
    });
    out = next;
    share *= SHRINK;
  }
  return out;
}

export function growFork(look: ForkLook): Fork[] {
  const { from, to, radius, tip, jag, halvings, depth, branches, branchLong, branchRadius, spread, seed } = look;
  const flat = look.flat ?? 1;
  const line = jagged([from, to], halvings, jag, seed, flat);
  const last = line.length - 1;
  const at = (i: number): number => radius + (tip - radius) * (i / last);
  const own: Fork = { points: line.map((p, i) => ({ at: p, radius: at(i) })), depth: 0 };
  if (depth <= 0) {return [own];}
  const way = minus(to, from);
  const [side, rise] = across(way);
  const total = Math.hypot(...way);
  const more = Array.from({ length: branches }, (_, b): Fork[] => {
    const share = FIRST_BRANCH + (LAST_BRANCH - FIRST_BRANCH) * ((b + chance(b, seed + 3)) / branches);
    const i = Math.max(1, Math.min(last - 1, Math.round(share * last)));
    const root = line[i] ?? from;
    const hand = b % 2 === seed % 2 ? 1 : -1;
    const open = spread * (0.7 + 0.6 * chance(b, seed + 5));
    const reach = total * branchLong * (1.15 - 0.55 * share) * (0.75 + 0.5 * chance(b, seed + 7));
    const turn = (chance(b, seed + 9) * 2 - 1) * flat;
    const u = Math.sin(open) * hand * Math.sqrt(1 - turn * turn * HALF);
    const v = Math.sin(open) * turn;
    const f = Math.cos(open) / total;
    const end: Spot = [root[0] + (way[0] * f + side[0] * u + rise[0] * v) * reach, root[1] + (way[1] * f + side[1] * u + rise[1] * v) * reach, root[2] + (way[2] * f + side[2] * u + rise[2] * v) * reach];
    return growFork({ ...look, from: root, to: end, radius: at(i) * branchRadius, tip: tip * branchRadius, halvings: Math.max(1, halvings - 1), depth: depth - 1, branches: Math.max(1, branches - 1), seed: seed + (b + 1) * SEED_STEP }).map((f2) => ({ ...f2, depth: f2.depth + 1 }));
  });
  return [own, ...more.flat()];
}

export function rippleTile(size: number, waves: number, seed: number): Float32Array {
  const out = new Float32Array(size * size * 3);
  const set = Array.from({ length: waves }, (_, i) => {
    const ring = 2 + Math.floor(chance(i, seed) * 9);
    const round = chance(i, seed + 1) * Math.PI * 2;
    const x = Math.round(Math.cos(round) * ring);
    const y = Math.round(Math.sin(round) * ring) || 1;
    return { x, y, start: chance(i, seed + 2) * Math.PI * 2, high: 1 / Math.hypot(x, y) };
  });
  const full = Math.sqrt(waves);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let [dx, dy, h] = [0, 0, 0];
      for (const w of set) {
        const a = ((w.x * i + w.y * j) / size) * Math.PI * 2 + w.start;
        dx += Math.cos(a) * w.x * w.high;
        dy += Math.cos(a) * w.y * w.high;
        h += Math.sin(a);
      }
      out.set([dx / full, dy / full, h / full], (j * size + i) * 3);
    }
  }
  return out;
}
