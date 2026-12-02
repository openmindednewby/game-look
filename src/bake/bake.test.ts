import { bakeAtlas, packShelves } from './atlas';
import { encodePng } from './png';
import { shapeSilhouette } from './shapes';
import { bakeSprite, silhouetteDistance } from './sprite';
import type { AssetRecipe, PaintRecipe } from './types';

const PAINT: PaintRecipe = {
  light: '#808080', shadow: '#202020', rim: '#ffffff', rimDir: [1, 0], rimWidth: 4, rimStrength: 1,
  edgeNoise: 0, grain: { scale: [8, 8], amount: 0 }, topLight: 0, smooth: 0,
};
const BLOB: AssetRecipe = { id: 'blob', width: 64, height: 64, shape: { kind: 'custom', segs: [], blobs: [{ at: [0.5, 0.5], r: 0.3 }] }, paint: PAINT };
const alphaAt = (s: { width: number; data: Uint8ClampedArray }, x: number, y: number): number => s.data[(y * s.width + x) * 4 + 3]!;
const redAt = (s: { width: number; data: Uint8ClampedArray }, x: number, y: number): number => s.data[(y * s.width + x) * 4]!;

describe('bake', () => {
  it('bakeSprite_blob_opaqueCentreClearCorner', () => {
    const s = bakeSprite(BLOB);
    expect(alphaAt(s, 32, 32)).toBe(255);
    expect(alphaAt(s, 2, 2)).toBe(0);
  });

  it('bakeSprite_rimDirRight_litEdgeBrighterThanFarEdge', () => {
    const s = bakeSprite(BLOB);
    expect(redAt(s, 32 + 17, 32)).toBeGreaterThan(redAt(s, 32 - 17, 32) + 60);
  });

  it('bakeSprite_sameRecipeAndSeed_identicalPixels', () => {
    const recipe: AssetRecipe = { ...BLOB, shape: { kind: 'canopy', seed: 4, lobes: 6, squash: 0.7 }, paint: { ...PAINT, edgeNoise: 3, grain: { scale: [4, 12], amount: 0.5 } } };
    expect(Buffer.from(bakeSprite(recipe, 9).data).equals(Buffer.from(bakeSprite(recipe, 9).data))).toBe(true);
  });

  it('shapeSilhouette_trunkWithBranchesAndRoots_addsStrokesBeyondTheColumn', () => {
    const plain = shapeSilhouette({ kind: 'trunk', seed: 1, lean: 0, bend: 0.05, base: 0.1, tip: 0.02, branches: 0, roots: 0 });
    const full = shapeSilhouette({ kind: 'trunk', seed: 1, lean: 0, bend: 0.05, base: 0.1, tip: 0.02, branches: 2, roots: 2 });
    expect(full.segs.length).toBe(plain.segs.length + 2 * 2 + 2 * 2);
  });

  it('silhouetteDistance_insideNegativeOutsidePositive', () => {
    const sil = shapeSilhouette({ kind: 'custom', segs: [], blobs: [{ at: [0.5, 0.5], r: 0.25 }] });
    expect(silhouetteDistance(sil, 50, 50, 100, 100, 0)).toBeCloseTo(-25);
    expect(silhouetteDistance(sil, 90, 50, 100, 100, 0)).toBeCloseTo(15);
  });

  it('packShelves_mixedSizes_noOverlapAndPowerOfTwoHeight', () => {
    const { rects, height } = packShelves([{ id: 'a', w: 100, h: 200 }, { id: 'b', w: 120, h: 50 }, { id: 'c', w: 200, h: 80 }, { id: 'd', w: 60, h: 60 }], 256, 2);
    for (const r of rects) {
      expect(r.x + r.w).toBeLessThanOrEqual(256);
      for (const o of rects) {
        if (o === r) {continue;}
        expect(r.x + r.w <= o.x || o.x + o.w <= r.x || r.y + r.h <= o.y || o.y + o.h <= r.y).toBe(true);
      }
    }
    expect(Math.log2(height) % 1).toBe(0);
  });

  it('packShelves_assetWiderThanAtlas_throws', () => {
    expect(() => packShelves([{ id: 'wide', w: 300, h: 10 }], 256)).toThrow('wider than the atlas');
  });

  it('bakeAtlas_twoAssets_framesInsideSheetWithUvVUp', () => {
    const atlas = bakeAtlas([BLOB, { ...BLOB, id: 'tall', height: 128 }], { width: 256 });
    const tall = atlas.frames['tall']!;
    expect(tall.v1).toBeCloseTo(1 - tall.y / atlas.height);
    expect(tall.v0).toBeLessThan(tall.v1);
    expect(atlas.data.length).toBe(atlas.width * atlas.height * 4);
  });

  it('bakeAtlas_duplicateId_throws', () => {
    expect(() => bakeAtlas([BLOB, BLOB], { width: 256 })).toThrow('duplicate asset id blob');
  });

  it('encodePng_tinyImage_writesSignatureAndHeaderSize', () => {
    const png = encodePng(3, 2, new Uint8Array(3 * 2 * 4), (raw) => raw);
    expect(Array.from(png.subarray(0, 4))).toEqual([137, 80, 78, 71]);
    const view = new DataView(png.buffer);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([3, 2]);
  });
});
