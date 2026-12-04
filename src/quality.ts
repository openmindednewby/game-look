/** How the post stack spends GPU memory and fill: MSAA samples, painterly pass scale, first bloom level divisor (2^n). */
export interface PostQuality {
  readonly msaa: number;
  /** Scene pass resolution as a share of the drawing buffer; the composite still writes every canvas pixel. */
  readonly sceneScale: number;
  readonly paintScale: number;
  readonly bloomStart: number;
  /** Share of the sharp scene's thin bright edges (rim light) added back over a reduced-resolution paint; above 1 sharpens them. */
  readonly rimKeep: number;
  /** The scene pass never drops below this many pixels of height (a small buffer renders its scene at full size). */
  readonly minScaledHeight: number;
  /** Colour targets of 4 bytes a pixel (11/11/10 bit float) instead of 8 where the device can draw to them; they hold no alpha. */
  readonly packed?: boolean;
  /** Smooths edges in the final pass, for a scene drawn without MSAA. */
  readonly smooth?: boolean;
  /** Samples of the speed blur (9 if left out). */
  readonly rushTaps?: number;
  readonly bloomPasses?: number;
}

const HALF_RGBA_BYTES = 8;
const PACKED_BYTES = 4;
const DEPTH_BYTES = 4;
const BLOOM_LEVELS = 3;
const BYTES_PER_MB = 1048576;

/** high = desktop look (MSAA x4, full-res paint, bloom from 1/2); low = phone budget (half-res paint, rim restored); fast = no live paint, for baked-paint art at high refresh; cards = full-size painted cards on a weak desktop GPU (their edges are alpha, which MSAA never smooths). */
export const POST_QUALITY: Readonly<Record<'high' | 'low' | 'fast' | 'cards', PostQuality>> = {
  high: { msaa: 4, sceneScale: 1, paintScale: 1, bloomStart: 1, rimKeep: 0, minScaledHeight: 0 },
  low: { msaa: 0, sceneScale: 0.75, paintScale: 0.5, bloomStart: 2, rimKeep: 1.5, minScaledHeight: 720 },
  fast: { msaa: 0, sceneScale: 0.75, paintScale: 0, bloomStart: 2, rimKeep: 0, minScaledHeight: 720 },
  cards: { msaa: 0, sceneScale: 1, paintScale: 0, bloomStart: 1, rimKeep: 0, minScaledHeight: 720, packed: true, smooth: true, rushTaps: 6 },
};

/** Size of one pass target in pixels for a frame size and scale, never below 1x1. */
export function scaledSize(width: number, height: number, scale: number): [number, number] {
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** A pass scale raised so the pass keeps at least minHeight pixels of height, never above 1. */
export function floorScale(height: number, scale: number, minHeight: number): number {
  return Math.min(1, Math.max(scale, minHeight / Math.max(1, height)));
}

/** Estimated render-target memory in MB of the post stack at a drawing-buffer size (half-float RGBA, depth only on the scene target). */
export function postTargetMB(width: number, height: number, quality: PostQuality, painterly: boolean): number {
  const [sw, sh] = scaledSize(width, height, floorScale(height, quality.sceneScale, quality.minScaledHeight));
  const px = sw * sh;
  const colour = quality.packed ? PACKED_BYTES : HALF_RGBA_BYTES;
  const samples = Math.max(1, quality.msaa);
  const scene = px * (samples * (colour + DEPTH_BYTES) + (quality.msaa > 0 ? colour : 0));
  const [pw, ph] = scaledSize(width, height, quality.paintScale);
  const paint = painterly && quality.paintScale > 0 ? pw * ph * colour : 0;
  let bloom = 0;
  for (let i = 0; i < BLOOM_LEVELS; i++) {
    const [bw, bh] = scaledSize(width, height, 1 / 2 ** (i + quality.bloomStart));
    bloom += 2 * bw * bh * colour;
  }
  return (scene + paint + bloom) / BYTES_PER_MB;
}
