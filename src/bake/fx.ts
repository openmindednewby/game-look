import { fbm } from './noise';
import type { BakedSprite } from './sprite';

export interface GlowRecipe {
  readonly size: number;
  readonly color: string;
  readonly coreShareOfRadius: number;
  readonly falloffPower: number;
  readonly ring?: { readonly at: number; readonly width: number; readonly strength: number };
  readonly rays?: { readonly count: number; readonly sharpness: number; readonly strength: number };
}

export interface BandStop {
  readonly atFromTop: number;
  readonly color: string;
  readonly alpha: number;
}

export interface BandRecipe {
  readonly width: number;
  readonly height: number;
  readonly stops: readonly BandStop[];
  readonly noise?: { readonly scale: readonly [number, number]; readonly amount: number; readonly seed: number };
}

type Rgb = readonly [number, number, number];
interface Stop { readonly at: number; readonly alpha: number; readonly rgb: Rgb }

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const hex = (h: string): Rgb => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function glowAlpha(g: GlowRecipe, dx: number, dy: number): number {
  const d = Math.hypot(dx, dy);
  const core = g.coreShareOfRadius;
  let a = d <= core ? 1 : clamp01(1 - (d - core) / (1 - core)) ** g.falloffPower;
  if (g.ring) {a += g.ring.strength * clamp01(1 - Math.abs(d - g.ring.at) / g.ring.width);}
  if (g.rays) {a += g.rays.strength * Math.abs(Math.cos((Math.atan2(dy, dx) * g.rays.count) / 2)) ** g.rays.sharpness * clamp01(1 - d);}
  return clamp01(a);
}

/** Bakes a radial light sprite (core, falloff, optional ring and star rays) for glows, pickups, impacts and suns. */
export function bakeGlow(g: GlowRecipe): BakedSprite {
  const { size } = g;
  const [r, gr, b] = hex(g.color);
  const data = new Uint8ClampedArray(size * size * 4);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = r;
      data[i + 1] = gr;
      data[i + 2] = b;
      data[i + 3] = glowAlpha(g, (x + 0.5 - half) / half, (y + 0.5 - half) / half) * 255;
    }
  }
  return { width: size, height: size, data };
}

function stopPair(cols: readonly Stop[], t: number): readonly [Stop, Stop] {
  for (let i = 0; i < cols.length - 1; i++) {
    const a = cols[i];
    const b = cols[i + 1];
    if (a && b && t <= b.at) {return [a, b];}
  }
  const last = cols[cols.length - 1] as Stop;
  return [last, last];
}

/** Bakes a vertical gradient band whose alpha noise breaks it into wisps (sky, fog, mist, ground). */
export function bakeBand(band: BandRecipe): BakedSprite {
  const { width: w, height: h } = band;
  if (band.stops.length < 2) {throw new Error('a band needs at least two stops');}
  const cols: Stop[] = band.stops.map((s) => ({ at: s.atFromTop, alpha: s.alpha, rgb: hex(s.color) }));
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const t = y / Math.max(1, h - 1);
    const [s0, s1] = stopPair(cols, t);
    const u = clamp01((t - s0.at) / ((s1.at - s0.at) || 1));
    for (let x = 0; x < w; x++) {
      const nz = band.noise;
      const n = nz ? 1 - nz.amount + nz.amount * 2 * fbm(x / nz.scale[0], y / nz.scale[1], nz.seed, 4) : 1;
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {data[i + c] = s0.rgb[c] as number + ((s1.rgb[c] as number) - (s0.rgb[c] as number)) * u;}
      data[i + 3] = clamp01((s0.alpha + (s1.alpha - s0.alpha) * u) * n) * 255;
    }
  }
  return { width: w, height: h, data };
}

/** Smears a sprite along x over `px` pixels, alpha weighted, to test how it reads at speed. */
export function smearSprite(s: BakedSprite, px: number, taps = 8): BakedSprite {
  const out = new Uint8ClampedArray(s.data.length);
  const at = (j: number): number => s.data[j] ?? 0;
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      const sum = [0, 0, 0, 0];
      for (let t = 0; t < taps; t++) {
        const sx = Math.round(x - (px * t) / Math.max(1, taps - 1));
        if (sx < 0 || sx >= s.width) {continue;}
        const j = (y * s.width + sx) * 4;
        const a = at(j + 3);
        for (let c = 0; c < 3; c++) {sum[c] = (sum[c] ?? 0) + at(j + c) * a;}
        sum[3] = (sum[3] ?? 0) + a;
      }
      const i = (y * s.width + x) * 4;
      const al = sum[3] ?? 0;
      if (al > 0) {for (let c = 0; c < 3; c++) {out[i + c] = (sum[c] ?? 0) / al;}}
      out[i + 3] = al / taps;
    }
  }
  return { width: s.width, height: s.height, data: out };
}
