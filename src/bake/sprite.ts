import { fbm } from './noise';
import { shapeSilhouette } from './shapes';
import type { AssetRecipe, PaintRecipe, Silhouette } from './types';

export interface BakedSprite {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

const FAR = 1e9;
const CORE_PX = 14;
const EDGE_CELL_PX = 9;
const COVER_PX = 2;

function smin(a: number, b: number, k: number): number {
  if (k <= 0) {return Math.min(a, b);}
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Signed distance in pixels from (px, py) to a silhouette scaled to w x h, negative inside. */
export function silhouetteDistance(sil: Silhouette, px: number, py: number, w: number, h: number, smooth: number): number {
  let d = FAR;
  for (const s of sil.segs) {
    const ax = s.a[0] * w; const ay = s.a[1] * h;
    const dx = s.b[0] * w - ax; const dy = s.b[1] * h - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2));
    d = smin(d, Math.hypot(px - ax - dx * t, py - ay - dy * t) - (s.ra + (s.rb - s.ra) * t) * w, smooth);
  }
  for (const b of sil.blobs) {d = smin(d, Math.hypot(px - b.at[0] * w, py - b.at[1] * h) - b.r * w, smooth);}
  return d;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const smooth01 = (e0: number, e1: number, v: number): number => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
interface Rgb { r: number; g: number; b: number }
const CHANNELS = ['r', 'g', 'b'] as const;
const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.replace('#', ''), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
};

interface Palette { light: Rgb; shadow: Rgb; rim: Rgb; outline: Rgb | null }
interface Px { d: number; nx: number; ny: number; yn: number; grain: number }

function shade(p: PaintRecipe, pal: Palette, q: Px): Rgb {
  const inside = clamp01(-q.d / CORE_PX);
  const k = clamp01(0.45 * q.grain + p.topLight * q.yn + 0.25 * (1 - inside));
  const rim = Math.max(0, q.nx * p.rimDir[0] + q.ny * p.rimDir[1]) ** 1.5 * smooth01(p.rimWidth, 0, -q.d) * p.rimStrength;
  const ink = pal.outline && p.outlineWidth ? smooth01(p.outlineWidth, p.outlineWidth * 0.4, -q.d) * (1 - clamp01(rim)) : 0;
  const [r, g, b] = CHANNELS.map((c) => {
    const lit = pal.shadow[c] + (pal.light[c] - pal.shadow[c]) * k + pal.rim[c] * rim;
    return pal.outline ? lit + (pal.outline[c] - lit) * ink : lit;
  });
  return { r: r ?? 0, g: g ?? 0, b: b ?? 0 };
}

/** Bakes one asset recipe to straight-alpha pixels: painted body, noisy edge, lit-side rim and optional ink line. */
export function bakeSprite(recipe: AssetRecipe, seed = 1): BakedSprite {
  const { width: w, height: h, paint: p } = recipe;
  const sil = shapeSilhouette(recipe.shape);
  const pal: Palette = { light: rgb(p.light), shadow: rgb(p.shadow), rim: rgb(p.rim), outline: p.outline ? rgb(p.outline) : null };
  const data = new Uint8ClampedArray(w * h * 4);
  const sd = (x: number, y: number): number => silhouetteDistance(sil, x, y, w, h, p.smooth) + (fbm(x / EDGE_CELL_PX, y / EDGE_CELL_PX, seed + 3, 3) - 0.5) * p.edgeNoise;
  for (let row = 0; row < h; row++) {
    const y = h - row - 0.5;
    for (let col = 0; col < w; col++) {
      const x = col + 0.5;
      const d = sd(x, y);
      if (d > COVER_PX) {continue;}
      const gx = sd(x + 1, y) - d;
      const gy = sd(x, y + 1) - d;
      const gl = Math.hypot(gx, gy) || 1;
      const grain = fbm(x / p.grain.scale[0], y / p.grain.scale[1], seed, 4) * p.grain.amount;
      const c = shade(p, pal, { d, nx: gx / gl, ny: gy / gl, yn: y / h, grain });
      const i = (row * w + col) * 4;
      data[i] = c.r * 255;
      data[i + 1] = c.g * 255;
      data[i + 2] = c.b * 255;
      data[i + 3] = clamp01(0.5 - d) * 255;
    }
  }
  return { width: w, height: h, data };
}
