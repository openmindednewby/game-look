import { streakColumns, surfaceDefines } from './surface-parts';

const on = (parts: Parameters<typeof surfaceDefines>[0]): string[] => Object.keys(surfaceDefines(parts)).sort();

describe('surface parts', () => {
  it('makes glass see-through only when it covers less than all', () => {
    expect(on({ glass: {} })).toEqual(['GLASS']);
    expect(on({ glass: { cover: 1 } })).toEqual(['GLASS']);
    expect(on({ glass: { cover: 0.4 } })).toEqual(['CLEAR', 'GLASS']);
  });
  it('fades glass out only when it is told by how far', () => {
    expect(on({ glass: { fadesBy: 0 } })).toEqual(['GLASS']);
    expect(on({ glass: { fadesBy: 18 } })).toEqual(['FADES', 'GLASS']);
  });
  it('switches on only the light a ground is given', () => {
    expect(on({})).toEqual([]);
    expect(on({ facets: { split: 0 } })).toEqual(['FACETS']);
    expect(on({ facets: { split: 0.5, flat: true, frost: {}, bands: {}, cast: {} } })).toEqual(['BANDS', 'CAST', 'FACETS', 'FLAT', 'FROST', 'PATCHES']);
  });
});

describe('a streak', () => {
  const plain = { from: { x: 1, y: 2, z: 3 }, to: { x: 4, y: 5, z: 6 }, halfWidth: 0.1, strength: 0.5 };
  it('is white added light on its own', () => {
    expect(streakColumns(plain)).toEqual([1, 2, 3, 0, 4, 5, 6, 0, 0.1, 0.5, 0, 0, 1, 1, 1, 1]);
  });
  it('carries its own colour and cover', () => {
    expect(streakColumns({ ...plain, tone: { r: 0.25, g: 0.5, b: 0.75 }, cover: 1 }).slice(8)).toEqual([0.1, 0.5, 1, 0, 0.25, 0.5, 0.75, 1]);
  });
});
