import { validatePainterly } from './organic';
import { hexToRgb, lightness } from './color';
import type { LookRecipe, LookRoles } from './types';

export const MIN_ROLE_GAP = 15;

export interface RoleGap {
  readonly from: keyof LookRoles;
  readonly to: keyof LookRoles;
  readonly gap: number;
  readonly ok: boolean;
}

const ROLE_PAIRS: ReadonlyArray<readonly [keyof LookRoles, keyof LookRoles]> = [
  ['ground', 'road'],
  ['road', 'hazard'],
  ['road', 'actor'],
];

/** L* gaps of the role pairs a player reads at speed: ground vs road, road vs hazard, road vs actor. */
export function roleGaps(roles: LookRoles, minGap: number = MIN_ROLE_GAP): RoleGap[] {
  return ROLE_PAIRS.map(([from, to]) => {
    const gap = Math.abs(lightness(roles[from]) - lightness(roles[to]));
    return { from, to, gap, ok: gap >= minGap };
  });
}

/** Linear fog amount at a distance: 0 before near, 1 after far. */
export function fogFactor(distance: number, near: number, far: number): number {
  if (far <= near) {return distance >= far ? 1 : 0;}
  return Math.min(1, Math.max(0, (distance - near) / (far - near)));
}

function isHex(c: string): boolean {
  try {
    hexToRgb(c);
    return true;
  } catch {
    return false;
  }
}

/** Every problem in a recipe as a sentence; an empty list means the recipe is usable. */
export function validateLook(look: LookRecipe): string[] {
  const colours = [
    look.sky.zenith, look.sky.horizon, look.sky.ground, look.sky.sunColor, look.fog.color,
    look.light.key, look.light.hemiSky, look.light.hemiGround, look.ribbon.core, look.ribbon.edge,
    look.ribbon.edgeAlt, look.ribbon.dash, look.post.lift, look.post.gain, ...look.layers,
    look.roles.ground, look.roles.road, look.roles.hazard, look.roles.actor,
  ];
  const bad = colours.filter((c) => !isHex(c)).map((c) => `bad colour ${c}`);
  if (bad.length > 0) {return bad;}
  const errors: string[] = [];
  if (look.fog.near >= look.fog.far) {errors.push('fog near must be below far');}
  if (look.ribbon.edgeWidth < 0 || look.ribbon.edgeWidth >= 0.5) {errors.push('ribbon edgeWidth must be in [0, 0.5)');}
  if (look.post.bloomThreshold < 0) {errors.push('bloomThreshold must be >= 0');}
  if (look.post.painterly) {errors.push(...validatePainterly(look.post.painterly));}
  for (const g of roleGaps(look.roles)) {
    if (!g.ok) {errors.push(`${g.from} vs ${g.to} L* gap ${g.gap.toFixed(1)} < ${MIN_ROLE_GAP}`);}
  }
  return errors;
}
