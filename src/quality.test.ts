import { floorScale, POST_QUALITY, postTargetMB, scaledSize } from './quality';

describe('postTargetMB', () => {
  it('low tier at 1280x800 needs under a third of the high tier', () => {
    const high = postTargetMB(1280, 800, POST_QUALITY.high, true);
    const low = postTargetMB(1280, 800, POST_QUALITY.low, true);
    expect(high).toBeGreaterThan(55);
    expect(low).toBeLessThan(high / 3);
  });

  it('counts the paint target only when the painterly pass is on', () => {
    const on = postTargetMB(360, 640, POST_QUALITY.low, true);
    const off = postTargetMB(360, 640, POST_QUALITY.low, false);
    expect(on - off).toBeCloseTo((180 * 320 * 8) / 1048576, 5);
  });

  it('scaledSize never returns a zero dimension', () => {
    expect(scaledSize(3, 3, 0.1)).toEqual([1, 1]);
  });

  it('keeps a reduced pass at least the floor height and never above full size', () => {
    expect(floorScale(1477, 0.5, 720)).toBe(0.5);
    expect(floorScale(640, 0.5, 720)).toBe(1);
    expect(floorScale(1000, 0.5, 720)).toBeCloseTo(0.72);
    expect(floorScale(800, 1, 0)).toBe(1);
  });
});

describe('cards tier', () => {
  it('needs under a quarter of the high tier at 1280x800', () => {
    expect(postTargetMB(1280, 800, POST_QUALITY.cards, false)).toBeLessThan(postTargetMB(1280, 800, POST_QUALITY.high, false) / 4);
  });
});
