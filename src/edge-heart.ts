/** A hot heart inside a dark body, at a point of the model at rest, fading over `radius` metres. */
export interface EdgeHeart { readonly at: readonly [number, number, number]; readonly radius: number; readonly color: string; readonly strength: number }

/** Where the heart sits and how far it reaches as x, y, z, reach; no heart gives a heart of no strength at the origin. */
export const heartPlace = (heart?: EdgeHeart): [number, number, number, number] => (heart ? [...heart.at, Math.max(heart.radius, 1e-3)] : [0, 0, 0, 1]);

/** How strongly the heart shines; no heart is dark. */
export const heartStrength = (heart?: EdgeHeart): number => (heart ? Math.max(0, heart.strength) : 0);

/** The heart moved from metres into the geometry's own packed space by a column-major 4x4 matrix (a skinned mesh's bindMatrixInverse); the reach scales by the matrix's mean axis length. */
export const heartInGeometry = (heart: EdgeHeart, toGeometry: ArrayLike<number>): EdgeHeart => {
  const m = (i: number): number => toGeometry[i] ?? 0;
  const [x, y, z] = heart.at;
  const at: [number, number, number] = [0, 1, 2].map((r) => m(r) * x + m(4 + r) * y + m(8 + r) * z + m(12 + r)) as [number, number, number];
  const scale = [0, 4, 8].reduce((sum, c) => sum + Math.hypot(m(c), m(c + 1), m(c + 2)), 0) / 3;
  return { ...heart, at, radius: heart.radius * scale };
};
