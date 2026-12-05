import { hemPoint, mixSails, sailPoint, type SailShape } from './sail-math';

const flat: SailShape = { heart: [0, 0, -0.5], tips: [[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]], edges: [[0.5, 0.5, 0], [0.5, -0.5, 0], [-0.5, -0.5, 0], [-0.5, 0.5, 0]], full: 1, folds: 0 };

describe('a sail', () => {
  it('is held at its corners however much it flutters', () => {
    flat.tips.forEach((tip, i) => { sailPoint(flat, i, 1, 0.3, 2.2).forEach((v, k) => {expect(v).toBeCloseTo(tip[k] ?? 0);}); });
  });
  it('closes round: one whole turn is the first corner again', () => {
    expect(hemPoint(flat, 4)).toEqual(hemPoint(flat, 0));
    hemPoint(flat, -0.5).forEach((v, k) => {expect(v).toBeCloseTo(flat.edges[3]?.[k] ?? 0);});
  });
  it('bulges past the straight line from the heart to the hem only when it is full', () => {
    expect(sailPoint({ ...flat, full: 0 }, 0.5, 0.5)[2]).toBeCloseTo(-0.25);
    expect(sailPoint(flat, 0.5, 0.5)[2]).toBeCloseTo(-0.375);
  });
  it('blends from one shape to another and refuses other corners', () => {
    const wide = { ...flat, tips: flat.tips.map(([x, y, z]) => [x * 3, y, z] as const) };
    expect(mixSails(flat, wide, 0.5).tips[1]).toEqual([2, 0, 0]);
    expect(() => mixSails(flat, { ...flat, tips: flat.tips.slice(1) }, 0.5)).toThrow('same corners');
  });
});
