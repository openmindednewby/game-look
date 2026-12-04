import { shapedNormal, tubeShape } from './tube-shape';

const AXIS = [[0, 0, 0], [0, 1, 0], [0.2, 2, 0.1], [0.6, 3, 0.3]] as const;
const close = (a: readonly number[], b: readonly number[], digits = 6): void => {a.forEach((v, i) => {expect(v).toBeCloseTo(b[i] ?? NaN, digits);});};
const POINTS = [[0.3, 0.4, -0.2], [-0.2, 1.7, 0.2], [0.5, 2.8, 0.3], [0.1, -0.5, 0.1], [0.6, 3.4, 0.3]] as const;

describe('tubeShape', () => {
  it('leaves every point in place when both axes are the same', () => {
    const same = tubeShape(AXIS, AXIS.map((at) => ({ at })), 0.3);
    POINTS.forEach((p) => {close(same(p), p);});
  });

  it('widens one side only and keeps the other', () => {
    const flared = tubeShape([[0, 0, 0], [0, 1, 0]], [{ at: [0, 0, 0], left: 2 }, { at: [0, 1, 0], left: 2 }], 0.3);
    close(flared([-0.3, 0.5, 0]), [-0.6, 0.5, 0]);
    close(flared([0.3, 0.5, 0]), [0.3, 0.5, 0]);
  });

  it('carries a point along and round when the axis is laid over', () => {
    const laid = tubeShape([[0, 0, 0], [0, 1, 0]], [{ at: [0, 0, 0] }, { at: [2, 0, 0] }], 0.3);
    close(laid([0, 0.5, 0.2]), [1, 0, 0.2]);
    close(laid([0.2, 0.5, 0]), [1, -0.2, 0]);
  });

  it('refuses axes that do not match', () => {
    expect(() => tubeShape(AXIS, [{ at: [0, 0, 0] }], 0.3)).toThrow('same stops');
    expect(() => tubeShape([[0, 0, 0]], [{ at: [0, 0, 0] }], 0.3)).toThrow('same stops');
  });
});

describe('shapedNormal', () => {
  it('turns with the surface', () => {
    const laid = tubeShape([[0, 0, 0], [0, 1, 0]], [{ at: [0, 0, 0] }, { at: [1, 0, 0] }], 0.3);
    close(shapedNormal(laid, [0.3, 0.5, 0], [1, 0, 0]), [0, -1, 0], 4);
    close(shapedNormal(laid, [0, 0.5, 0.3], [0, 1, 0]), [1, 0, 0], 4);
  });

  it('has a length even where the shape falls flat', () => {
    close(shapedNormal(() => [0, 0, 0], [0, 0, 0], [0, 0, 1]), [0, 0, 0]);
  });
});
