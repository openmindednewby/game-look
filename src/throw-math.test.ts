import { paintSprinkleTile } from './paint-tiles';
import { chance, clearance, coast, emitted, tossed } from './throw-math';
import { tuftBall } from './tuft-math';

describe('throw-math', () => {
  it('emitted_SameTime_SamePiecesAllYoungerThanLife', () => {
    const a = emitted(3.21, 50, 0.6);
    expect(a).toEqual(emitted(3.21, 50, 0.6));
    expect(a.length).toBe(30);
    expect(a.every((p) => p.age >= 0 && p.age <= 0.6)).toBe(true);
  });
  it('coast_LongTime_StopsAtSpeedOverDrag', () => {
    expect(coast(10, 2, 50)).toBeCloseTo(5);
    expect(coast(10, 2, 0)).toBe(0);
  });
  it('tossed_AfterFalling_RestsOnGround', () => {
    expect(tossed(0.2, 2, 9, 0.1)).toBeGreaterThan(0.2);
    expect(tossed(0.2, 2, 9, 3)).toBe(0);
  });
  it('chance_ManyPieces_SpreadOverUnitRange', () => {
    const all = Array.from({ length: 500 }, (_, i) => chance(i, 1));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(all.reduce((s, v) => s + v, 0) / 500).toBeCloseTo(0.5, 1);
  });
  it('clearance_ThingInThePath_IsZeroAndBesideItIsTheGap', () => {
    expect(clearance(() => 1.5, [[40, -1.5]], 2)).toBeCloseTo(3);
    expect(clearance(() => 1.5, [[40, -1.5], [60, 1.5]], 2)).toBe(0);
  });
});

describe('torn seed heads and flower beds', () => {
  it('tuftBall_RaggedBite_KeepsStraySeedsTheCleanCutDrops', () => {
    const ball = { count: 400, radius: 1, coreShare: 0.1, fan: 0.1, cup: 0.4, sides: 4, seed: 2 };
    const count = (ragged: number): number => tuftBall({ ...ball, bite: { toward: [1, 0, 0], cos: 0.5, ragged } }).position.length;
    expect(count(0.8)).toBeGreaterThan(count(0));
  });
  it('paintSprinkleTile_FlowersAndBlades_CoverPartOfTheTile', () => {
    const tile = paintSprinkleTile({ pixels: 128, flowers: 60, blades: 300, seed: 4 });
    const share = (channel: number): number => Array.from({ length: 128 * 128 }, (_, i) => tile[i * 4 + channel] ?? 0).filter((v) => v > 60).length / (128 * 128);
    expect(share(0)).toBeGreaterThan(0.01);
    expect(share(0)).toBeLessThan(0.2);
    expect(share(2)).toBeGreaterThan(0.05);
  });
});
