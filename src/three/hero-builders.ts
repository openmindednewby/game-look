import type { HeroBuilder } from './hero-body';
import { createSphereSpirit, SPHERE_SPIRIT } from './sphere-spirit';

/** The hero builders a recipe can name: the built-in sphere spirit plus any the game adds or overrides. */
export function createHeroBuilders(extra: Readonly<Record<string, HeroBuilder>> = {}): ReadonlyMap<string, HeroBuilder> {
  return new Map<string, HeroBuilder>([[SPHERE_SPIRIT, createSphereSpirit], ...Object.entries(extra)]);
}
