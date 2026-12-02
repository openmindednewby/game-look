/** How the post stack spends GPU memory and fill: MSAA samples, painterly pass scale, first bloom level divisor (2^n). */
export interface PostQuality {
  readonly msaa: number;
  readonly paintScale: number;
  readonly bloomStart: number;
}

const HALF_RGBA_BYTES = 8;
const DEPTH_BYTES = 4;
const BLOOM_LEVELS = 3;
const BYTES_PER_MB = 1048576;

/** high = desktop look (MSAA x4, full-res paint, bloom from 1/2); low = phone budget (no MSAA, half-res paint, bloom from 1/4). */
export const POST_QUALITY: Readonly<Record<'high' | 'low', PostQuality>> = {
  high: { msaa: 4, paintScale: 1, bloomStart: 1 },
  low: { msaa: 0, paintScale: 0.5, bloomStart: 2 },
};

/** Size of one pass target in pixels for a frame size and scale, never below 1x1. */
export function scaledSize(width: number, height: number, scale: number): [number, number] {
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** Estimated render-target memory in MB of the post stack at a drawing-buffer size (half-float RGBA, depth only on the scene target). */
export function postTargetMB(width: number, height: number, quality: PostQuality, painterly: boolean): number {
  const px = width * height;
  const samples = Math.max(1, quality.msaa);
  const scene = px * (samples * (HALF_RGBA_BYTES + DEPTH_BYTES) + (quality.msaa > 0 ? HALF_RGBA_BYTES : 0));
  const [pw, ph] = scaledSize(width, height, quality.paintScale);
  const paint = painterly ? pw * ph * HALF_RGBA_BYTES : 0;
  let bloom = 0;
  for (let i = 0; i < BLOOM_LEVELS; i++) {
    const [bw, bh] = scaledSize(width, height, 1 / 2 ** (i + quality.bloomStart));
    bloom += 2 * bw * bh * HALF_RGBA_BYTES;
  }
  return (scene + paint + bloom) / BYTES_PER_MB;
}
