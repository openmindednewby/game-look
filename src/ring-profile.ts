/** The share of a closed ring's bright line and of its cover that a torn patch must leave. */
export interface RingWear { readonly hotKeep: number; readonly coverKeep: number }

export const RING_WEAR: RingWear = { hotKeep: 0.85, coverKeep: 0.9 };

const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Strength of a ring's bright line and of its cover where the wear is `torn`; the shader uses the same numbers. */
export const ringStrength = (torn: number, wear: RingWear = RING_WEAR): { hot: number; cover: number } => ({
  hot: wear.hotKeep + (1 - wear.hotKeep) * smooth(0.3, 0.62, torn),
  cover: wear.coverKeep + (1 - wear.coverKeep) * smooth(0.25, 0.5, torn),
});

/** The points before and after `i` on a path; a closed path repeats its first point as its last. */
export function pathNeighbours(i: number, count: number, closed: boolean): readonly [before: number, after: number] {
  const last = count - 1;
  if (!closed) {return [Math.max(0, i - 1), Math.min(last, i + 1)];}
  return [(i - 1 + last) % last, (i + 1) % last];
}
