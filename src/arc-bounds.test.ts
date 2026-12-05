import { chainBound, rayMisses } from './arc-bounds';

describe('chainBound', () => {
  const chain = [[0, 0, 0, 0.2], [1, 2, 0, 0.1], [2, 0, 1, 0.05]] as const;

  it('holds every point with its radius and the halo', () => {
    const b = chainBound(chain, 0.3);
    chain.forEach((p) => {expect(Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]) + p[3] + 0.3).toBeLessThanOrEqual(b[3] + 1e-9);});
  });

  it('is empty for no points', () => {expect(chainBound([], 1)).toEqual([0, 0, 0, 0]);});
});

describe('rayMisses', () => {
  const b = chainBound([[0, 0, 0, 0.2], [0, 1, 0, 0.2]], 0.1);

  it('keeps a ray through the chain', () => {expect(rayMisses(b, [0, 0.5, 10], [0, 0, -1])).toBe(false);});

  it('drops a ray that passes far away', () => {expect(rayMisses(b, [5, 0.5, 10], [0, 0, -1])).toBe(true);});
});
