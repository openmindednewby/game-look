import { type Arc, arcShape } from './arc-shape';

const RING: Arc = { centre: [0, 1, 0], middle: 270, half: 150, radius: 0.5, halfWidth: 0.05 };
const onRing = (degrees: number, r: number): [number, number, number] => [Math.cos((degrees * Math.PI) / 180) * r, 1 + Math.sin((degrees * Math.PI) / 180) * r, 0.2];

describe('arcShape', () => {
  it('leaves every point where it is without a target', () => {
    const p = onRing(200, 0.53);
    arcShape(RING, {})(p).forEach((v, i) => {expect(v).toBeCloseTo(p[i] ?? NaN, 6);});
  });

  it('closes the break when the span becomes the whole circle', () => {
    const closed = arcShape(RING, { half: 180 });
    const [left, right] = [closed(onRing(120, 0.5)), closed(onRing(60, 0.5))];
    expect(left[0]).toBeCloseTo(right[0], 6);
    expect(left[1]).toBeCloseTo(right[1], 6);
    expect(left[1]).toBeCloseTo(1.5, 6);
  });

  it('makes a crescent that keeps its outer edge and grows inward in its middle', () => {
    const crescent = arcShape(RING, { belly: 4, horns: 0.2, inward: 1 });
    expect(1 - crescent(onRing(270, 0.55))[1]).toBeCloseTo(0.55, 6);
    expect(1 - crescent(onRing(270, 0.45))[1]).toBeCloseTo(0.15, 6);
  });

  it('scales a spoke with the radius and does not widen it', () => {
    expect(1 - arcShape(RING, { radius: 1, belly: 4 })(onRing(270, 0.25))[1]).toBeCloseTo(0.5, 6);
  });
});
