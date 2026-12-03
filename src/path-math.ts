interface Flat { readonly x: number; readonly z: number }

/** Cards between the eye and the fade distance, far to near; over capacity the farthest ones go first. */
export function cardsInView<T extends { readonly base: Flat }>(cards: readonly T[], view: { readonly eye: Flat; readonly forward: Flat; readonly fade: number; readonly capacity: number }): T[] {
  const { eye, forward, fade, capacity } = view;
  return cards
    .map((card) => ({ card, depth: (card.base.x - eye.x) * forward.x + (card.base.z - eye.z) * forward.z }))
    .filter(({ depth }) => depth > 0 && depth < fade)
    .sort((a, b) => b.depth - a.depth)
    .slice(-capacity)
    .map(({ card }) => card);
}
