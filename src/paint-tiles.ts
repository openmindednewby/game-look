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

export interface SprinkleTile { readonly pixels: number; readonly flowers: number; readonly blades: number; readonly seed: number }

/** Paints a repeating flower bed: flower cover, petal colour, blade cover and blade tone, one per channel. */
export function paintSprinkleTile({ pixels, flowers, blades, seed }: SprinkleTile): Uint8Array {
  const rnd = seeded(seed);
  const out = new Uint8Array(pixels * pixels * 4);
  const put = (x: number, y: number, channel: number, value: number): void => {
    const at = (((Math.floor(y) + pixels * 2) % pixels) * pixels + ((Math.floor(x) + pixels * 2) % pixels)) * 4 + channel;
    out[at] = Math.max(out[at] ?? 0, Math.round(value * BYTE));
  };
  for (let b = 0; b < blades; b++) {
    const [x, y, turn, tone] = [rnd() * pixels, rnd() * pixels, rnd() * TAU, rnd()];
    const length = pixels * (0.02 + 0.05 * rnd());
    for (let d = 0; d < length; d += 0.5) {
      const [px, py] = [x + Math.cos(turn) * d, y + Math.sin(turn) * d];
      put(px, py, 2, 1 - (0.7 * d) / length);
      put(px, py, 3, tone);
    }
  }
  for (let f = 0; f < flowers; f++) {
    const clump = Math.floor(rnd() * 9);
    const spread = pixels * 0.14;
    const [x, y] = [((clump * 0.618) % 1) * pixels + (rnd() + rnd() - 1) * spread * 2, ((clump * 0.383) % 1) * pixels + (rnd() + rnd() - 1) * spread * 2];
    const [radius, colour] = [1.2 + 1.5 * rnd(), clump % 2 ? rnd() * 0.35 : 1 - rnd() * 0.35];
    for (let j = -4; j <= 4; j++) {
      for (let i = -4; i <= 4; i++) {
        const reach = radius * (0.75 + 0.25 * Math.cos(Math.atan2(j, i) * 5));
        const a = Math.min(1, Math.max(0, reach + 0.5 - Math.hypot(i, j)));
        if (a > 0) {
          put(x + i, y + j, 0, a);
          put(x + i, y + j, 1, colour);
        }
      }
    }
  }
  return out;
}

export interface CrackTile { readonly pixels: number; readonly plates: number; readonly jag: number; readonly seed: number }

/** A repeating net of cracks, one per channel: distance to a wide crack, to a fine crack, slow noise, fine noise. */
export function paintCrackTile({ pixels, plates, jag, seed }: CrackTile): Uint8Array {
  const rnd = seeded(seed);
  const noise = (cells: number): ((x: number, y: number) => number) => {
    const grid = Array.from({ length: cells * cells }, () => rnd());
    const ease = (f: number): number => f * f * (3 - 2 * f);
    const at = (i: number, j: number): number => grid[(j % cells) * cells + (i % cells)] ?? 0;
    return (x, y) => {
      const [u, v] = [(((x % 1) + 1) % 1) * cells, (((y % 1) + 1) % 1) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [ease(u - i), ease(v - j)];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const net = (cells: number): ((x: number, y: number) => number) => {
    const seeds = Array.from({ length: cells * cells }, () => [rnd(), rnd()] as const);
    return (x, y) => {
      const [u, v] = [(((x % 1) + 1) % 1) * cells, (((y % 1) + 1) % 1) * cells];
      const near: [number, number][] = [];
      for (let j = Math.floor(v) - 2; j <= Math.floor(v) + 2; j++) {
        for (let i = Math.floor(u) - 2; i <= Math.floor(u) + 2; i++) {
          const s = seeds[((j + cells * 2) % cells) * cells + ((i + cells * 2) % cells)] ?? [0, 0];
          near.push([i + s[0] - u, j + s[1] - v]);
        }
      }
      near.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);
      const own = near[0] ?? [0, 0];
      return Math.min(1, ...near.slice(1, 9).map((p) => { const [dx, dy] = [p[0] - own[0], p[1] - own[1]]; const l = Math.hypot(dx, dy) || 1; return (((own[0] + p[0]) / 2) * dx + ((own[1] + p[1]) / 2) * dy) / l; })) * 2;
    };
  };
  const [bend, bendToo, slow, fine, wide, thin] = [noise(plates * 5), noise(plates * 5), noise(Math.max(2, Math.round(plates * 0.8))), noise(plates * 8), net(plates), net(plates * 2)];
  const out = new Uint8Array(pixels * pixels * 4);
  for (let j = 0; j < pixels; j++) {
    for (let i = 0; i < pixels; i++) {
      const [x, y] = [(i + 0.5) / pixels, (j + 0.5) / pixels];
      const [px, py] = [x + ((bend(x, y) - 0.5) * jag) / plates, y + ((bendToo(x, y) - 0.5) * jag) / plates];
      [wide(px, py), thin(px, py), slow(x, y), fine(x, y)].forEach((k, c) => {out[(j * pixels + i) * 4 + c] = Math.round(Math.min(1, Math.max(0, k)) * BYTE);});
    }
  }
  return out;
}

export interface PuffTile { readonly pixels: number; readonly lumps: number; readonly seed: number }

/** One round puff of smoke: tone is lighter on its upper lumps, cover frays to nothing well inside the square. */
export function paintPuff({ pixels, lumps, seed }: PuffTile): Uint8Array {
  const rnd = seeded(seed);
  const blobs = Array.from({ length: lumps }, () => { const [a, d] = [rnd() * TAU, 0.42 * Math.sqrt(rnd())]; return { x: 0.5 + Math.cos(a) * d * 0.7, y: 0.5 + Math.sin(a) * d * 0.7, r: 0.07 + 0.13 * rnd() * (1 - d), tone: 0.45 + 0.55 * rnd() }; });
  const out = new Uint8Array(pixels * pixels * 4);
  for (let j = 0; j < pixels; j++) {
    for (let i = 0; i < pixels; i++) {
      const [x, y] = [(i + 0.5) / pixels, (j + 0.5) / pixels];
      let [cover, tone] = [0, 0.5];
      for (const b of blobs) {
        const [dx, dy] = [(x - b.x) / b.r, (y - b.y) / b.r];
        const a = Math.max(0, 1 - (dx * dx + dy * dy) / 3) ** 1.5 * 0.5;
        tone = tone * (1 - a) + b.tone * (0.72 + 0.28 * Math.max(-1, Math.min(1, dy))) * a;
        cover += (1 - cover) * a;
      }
      const edge = Math.min(1, Math.max(0, (0.5 - Math.hypot(x - 0.5, y - 0.5)) * 5));
      const at = (j * pixels + i) * 4;
      out.fill(Math.round(Math.min(1, tone) * BYTE), at, at + 3);
      out[at + 3] = Math.round(cover * edge * edge * BYTE);
    }
  }
  return out;
}
