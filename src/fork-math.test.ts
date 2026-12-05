import { between, growFork, jagged, rippleTile, type Spot } from './fork-math';

const LOOK = { from: [0, 0, 0], to: [0, 10, 0], radius: 0.5, tip: 0.05, jag: 0.2, halvings: 3, depth: 2, branches: 3, branchLong: 0.5, branchRadius: 0.6, spread: 0.7, seed: 4 } as const;
const gap = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('jagged', () => {
  it('keeps both ends and doubles the pieces at each halving', () => {
    const line = jagged([[0, 0, 0], [0, 4, 0]], 3, 0.2, 1);
    expect(line).toHaveLength(9);
    expect(line[0]).toEqual([0, 0, 0]);
    expect(line[8]).toEqual([0, 4, 0]);
  });
  it('stays in one plane when flat is 0', () => {
    expect(jagged([[0, 0, 0], [0, 4, 0]], 3, 0.3, 1, 0).every((p) => Math.abs(p[2]) < 1e-9)).toBe(true);
  });
  it('is straight without jag', () => {
    jagged([[0, 0, 0], [0, 4, 0]], 2, 0, 1).forEach((p, i) => {expect(gap(p, between([0, 0, 0], [0, 4, 0], i / 4))).toBeLessThan(1e-9);});
  });
});

describe('growFork', () => {
  it('grows every branch out of a point of its parent, never wider than it', () => {
    const all = growFork(LOOK);
    expect(all).toHaveLength(1 + 3 + 6);
    for (const f of all.filter((x) => x.depth > 0)) {
      const root = f.points[0]!;
      const held = all.filter((p) => p.depth === f.depth - 1).flatMap((p) => p.points).filter((p) => gap(p.at, root.at) < 1e-9);
      expect(held.length).toBeGreaterThan(0);
      expect(Math.max(...held.map((p) => p.radius))).toBeGreaterThanOrEqual(root.radius);
    }
  });
  it('gives the same fork for the same seed and another for another', () => {
    expect(growFork(LOOK)).toEqual(growFork(LOOK));
    expect(growFork({ ...LOOK, seed: 5 })).not.toEqual(growFork(LOOK));
  });
});

describe('rippleTile', () => {
  it('repeats without a seam: the step over the border is no larger than the steps inside', () => {
    const n = 64;
    const t = rippleTile(n, 12, 3);
    const step = (i: number, k: number): number => Math.max(...Array.from({ length: n }, (_, j) => Math.abs((t[(j * n + i) * 3] ?? 0) - (t[(j * n + k) * 3] ?? 0))));
    const inside = Math.max(...Array.from({ length: n - 1 }, (_, i) => step(i, i + 1)));
    expect(step(n - 1, 0)).toBeLessThanOrEqual(inside * 1.2);
  });
});
