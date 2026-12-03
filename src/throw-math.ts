const TURN = 43758.5453;

/** A repeatable 0..1 number for piece `i`, question `k`. */
export function chance(i: number, k: number): number {
  const v = Math.sin(i * 127.1 + k * 311.7) * TURN;
  return v - Math.floor(v);
}

export interface Emitted { readonly id: number; readonly born: number; readonly age: number }

/** Every piece of a steady stream still alive at time `t`; the same `t` always gives the same pieces. */
export function emitted(t: number, rate: number, life: number): Emitted[] {
  const out: Emitted[] = [];
  for (let id = Math.floor((t - life) * rate) + 1; id <= Math.floor(t * rate); id++) {out.push({ id, born: id / rate, age: t - id / rate });}
  return out;
}

/** Distance covered after `age` seconds by something that starts at `speed` and is slowed by the air. */
export const coast = (speed: number, drag: number, age: number): number => (speed * (1 - Math.exp(-drag * age))) / drag;

/** Height above the ground of something thrown up from `from`, resting on the ground afterwards. */
export const tossed = (from: number, rise: number, gravity: number, age: number): number => Math.max(0, from + rise * age - 0.5 * gravity * age * age);

/** Smallest sideways distance between a path and things standing beside it while it passes them, metres. */
export function clearance(path: (along: number) => number, things: readonly (readonly [along: number, off: number])[], half: number): number {
  let least = Infinity;
  for (const [along, off] of things) {
    for (let d = -half; d <= half; d += 0.25) {least = Math.min(least, Math.abs(path(along + d) - off));}
  }
  return least;
}
