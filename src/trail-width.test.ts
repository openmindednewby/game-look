import { steadyWidths } from './trail-width';

const line = Array.from({ length: 41 }, (_, i) => [0, i * 5] as const);
const worst = (w: readonly number[]): number => Math.max(...w.slice(1).map((v, i) => Math.abs(v - (w[i] ?? 0)) / 5));

describe('steadyWidths', () => {
  it('removes a step and a blunt tip', () => {
    const bad = line.map((_, i) => (i === 40 ? 0 : i > 20 ? 60 : 20));
    expect(worst(bad)).toBeGreaterThan(5);
    expect(worst(steadyWidths(line, bad, 0.25))).toBeLessThanOrEqual(0.2500001);
  });

  it('leaves an even trail alone and never widens', () => {
    const good = line.map((_, i) => 60 - i);
    expect(steadyWidths(line, good, 0.25)).toEqual(good);
    const bad = line.map((_, i) => (i % 2 ? 40 : 10));
    steadyWidths(line, bad, 0.25).forEach((w, i) => {expect(w).toBeLessThanOrEqual(bad[i] ?? 0);});
  });
});
