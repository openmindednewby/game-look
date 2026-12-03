import { cardsInView } from './path-math';

const at = (z: number): { base: { x: number; z: number } } => ({ base: { x: 0, z } });
const view = (capacity: number): Parameters<typeof cardsInView>[1] => ({ eye: { x: 0, z: 0 }, forward: { x: 0, z: -1 }, fade: 100, capacity });
const depths = (zs: readonly number[], capacity: number): number[] => cardsInView(zs.map(at), view(capacity)).map((c) => c.base.z);

describe('cardsInView', () => {
  it('cardsInView_cardsBehindAndBeyondTheFade_areDropped', () => {
    expect(depths([-10, 5, -60, -140], 8)).toEqual([-60, -10]);
  });

  it('cardsInView_moreCardsThanCapacity_keepsTheNearest', () => {
    expect(depths([-10, -60, -30], 2)).toEqual([-30, -10]);
  });
});
