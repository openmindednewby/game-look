import { emberSize, haloReach, seeded } from './wisp-math';

describe('wisp-math', () => {
  it('emberSize_SpreadThree_OnlyTheLargeEmbersGrow', () => {
    expect(emberSize(0, 3)).toBe(emberSize(0, 1));
    expect(emberSize(1, 3)).toBeCloseTo(5.2);
    expect(emberSize(1, 1)).toBeCloseTo(2);
  });

  it('haloReach_BandWiderThanHalo_QuadHoldsTheWholeBand', () => {
    expect(2.6 * haloReach(2.6, 0.5, 1.7)).toBeCloseTo(4.4);
  });

  it('haloReach_BandInsideHalo_QuadKeepsTheHaloSize', () => {
    expect(haloReach(6, 0.5, 1)).toBe(1);
  });

  it('haloReach_NoBand_QuadKeepsTheHaloSize', () => {
    expect(haloReach(2.6, 0.5, 0)).toBe(1);
  });

  it('seeded_SameSeed_SameValuesInUnitRange', () => {
    const a = seeded(3);
    const b = seeded(3);
    for (let i = 0; i < 50; i++) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
