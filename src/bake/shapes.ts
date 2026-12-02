import { poseFigure } from './figure';
import { hash2 } from './noise';
import type { Blob, CanopyShape, FanShape, ShapeRecipe, Silhouette, StrokeSeg, TrunkShape, TuftShape, SpriteVec } from './types';

const TRUNK_STEPS = 10;
const BLADE_STEPS = 5;
const rnd = (seed: number, i: number): number => hash2(i, 7, seed);

function polyline(points: readonly SpriteVec[], ra: number, rb: number, curve = 1): StrokeSeg[] {
  const n = points.length - 1;
  const r = (k: number): number => ra + (rb - ra) * (k / n) ** curve;
  const segs: StrokeSeg[] = [];
  let prev: SpriteVec | undefined;
  points.forEach((b, k) => {
    if (prev) {segs.push({ a: prev, b, ra: r(k - 1), rb: r(k) });}
    prev = b;
  });
  return segs;
}

function trunk(s: TrunkShape): Silhouette {
  const phase = rnd(s.seed, 1) * Math.PI * 2;
  const xAt = (t: number): number => 0.5 + s.lean * t + s.bend * Math.sin(t * Math.PI * 1.4 + phase) * t;
  const pts: SpriteVec[] = [];
  for (let k = 0; k <= TRUNK_STEPS; k++) {pts.push([xAt(k / TRUNK_STEPS), 0.02 + 0.94 * (k / TRUNK_STEPS)]);}
  const segs = polyline(pts, s.base, s.tip, 0.7);
  for (let b = 0; b < s.branches; b++) {
    const t = 0.45 + 0.45 * rnd(s.seed, 10 + b);
    const side = b % 2 ? 1 : -1;
    const from: SpriteVec = [xAt(t), 0.02 + 0.94 * t];
    const len = 0.12 + 0.12 * rnd(s.seed, 20 + b);
    const mid: SpriteVec = [from[0] + side * len * 0.6, from[1] + len * 0.35];
    const end: SpriteVec = [from[0] + side * len, from[1] + len * 0.9];
    segs.push(...polyline([from, mid, end], s.base * (1 - t) * 0.6 + s.tip, s.tip * 0.3));
  }
  for (let r = 0; r < s.roots; r++) {
    const side = r % 2 ? 1 : -1;
    const reach = s.base * (1.6 + rnd(s.seed, 30 + r) * 1.4);
    segs.push(...polyline([[0.5, 0.08], [0.5 + side * reach * 0.6, 0.025], [0.5 + side * reach * 1.4, 0]], s.base * 0.55, s.tip * 0.4));
  }
  return { segs, blobs: [] };
}

function canopy(s: CanopyShape): Silhouette {
  const blobs: Blob[] = [];
  for (let i = 0; i < s.lobes; i++) {
    const a = (i / s.lobes) * Math.PI * 2 + rnd(s.seed, i) * 0.8;
    const d = 0.18 + 0.12 * rnd(s.seed, 40 + i);
    const r = 0.1 + 0.08 * rnd(s.seed, 80 + i);
    blobs.push({ at: [0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d * s.squash], r });
  }
  blobs.push({ at: [0.5, 0.5], r: 0.22 });
  return { segs: [], blobs };
}

function tuft(s: TuftShape): Silhouette {
  const segs: StrokeSeg[] = [];
  for (let i = 0; i < s.blades; i++) {
    const u = s.blades > 1 ? i / (s.blades - 1) - 0.5 : 0;
    const ang = u * s.spread + (rnd(s.seed, i) - 0.5) * 0.3;
    const len = 0.6 + 0.38 * rnd(s.seed, 50 + i);
    const pts: SpriteVec[] = [];
    for (let k = 0; k <= BLADE_STEPS; k++) {
      const t = k / BLADE_STEPS;
      const a = ang + s.curl * t * t * Math.sign(ang || 1);
      pts.push([0.5 + u * 0.25 + Math.sin(a) * len * t * 0.5, Math.cos(a) * len * t]);
    }
    segs.push(...polyline(pts, s.width, s.width * 0.08, 0.8));
  }
  return { segs, blobs: [] };
}

function fan(s: FanShape): Silhouette {
  const segs: StrokeSeg[] = [];
  for (let i = 0; i < s.spikes; i++) {
    const u = s.spikes > 1 ? i / (s.spikes - 1) - 0.5 : 0;
    const a = u * s.spread + (rnd(s.seed, i) - 0.5) * 0.25;
    const len = 0.55 + 0.4 * rnd(s.seed, 60 + i) * (1 - Math.abs(u));
    segs.push({ a: [0.5 + u * 0.4, s.body * 0.6], b: [0.5 + Math.sin(a) * len * 0.5, Math.cos(a) * len], ra: s.width, rb: 0.004 });
  }
  const blobs: Blob[] = [{ at: [0.5, s.body * 0.4], r: s.body }, { at: [0.32, s.body * 0.3], r: s.body * 0.75 }, { at: [0.68, s.body * 0.3], r: s.body * 0.75 }];
  return { segs, blobs };
}

/** Turns a shape recipe into strokes and blobs in sprite space. */
export function shapeSilhouette(shape: ShapeRecipe): Silhouette {
  switch (shape.kind) {
    case 'trunk': return trunk(shape);
    case 'canopy': return canopy(shape);
    case 'tuft': return tuft(shape);
    case 'fan': return fan(shape);
    case 'custom': return { segs: shape.segs, blobs: shape.blobs };
    case 'figure': return poseFigure(shape.rig, shape.pose, shape.aspect, shape);
  }
}
