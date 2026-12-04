import { paintCrackTile, paintPuff } from './paint-tiles';

const n = 64;

describe('paintCrackTile', () => {
  const px = paintCrackTile({ pixels: n, plates: 4, jag: 0.2, seed: 7 });
  const at = (x: number, y: number): number => px[(y * n + x) * 4] ?? 0;

  it('holds both cracks and whole plates', () => {
    const wide = Array.from({ length: n * n }, (_, i) => px[i * 4] ?? 0);

    expect(Math.min(...wide)).toBeLessThan(20);
    expect(Math.max(...wide)).toBeGreaterThan(120);
  });

  it('repeats without a seam', () => {
    const step = (a: number, b: number): number => Array.from({ length: n }, (_, y) => Math.abs(at(a, y) - at(b, y))).reduce((s, v) => s + v, 0) / n;

    expect(step(n - 1, 0)).toBeLessThan(2.5 * Math.max(step(20, 21), step(40, 41)));
  });
});

describe('paintPuff', () => {
  it('covers the middle and is clear at the border', () => {
    const px = paintPuff({ pixels: n, lumps: 40, seed: 3 });
    const border = Array.from({ length: n }, (_, i) => px[i * 4 + 3] ?? 0);

    expect(px[((n / 2) * n + n / 2) * 4 + 3]).toBeGreaterThan(150);
    expect(Math.max(...border)).toBe(0);
  });
});
