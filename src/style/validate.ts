import type { StyleRecipe } from './types';

export const MIN_VALUE_GAP = 0.1;

/** Relative luma (Rec. 709 weights on sRGB channels) of a #rrggbb colour. */
export function hexLuma(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/** Problems that make a style unbuildable or unreadable; empty when it passes. */
export function validateStyle(s: StyleRecipe): string[] {
  const out: string[] = [];
  const parts = [...s.hero.parts, ...s.hazards.flatMap((h) => h.parts), ...s.env.props.flatMap((p) => p.prop.parts)];
  parts.filter((p) => p.size.some((v) => v <= 0)).forEach((p) => out.push(`a ${p.kind} part has a non-positive size`));
  if (Object.values(s.hero.rig).some((v) => v <= 0)) {out.push('rig lengths must be positive');}
  const track = hexLuma(s.env.track.colors[0]);
  if (Math.abs(hexLuma(s.hero.key) - track) < MIN_VALUE_GAP) {out.push('hero key colour does not separate from the track by value');}
  s.hazards
    .filter((h) => Math.abs(hexLuma(h.danger) - track) < MIN_VALUE_GAP)
    .forEach((h) => out.push(`hazard ${h.name} danger colour does not separate from the track by value`));
  return out;
}
