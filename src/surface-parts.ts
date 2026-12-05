/** What a crystal or facet surface can carry, as far as its shader is concerned. */
export interface SurfaceParts {
  readonly glass?: { readonly cover?: number; readonly fadesBy?: number };
  readonly facets?: { readonly split: number; readonly flat?: boolean; readonly frost?: unknown; readonly bands?: unknown; readonly cast?: unknown };
}

/** The shader parts to switch on, so a surface pays only for what it shows. */
export function surfaceDefines({ glass, facets }: SurfaceParts): Record<string, string> {
  const parts: readonly (readonly [string, boolean])[] = [
    ['GLASS', glass !== undefined], ['CLEAR', (glass?.cover ?? 1) < 1], ['FADES', (glass?.fadesBy ?? 0) > 0],
    ['FACETS', facets !== undefined], ['PATCHES', (facets?.split ?? 0) > 0], ['FLAT', facets?.flat === true], ['FROST', facets?.frost !== undefined], ['BANDS', facets?.bands !== undefined], ['CAST', facets?.cast !== undefined],
  ];
  return Object.fromEntries(parts.filter(([, on]) => on).map(([name]) => [name, '']));
}

type Point = { readonly x: number; readonly y: number; readonly z: number };
export interface StreakNumbers { readonly from: Point; readonly to: Point; readonly halfWidth: number; readonly strength: number; readonly tone?: { readonly r: number; readonly g: number; readonly b: number }; readonly cover?: number }

/** One streak as the 4 columns of its instance matrix: start, end, (half width, strength, cover), colour. Without a colour and a cover it is plain added light. */
export const streakColumns = ({ from, to, halfWidth, strength, tone, cover }: StreakNumbers): number[] => [from.x, from.y, from.z, 0, to.x, to.y, to.z, 0, halfWidth, strength, cover ?? 0, 0, tone?.r ?? 1, tone?.g ?? 1, tone?.b ?? 1, 1];
