const EMBER_MIN = 0.4;
const EMBER_RANGE = 1.6;

/** Relative size of one ember for a 0..1 roll; small embers stay common, `spread` scales the largest. */
export function emberSize(roll: number, spread: number): number {
  return EMBER_MIN + roll * EMBER_RANGE * spread;
}

/** How much wider than the halo its quad must be so a dark edge band is never cut off square. */
export function haloReach(haloSize: number, edgeStart: number, edgeWidth: number): number {
  return edgeWidth > 0 ? Math.max(1, (2 * (edgeStart + edgeWidth)) / haloSize) : 1;
}

/** Repeatable 0..1 random source for a seed. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
