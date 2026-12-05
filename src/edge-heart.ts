/** A hot heart inside a dark body, at a point of the model at rest, fading over `radius` metres. */
export interface EdgeHeart { readonly at: readonly [number, number, number]; readonly radius: number; readonly color: string; readonly strength: number }

/** Where the heart sits and how far it reaches as x, y, z, reach; no heart gives a heart of no strength at the origin. */
export const heartPlace = (heart?: EdgeHeart): [number, number, number, number] => (heart ? [...heart.at, Math.max(heart.radius, 1e-3)] : [0, 0, 0, 1]);

/** How strongly the heart shines; no heart is dark. */
export const heartStrength = (heart?: EdgeHeart): number => (heart ? Math.max(0, heart.strength) : 0);
