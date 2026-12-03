import { fbm } from './noise';
import type { BakedSprite } from './sprite';

/** A point on a brush path in pixels (y down) with the brush radius there. */
export type BrushPoint = readonly [x: number, y: number, radius: number];
/** A point in pixels, y down. */
export type PixelPoint = readonly [x: number, y: number];
/** How paint lands: over everything, only where paint already is, added as light, or removing paint. */
export type PaintMode = 'over' | 'atop' | 'add' | 'erase';

export interface Brush {
  readonly color: string;
  /** Colour at the far end of the path or gradient; defaults to `color`. */
  readonly colorEnd?: string;
  readonly alpha?: number;
  /** Alpha at the far end; defaults to `alpha`. */
  readonly alphaEnd?: number;
  /** Feather of the edge in pixels; 1 is a crisp antialiased edge. */
  readonly soft?: number;
  readonly mode?: PaintMode;
}

export interface FillBrush extends Brush {
  /** Gradient line from `color` to `colorEnd`. */
  readonly from?: PixelPoint;
  readonly to?: PixelPoint;
}

export interface EdgeLight {
  readonly color: string;
  /** Step toward the light in pixels; paint that has nothing there catches the light. */
  readonly toward: PixelPoint;
  readonly strength: number;
  readonly steps?: number;
}

/** Turns flat paint into a lit volume: edges round off over `radius`, noise adds surface grain. */
export interface ReliefLook {
  /** Direction the light comes from in pixels, y down. */
  readonly toward: PixelPoint;
  readonly light: string;
  readonly dark: string;
  readonly radius: number;
  readonly strength: number;
  /** Height of the surface noise and its cell in pixels (x, y). */
  readonly grain?: number;
  readonly cell?: PixelPoint;
  readonly seed?: number;
}

/** One computed pixel: linear position in the sheet to red, green, blue, alpha in 0..1; null leaves it alone. */
export type PixelPaint = (x: number, y: number) => readonly [r: number, g: number, b: number, a: number] | null;

export interface Painter {
  readonly width: number;
  readonly height: number;
  stroke(path: readonly BrushPoint[], brush: Brush): void;
  fill(outline: readonly PixelPoint[], brush: FillBrush): void;
  rim(light: EdgeLight): void;
  relief(look: ReliefLook): void;
  field(paint: PixelPaint, mode?: PaintMode): void;
  blur(radius: number): void;
  toSprite(): BakedSprite;
}

interface Box { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }
interface Cover { readonly box: Box; readonly w: number; readonly a: Float32Array; readonly t: Float32Array }
type Rgb = readonly [number, number, number];

const SPLINE_STEPS = 8;
const FILL_SUB = 4;
const BOX_PASSES = 3;
const CHANNELS = 4;
const RELIEF_OCTAVES = 4;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const at = (a: ArrayLike<number>, i: number): number => a[i] ?? 0;
const hexRgb = (h: string): Rgb => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Catmull-Rom points through the given ones; every component (x, y, radius) is interpolated. */
export function smoothPath<T extends readonly number[]>(points: readonly T[], closed = false, steps = SPLINE_STEPS): T[] {
  const n = points.length;
  const pick = (i: number): T => points[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))] as T;
  const out: T[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push(b.map((p1, k) => {
        const [p0, p2, p3] = [at(a, k), at(c, k), at(d, k)];
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3);
      }) as unknown as T);
    }
  }
  if (!closed) {out.push(pick(n - 1));}
  return out;
}

function boxOf(points: readonly (readonly number[])[], pad: number, width: number, height: number): Box {
  let [x0, y0, x1, y1] = [width, height, 0, 0];
  for (const p of points) {
    const r = at(p, 2) + pad;
    x0 = Math.min(x0, at(p, 0) - r); x1 = Math.max(x1, at(p, 0) + r);
    y0 = Math.min(y0, at(p, 1) - r); y1 = Math.max(y1, at(p, 1) + r);
  }
  return { x0: Math.max(0, Math.floor(x0)), y0: Math.max(0, Math.floor(y0)), x1: Math.min(width, Math.ceil(x1)), y1: Math.min(height, Math.ceil(y1)) };
}

function newCover(box: Box): Cover {
  const w = Math.max(0, box.x1 - box.x0);
  const size = w * Math.max(0, box.y1 - box.y0);
  return { box, w, a: new Float32Array(size), t: new Float32Array(size) };
}

function coverSegment(c: Cover, a: BrushPoint, b: BrushPoint, span: readonly [number, number], soft: number): void {
  const pad = Math.max(a[2], b[2]) + soft;
  const dx = b[0] - a[0]; const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy || 1;
  const yEnd = Math.min(c.box.y1, Math.ceil(Math.max(a[1], b[1]) + pad));
  const xEnd = Math.min(c.box.x1, Math.ceil(Math.max(a[0], b[0]) + pad));
  for (let y = Math.max(c.box.y0, Math.floor(Math.min(a[1], b[1]) - pad)); y < yEnd; y++) {
    for (let x = Math.max(c.box.x0, Math.floor(Math.min(a[0], b[0]) - pad)); x < xEnd; x++) {
      const px = x + 0.5 - a[0]; const py = y + 0.5 - a[1];
      const u = clamp01((px * dx + py * dy) / len2);
      const r = a[2] + (b[2] - a[2]) * u;
      const v = clamp01((r - Math.hypot(px - dx * u, py - dy * u)) / soft + 0.5) * Math.min(1, r * 2);
      const i = (y - c.box.y0) * c.w + x - c.box.x0;
      if (v > at(c.a, i)) {
        c.a[i] = v;
        c.t[i] = span[0] + (span[1] - span[0]) * u;
      }
    }
  }
}

function coverFill(c: Cover, outline: readonly PixelPoint[]): void {
  const n = outline.length;
  for (let row = 0; row < (c.box.y1 - c.box.y0) * FILL_SUB; row++) {
    const y = c.box.y0 + (row + 0.5) / FILL_SUB;
    const cuts: number[] = [];
    for (let i = 0; i < n; i++) {
      const p = outline[i] as PixelPoint; const q = outline[(i + 1) % n] as PixelPoint;
      if (p[1] <= y !== q[1] <= y) {cuts.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));}
    }
    cuts.sort((p, q) => p - q);
    const base = Math.floor(row / FILL_SUB) * c.w - c.box.x0;
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const [s, e] = [at(cuts, k), at(cuts, k + 1)];
      for (let x = Math.max(c.box.x0, Math.floor(s)); x < Math.min(c.box.x1, Math.ceil(e)); x++) {
        c.a[base + x] = at(c.a, base + x) + Math.max(0, Math.min(x + 1, e) - Math.max(x, s)) / FILL_SUB;
      }
    }
  }
}

function boxPass(src: Float32Array, dst: Float32Array, lines: number, count: number, step: readonly [line: number, item: number], r: number): void {
  for (let l = 0; l < lines; l++) {
    const base = l * step[0];
    let sum = 0;
    for (let k = -r; k <= r; k++) {sum += k >= 0 && k < count ? at(src, base + k * step[1]) : 0;}
    for (let k = 0; k < count; k++) {
      dst[base + k * step[1]] = sum / (2 * r + 1);
      sum += (k + r + 1 < count ? at(src, base + (k + r + 1) * step[1]) : 0) - (k - r >= 0 ? at(src, base + (k - r) * step[1]) : 0);
    }
  }
}

function blurPlane(plane: Float32Array, w: number, h: number, radius: number): void {
  const r = Math.max(1, Math.round(radius / Math.sqrt(BOX_PASSES)));
  const tmp = new Float32Array(plane.length);
  for (let p = 0; p < BOX_PASSES; p++) {
    boxPass(plane, tmp, h, w, [w, 1], r);
    boxPass(tmp, plane, w, h, [1, w], r);
  }
}

/** Creates an offline brush painter: tapered strokes, spline fills, paint-inside-the-shape, light, rim and blur on one RGBA sheet. */
export function createPainter(width: number, height: number): Painter {
  const px = new Float32Array(width * height * CHANNELS);

  const lay = (c: Cover, b: Brush): void => {
    const from = hexRgb(b.color); const to = hexRgb(b.colorEnd ?? b.color);
    const alpha = b.alpha ?? 1; const alphaEnd = b.alphaEnd ?? alpha;
    for (let i = 0; i < c.a.length; i++) {
      if (at(c.a, i) <= 0) {continue;}
      const t = at(c.t, i);
      const j = ((c.box.y0 + Math.floor(i / c.w)) * width + c.box.x0 + (i % c.w)) * CHANNELS;
      const under = at(px, j + 3);
      let k = clamp01(at(c.a, i)) * (alpha + (alphaEnd - alpha) * t);
      if (b.mode === 'atop' || b.mode === 'add') {k *= under;}
      const keep = b.mode === 'add' ? 1 : 1 - k;
      const put = b.mode === 'erase' ? 0 : k;
      for (let ch = 0; ch < 3; ch++) {px[j + ch] = at(px, j + ch) * keep + (at(from, ch) + (at(to, ch) - at(from, ch)) * t) * put;}
      if (b.mode === 'erase') {px[j + 3] = under * keep;}
      else if (b.mode !== 'add' && b.mode !== 'atop') {px[j + 3] = under * keep + put;}
    }
  };

  const plane = (ch: number): Float32Array => Float32Array.from({ length: width * height }, (_, i) => at(px, i * CHANNELS + ch));

  return {
    width, height,
    stroke(path, brush): void {
      const soft = Math.max(1, brush.soft ?? 1);
      const c = newCover(boxOf(path, soft, width, height));
      const n = Math.max(1, path.length - 1);
      for (let i = 0; i < n; i++) {coverSegment(c, path[i] as BrushPoint, path[Math.min(i + 1, path.length - 1)] as BrushPoint, [i / n, (i + 1) / n], soft);}
      lay(c, brush);
    },
    fill(outline, brush): void {
      const soft = brush.soft ?? 0;
      const c = newCover(boxOf(outline, soft * 2 + 1, width, height));
      if (c.a.length === 0) {return;}
      coverFill(c, outline);
      if (soft > 1) {blurPlane(c.a, c.w, c.box.y1 - c.box.y0, soft);}
      const { from, to } = brush;
      if (from && to) {
        const dx = to[0] - from[0]; const dy = to[1] - from[1];
        for (let i = 0; i < c.t.length; i++) {
          c.t[i] = clamp01(((c.box.x0 + (i % c.w) - from[0]) * dx + (c.box.y0 + Math.floor(i / c.w) - from[1]) * dy) / (dx * dx + dy * dy || 1));
        }
      }
      lay(c, brush);
    },
    rim(light): void {
      const a = plane(3);
      const steps = light.steps ?? 4;
      const col = hexRgb(light.color);
      for (let i = 0; i < a.length; i++) {
        if (at(a, i) <= 0) {continue;}
        let open = 0;
        for (let s = 1; s <= steps; s++) {
          const x = Math.round((i % width) + (light.toward[0] * s) / steps);
          const y = Math.round(Math.floor(i / width) + (light.toward[1] * s) / steps);
          open += x < 0 || y < 0 || x >= width || y >= height ? 0 : 1 - at(a, y * width + x);
        }
        const k = (open / steps) * light.strength * at(a, i);
        for (let ch = 0; ch < 3; ch++) {px[i * CHANNELS + ch] = at(px, i * CHANNELS + ch) + at(col, ch) * k;}
      }
    },
    relief(look): void {
      const a = plane(3);
      const round = Float32Array.from(a);
      blurPlane(round, width, height, look.radius);
      const [cx, cy] = look.cell ?? [look.radius, look.radius];
      const grain = look.grain ?? 0;
      const seed = look.seed ?? 1;
      const tall = round.map((v, i) => (at(a, i) > 0 ? v * look.radius * 2 + (grain > 0 ? fbm((i % width) / cx, Math.floor(i / width) / cy, seed, RELIEF_OCTAVES) * grain : 0) : 0));
      const len = Math.hypot(look.toward[0], look.toward[1]) || 1;
      const [lx, ly] = [look.toward[0] / len, look.toward[1] / len];
      const light = hexRgb(look.light); const dark = hexRgb(look.dark);
      for (let i = 0; i < a.length; i++) {
        const cover = at(a, i);
        if (cover <= 0) {continue;}
        const left = i % width > 0 && at(a, i - 1) > 0 ? i - 1 : i; const right = i % width < width - 1 && at(a, i + 1) > 0 ? i + 1 : i;
        const up = i >= width && at(a, i - width) > 0 ? i - width : i; const down = i + width < a.length && at(a, i + width) > 0 ? i + width : i;
        const gx = at(tall, right) - at(tall, left); const gy = at(tall, down) - at(tall, up);
        const lit = (-(gx * lx + gy * ly) / Math.sqrt(1 + gx * gx + gy * gy)) * look.strength;
        const to = lit > 0 ? light : dark;
        const k = Math.min(1, Math.abs(lit));
        for (let ch = 0; ch < 3; ch++) {px[i * CHANNELS + ch] = at(px, i * CHANNELS + ch) * (1 - k) + at(to, ch) * cover * k;}
      }
    },
    field(paint, mode = 'over'): void {
      for (let i = 0; i < width * height; i++) {
        const c = paint(i % width, Math.floor(i / width));
        if (!c) {continue;}
        const j = i * CHANNELS;
        const under = at(px, j + 3);
        const k = clamp01(c[3]) * (mode === 'atop' || mode === 'add' ? under : 1);
        const keep = mode === 'add' ? 1 : 1 - k;
        const put = mode === 'erase' ? 0 : k;
        for (let ch = 0; ch < 3; ch++) {px[j + ch] = at(px, j + ch) * keep + at(c, ch) * put;}
        if (mode === 'erase') {px[j + 3] = under * keep;}
        else if (mode === 'over') {px[j + 3] = under * keep + put;}
      }
    },
    blur(radius): void {
      for (let ch = 0; ch < CHANNELS; ch++) {
        const p = plane(ch);
        blurPlane(p, width, height, radius);
        for (let i = 0; i < p.length; i++) {px[i * CHANNELS + ch] = at(p, i);}
      }
    },
    toSprite(): BakedSprite {
      const data = new Uint8ClampedArray(px.length);
      for (let i = 0; i < px.length; i += CHANNELS) {
        const a = at(px, i + 3);
        for (let ch = 0; ch < 3; ch++) {data[i + ch] = a > 0 ? (at(px, i + ch) / a) * 255 : 0;}
        data[i + 3] = a * 255;
      }
      return { width, height, data };
    },
  };
}
