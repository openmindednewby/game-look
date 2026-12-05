import { heartInGeometry, heartPlace, heartStrength } from './edge-heart';

describe('edge heart', () => {
  it('gives no heart a dark heart at the origin', () => {
    expect(heartPlace()).toEqual([0, 0, 0, 1]);
    expect(heartStrength()).toBe(0);
  });
  it('places the heart at its rest point with its reach', () => {
    expect(heartPlace({ at: [0, 1.4, 0.2], radius: 0.25, color: '#ffffff', strength: 2 })).toEqual([0, 1.4, 0.2, 0.25]);
  });
  it('never lets the reach reach zero', () => {
    expect(heartPlace({ at: [0, 0, 0], radius: 0, color: '#ffffff', strength: 1 })[3]).toBeGreaterThan(0);
  });
  it('never shines below dark', () => {
    expect(heartStrength({ at: [0, 0, 0], radius: 0.2, color: '#ffffff', strength: -3 })).toBe(0);
    expect(heartStrength({ at: [0, 0, 0], radius: 0.2, color: '#ffffff', strength: 3 })).toBe(3);
  });
  it('moves the heart into packed space and scales its reach', () => {
    const packed = heartInGeometry({ at: [0, 1, 0], radius: 0.3, color: '#ffffff', strength: 2 }, [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 1, -1, 0, 1]);
    expect(packed.at).toEqual([1, 1, 0]);
    expect(packed.radius).toBeCloseTo(0.6);
    expect(packed.strength).toBe(2);
  });
  it('leaves the heart in place under the identity', () => {
    const heart = { at: [0.1, 1.4, -0.2] as const, radius: 0.25, color: '#ffffff', strength: 1 };
    expect(heartInGeometry(heart, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])).toEqual({ ...heart, at: [0.1, 1.4, -0.2] });
  });
});
