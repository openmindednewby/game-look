type Point = readonly [x: number, y: number, z: number];

/** An arc round `centre` in the x-y plane, angles in degrees from +x toward +y: its middle and half of what it spans, its radius and half the width of its band. */
export interface Arc { readonly centre: Point; readonly middle: number; readonly half: number; readonly radius: number; readonly halfWidth: number }

/** The same arc with another span and radius. `belly` is how many times wider the band is in its middle, `horns` how many times at its ends; `inward` 1 widens it to the inside only, -1 to the outside only. */
export interface ArcTarget { readonly half?: number; readonly radius?: number; readonly belly?: number; readonly horns?: number; readonly inward?: number; readonly stretchX?: number }

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const RAD = Math.PI / 180;

/** Reshapes a band that lies along `from`; points further from the band than its own width, such as spokes, keep their share of the radius. */
export function arcShape(from: Arc, to: ArcTarget): (p: Point) => Point {
  const [radius, half] = [to.radius ?? from.radius, (to.half ?? from.half) * RAD];
  const [belly, horns, inward] = [to.belly ?? 1, to.horns ?? 1, to.inward ?? 0];
  return ([px, py, pz]) => {
    const [x, y] = [px - from.centre[0], py - from.centre[1]];
    const r = Math.hypot(x, y);
    const turned = Math.atan2(y, x) - from.middle * RAD;
    const share = Math.atan2(Math.sin(turned), Math.cos(turned)) / (from.half * RAD);
    const angle = from.middle * RAD + share * half;
    const off = r - from.radius;
    const wide = mix(horns, belly, Math.sqrt(Math.max(0, 1 - share * share)));
    const moved = Math.abs(off) > from.halfWidth * 1.5 ? (r * radius) / from.radius : radius + off * wide - inward * (wide - 1) * from.halfWidth;
    return [from.centre[0] + Math.cos(angle) * moved * (to.stretchX ?? 1), from.centre[1] + Math.sin(angle) * moved, pz];
  };
}
