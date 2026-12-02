import { bakeSprite } from './sprite';
import type { AssetRecipe, AtlasFrame, BakedAtlas } from './types';

export interface AtlasOptions {
  readonly width: number;
  readonly padding?: number;
  readonly seed?: number;
}

export interface PackedRect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const DEFAULT_PADDING = 4;

/** Packs rectangles into rows of a fixed-width sheet, tallest first, and returns positions and a power-of-two height. */
export function packShelves(sizes: readonly { id: string; w: number; h: number }[], width: number, padding = DEFAULT_PADDING): { rects: PackedRect[]; height: number } {
  const order = [...sizes].sort((a, b) => b.h - a.h || a.id.localeCompare(b.id));
  const rects: PackedRect[] = [];
  let x = padding;
  let y = padding;
  let rowH = 0;
  for (const s of order) {
    if (s.w + 2 * padding > width) {throw new Error(`asset ${s.id} is wider than the atlas (${s.w} > ${width - 2 * padding})`);}
    if (x + s.w + padding > width) {
      x = padding;
      y += rowH + padding;
      rowH = 0;
    }
    rects.push({ id: s.id, x, y, w: s.w, h: s.h });
    x += s.w + padding;
    rowH = Math.max(rowH, s.h);
  }
  const used = y + rowH + padding;
  return { rects, height: 2 ** Math.ceil(Math.log2(Math.max(1, used))) };
}

/** Bakes every recipe and packs the sprites into one RGBA atlas with a frame table in pixels and UV. */
export function bakeAtlas(recipes: readonly AssetRecipe[], options: AtlasOptions): BakedAtlas {
  const ids = new Set<string>();
  for (const r of recipes) {
    if (ids.has(r.id)) {throw new Error(`duplicate asset id ${r.id}`);}
    ids.add(r.id);
  }
  const { rects, height } = packShelves(recipes.map((r) => ({ id: r.id, w: r.width, h: r.height })), options.width, options.padding);
  const width = options.width;
  const data = new Uint8ClampedArray(width * height * 4);
  const frames: Record<string, AtlasFrame> = {};
  const byId = new Map(rects.map((r) => [r.id, r]));
  recipes.forEach((recipe, i) => {
    const rect = byId.get(recipe.id);
    if (!rect) {throw new Error(`asset ${recipe.id} was not packed`);}
    const sprite = bakeSprite(recipe, (options.seed ?? 1) + i);
    for (let row = 0; row < sprite.height; row++) {
      data.set(sprite.data.subarray(row * sprite.width * 4, (row + 1) * sprite.width * 4), ((rect.y + row) * width + rect.x) * 4);
    }
    frames[recipe.id] = { ...rect, u0: rect.x / width, u1: (rect.x + rect.w) / width, v0: 1 - (rect.y + rect.h) / height, v1: 1 - rect.y / height };
  });
  return { width, height, data, frames };
}
