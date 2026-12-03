import { seeded } from './style/pose';

const TAU = Math.PI * 2;
const BYTE = 255;

export interface HairFan {
  readonly pixels: number;
  readonly hairs: number;
  readonly sideHairs: number;
  readonly halfWidthPixels: number;
  readonly seed: number;
}

/** White hairs from the middle to the edge of a square, coverage in the alpha byte. */
export function paintHairFan({ pixels, hairs, sideHairs, halfWidthPixels, seed }: HairFan): Uint8Array {
  const rnd = seeded(seed);
  const cover = new Float32Array(pixels * pixels);
  const mid = pixels / 2;
  const dab = (x: number, y: number, r: number, k: number): void => {
    const reach = Math.ceil(r * 2.2);
    for (let j = Math.floor(y) - reach; j <= y + reach; j++) {
      for (let i = Math.floor(x) - reach; i <= x + reach; i++) {
        if (i < 1 || j < 1 || i >= pixels - 1 || j >= pixels - 1) {continue;}
        const at = j * pixels + i;
        cover[at] = Math.max(cover[at] ?? 0, k * Math.exp(-((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2) / (r * r)));
      }
    }
  };
  const line = (from: readonly [number, number], angle: number, length: number, r: number): void => {
    for (let d = 0; d < length; d += 0.5) {
      const u = d / length;
      dab(from[0] + Math.cos(angle) * d, from[1] + Math.sin(angle) * d, r * (1 - 0.45 * u), 1 - 0.35 * u * u);
    }
  };
  for (let h = 0; h < hairs; h++) {
    const angle = ((h + 0.35 * (rnd() - 0.5)) / hairs) * TAU;
    const length = mid * (0.82 + 0.14 * rnd());
    line([mid, mid], angle, length, halfWidthPixels);
    for (let b = 0; b < sideHairs; b++) {
      const at = length * (0.42 + (0.56 * (b + 0.5)) / sideHairs);
      for (const side of [-1, 1]) {line([mid + Math.cos(angle) * at, mid + Math.sin(angle) * at], angle + side * 0.62, mid * 0.11, halfWidthPixels * 0.6);}
    }
  }
  const out = new Uint8Array(pixels * pixels * 4).fill(BYTE);
  cover.forEach((c, i) => {out[i * 4 + 3] = Math.round(Math.min(1, c) * BYTE);});
  return out;
}

export interface BrushTile { readonly pixels: number; readonly strokes: number; readonly lengthShare: number; readonly seed: number }

/** Overlapping soft strokes, one byte a pixel, that repeat without a seam. */
export function paintBrushTile({ pixels, strokes, lengthShare, seed }: BrushTile): Uint8Array {
  const rnd = seeded(seed);
  const tone = new Float32Array(pixels * pixels).fill(0.5);
  for (let s = 0; s < strokes; s++) {
    const [x, y, turn] = [rnd() * pixels, rnd() * pixels, rnd() * 0.9 - 0.45 + (rnd() > 0.75 ? Math.PI / 2 : 0)];
    const half = pixels * lengthShare * (0.3 + 0.7 * rnd()) * 0.5;
    const thick = half * (0.22 + 0.25 * rnd());
    const [to, k] = [rnd(), 0.3 + 0.35 * rnd()];
    const [c, q] = [Math.cos(turn), Math.sin(turn)];
    for (let j = -Math.ceil(half); j <= half; j++) {
      for (let i = -Math.ceil(half); i <= half; i++) {
        const u = (i * c + j * q) / half;
        const v = (j * c - i * q) / (thick * (1 - 0.35 * u));
        const inside = 1 - Math.max(Math.abs(u), Math.abs(v));
        if (inside <= 0) {continue;}
        const at = ((Math.floor(y + j) + pixels * 2) % pixels) * pixels + ((Math.floor(x + i) + pixels * 2) % pixels);
        const a = k * Math.min(1, inside * 5) * (0.8 + 0.2 * Math.sin(v * 9));
        tone[at] = (tone[at] ?? 0.5) * (1 - a) + to * a;
      }
    }
  }
  return Uint8Array.from(tone, (t) => Math.round(Math.min(1, Math.max(0, t)) * BYTE));
}
