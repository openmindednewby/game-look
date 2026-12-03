import { paintBrushTile, paintHairFan } from './paint-tiles';
import { type TuftBall, tuftBall } from './tuft-math';

const BALL: TuftBall = { count: 60, radius: 2, coreShare: 0.2, fan: 0.5, cup: 0.4, sides: 6, seed: 3 };
const at = (m: { position: number[] }, i: number): number => Math.hypot(...m.position.slice(i * 3, i * 3 + 3));

describe('tuftBall', () => {
  it('starts every stem on the core and ends it inside the skin, where its fan sits', () => {
    const m = tuftBall(BALL);
    const points = 4 + 1 + BALL.sides;
    expect(m.position.length / 3).toBe(BALL.count * points);
    for (let i = 0; i < BALL.count; i++) {
      expect(at(m, i * points)).toBeCloseTo(0.4, 5);
      expect(at(m, i * points + 4)).toBeGreaterThan(1.7);
      expect(at(m, i * points + 4)).toBeLessThan(1.85);
      expect(at(m, i * points + 4)).toBeCloseTo(at(m, i * points + 1), 5);
    }
  });

  it('leaves the bite empty', () => {
    const m = tuftBall({ ...BALL, bite: { toward: [0, 1, 0], cos: 0.5 } });
    expect(m.shade.length).toBeLessThan(tuftBall(BALL).shade.length);
    expect(m.axis.filter((_, i) => i % 3 === 1).every((y) => y <= 0.5)).toBe(true);
  });
});

describe('painted tiles', () => {
  it('keeps hairs off the border and fills the middle', () => {
    const px = paintHairFan({ pixels: 64, hairs: 12, sideHairs: 2, halfWidthPixels: 0.9, seed: 1 });
    expect(px[(32 * 64 + 32) * 4 + 3]).toBeGreaterThan(200);
    expect(Math.max(...Array.from({ length: 64 }, (_, i) => px[i * 4 + 3] ?? 0))).toBe(0);
  });

  it('has no seam: neighbours across the edge differ no more than inside', () => {
    const n = 128;
    const px = paintBrushTile({ pixels: n, strokes: 300, lengthShare: 0.3, seed: 5 });
    const step = (a: number, b: number): number => Array.from({ length: n }, (_, j) => Math.abs((px[j * n + a] ?? 0) - (px[j * n + b] ?? 0))).reduce((x, y) => x + y, 0) / n;
    const inside = Array.from({ length: n - 1 }, (_, i) => step(i, i + 1));
    expect(step(n - 1, 0)).toBeLessThanOrEqual(Math.max(...inside));
  });
});
