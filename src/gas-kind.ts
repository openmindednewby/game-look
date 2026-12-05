/** What a hero's gas halo is made of; picks the halo's grain, puffs, streaks and glints. */
export enum GasKind {
  Pollen = 'pollen',
  Mist = 'mist',
  Cloud = 'cloud',
  GlassDust = 'glassDust',
  Static = 'static',
  Smoke = 'smoke',
  Shadow = 'shadow',
}

/** Shader numbers for one gas: noise scale, puff count round the ring, streak pull, sharp glints, upward drift, flicker. */
export interface GasLook {
  readonly grain: number;
  readonly puffs: number;
  readonly streak: number;
  readonly glint: number;
  readonly rise: number;
  readonly flicker: number;
}

export const GAS_LOOKS: Readonly<Record<GasKind, GasLook>> = {
  [GasKind.Pollen]: { grain: 7, puffs: 9, streak: 0.2, glint: 0.35, rise: 0.15, flicker: 0.1 },
  [GasKind.Mist]: { grain: 4, puffs: 6, streak: 0.15, glint: 0.2, rise: 0.05, flicker: 0.05 },
  [GasKind.Cloud]: { grain: 3, puffs: 5, streak: 0.7, glint: 0, rise: 0, flicker: 0.05 },
  [GasKind.GlassDust]: { grain: 11, puffs: 12, streak: 0.25, glint: 0.9, rise: 0, flicker: 0.2 },
  [GasKind.Static]: { grain: 9, puffs: 8, streak: 0.3, glint: 0.6, rise: 0, flicker: 0.8 },
  [GasKind.Smoke]: { grain: 5, puffs: 7, streak: 0.35, glint: 0.4, rise: 0.6, flicker: 0.3 },
  [GasKind.Shadow]: { grain: 4, puffs: 6, streak: 0.2, glint: 0.3, rise: 0.1, flicker: 0.05 },
};

const KINDS = new Set<string>(Object.values(GasKind));

/** The gas look for a skin's `gas` param; an unknown or missing name gets mist. */
export function gasLook(kind: unknown): GasLook {
  return typeof kind === 'string' && KINDS.has(kind) ? GAS_LOOKS[kind as GasKind] : GAS_LOOKS[GasKind.Mist];
}
