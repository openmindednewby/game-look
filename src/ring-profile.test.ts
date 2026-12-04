import { pathNeighbours, ringStrength } from './ring-profile';

const COUNT = 73;
const ring = Array.from({ length: COUNT }, (_, i) => { const a = ((i % (COUNT - 1)) / (COUNT - 1)) * Math.PI * 2; return [Math.cos(a), Math.sin(a)] as const; });
const wear = Array.from({ length: 101 }, (_, i) => i / 100);

/** Degrees between the ribbon's directions at its first and its last point, which are the same place. */
function seam(closed: boolean): number {
  const way = (i: number): number => { const [a, b] = pathNeighbours(i, COUNT, closed).map((k) => ring[k] ?? [0, 0]); return Math.atan2(b![1]! - a![1]!, b![0]! - a![0]!); };
  return Math.abs(way(0) - way(COUNT - 1)) * (180 / Math.PI);
}

describe('a closed ring', () => {
  it('has no kink where its end meets its start', () => {
    expect(seam(true)).toBeCloseTo(0, 6);
  });
  it('had a kink when its ends were treated as open', () => {
    expect(seam(false)).toBeGreaterThan(4);
  });
  it('keeps a bright line and a cover all the way round, however torn', () => {
    wear.forEach((t) => { expect(ringStrength(t).hot).toBeGreaterThanOrEqual(0.8); expect(ringStrength(t).cover).toBeGreaterThanOrEqual(0.8); });
  });
  it('broke with the wear of the first ring, which let the line go out', () => {
    expect(Math.min(...wear.map((t) => ringStrength(t, { hotKeep: 0, coverKeep: 0.45 }).hot))).toBe(0);
  });
});

describe('an open path', () => {
  it('ends at its ends', () => {
    expect([pathNeighbours(0, 5, false), pathNeighbours(2, 5, false), pathNeighbours(4, 5, false)]).toEqual([[0, 1], [1, 3], [3, 4]]);
  });
});
