import { paintWaveTile, type WaveTile } from './wave-tile';

const TILE: WaveTile = { pixels: 64, waves: 14, shortest: 9, oneWay: 0.6, seed: 5 };
const at = (p: Uint8Array, x: number, y: number, k: number): number => p[((y % 64) * 64 + (x % 64)) * 4 + k] as number;

describe('a wave tile', () => {
  const p = paintWaveTile(TILE);
  it('has no seam: the step over its border is no larger than the steps inside it', () => {
    const step = (x: number): number => Math.max(...Array.from({ length: 64 }, (_, y) => Math.abs(at(p, x + 1, y, 2) - at(p, x, y, 2))));
    const inside = Math.max(...Array.from({ length: 63 }, (_, x) => step(x)));
    expect(step(63)).toBeLessThanOrEqual(inside * 1.25);
  });
  it('stores the slope of its own height', () => {
    let same = 0;
    for (let i = 0; i < 64 * 64; i++) {
      const [x, y] = [i % 64, Math.floor(i / 64)];
      const rise = at(p, x + 1, y, 2) - at(p, x + 63, y, 2);
      const slope = at(p, x, y, 0) - 127;
      if (Math.abs(rise) > 4 && Math.abs(slope) > 4) {same += Math.sign(rise) === Math.sign(slope) ? 1 : -1;}
    }
    expect(same).toBeGreaterThan(1000);
  });
  it('gives the same picture for the same seed and another one for another seed', () => {
    expect(paintWaveTile(TILE)).toEqual(p);
    expect(paintWaveTile({ ...TILE, seed: 6 })).not.toEqual(p);
  });
});
