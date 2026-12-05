import { cardSpan, chainBound, rayMisses } from './arc-bounds';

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

describe('cardSpan', () => {
  const tall = [chainBound([[0, 0, 0, 0.1], [0, 1, 0, 0.1]], 0.1), chainBound([[0, 1, 0, 0.1], [0.1, 2, 0, 0.1]], 0.1)];
  const eye = [0, 1, 6] as const;

  it('is taller than wide for an upright body seen from the front', () => {
    const [l, r, lo, hi] = cardSpan(tall, [0, 1, 0], eye);
    expect(hi - lo).toBeGreaterThan(r - l);
  });

  it('covers where each bound edge lands on the card plane', () => {
    const [l, r, lo, hi] = cardSpan(tall, [0, 1, 0], eye);
    tall.forEach((b) => {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]] as const) {
        const p = [b[0] + dx * b[3], b[1] + dy * b[3], b[2] + dz * b[3]]; const k = eye[2] / (eye[2] - (p[2] ?? 0));
        const x = (p[0] ?? 0) * k; const y = eye[1] + ((p[1] ?? 0) - eye[1]) * k - 1;
        expect(x).toBeGreaterThanOrEqual(l - 1e-9); expect(x).toBeLessThanOrEqual(r + 1e-9);
        expect(y).toBeGreaterThanOrEqual(lo - 1e-9); expect(y).toBeLessThanOrEqual(hi + 1e-9);
      }
    });
  });

  it('is empty with no bounds', () => {expect(cardSpan([], [0, 0, 0], eye)).toEqual([0, 0, 0, 0]);});
});
