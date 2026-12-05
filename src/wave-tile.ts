/** A picture of small waves that repeats in both directions; `oneWay` 1 makes them all run the same way. */
export interface WaveTile { readonly pixels: number; readonly waves: number; readonly shortest: number; readonly oneWay: number; readonly seed: number }

interface Wave { readonly x: number; readonly y: number; readonly size: number; readonly phase: number }

const TAU = Math.PI * 2;
const MIDDLE = 127.5;

function spread({ waves, shortest, oneWay, seed }: WaveTile): Wave[] {
  let s = seed;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: waves }, (_, i) => {
    const count = 1 + (shortest - 1) * ((i + rnd()) / waves) ** 1.6;
    const turn = (rnd() - 0.5) * Math.PI * (2 - 1.4 * oneWay);
    const x = Math.round(Math.sin(turn) * count);
    const y = Math.round(Math.cos(turn) * count) || 1;
    return { x, y, size: 1 / Math.hypot(x, y), phase: rnd() * TAU };
  });
}

/** RGBA bytes: the slope to the right, the slope up, the height (0 to 255) and the height sharpened to thin crests. */
export function paintWaveTile(tile: WaveTile): Uint8Array {
  const { pixels } = tile;
  const waves = spread(tile);
  const raw = new Float32Array(pixels * pixels * 3);
  const most = [1e-6, 1e-6, 1e-6];
  for (let i = 0; i < pixels * pixels; i++) {
    const [u, v] = [(i % pixels) / pixels, Math.floor(i / pixels) / pixels];
    const sum = [0, 0, 0];
    for (const w of waves) {
      const at = (u * w.x + v * w.y) * TAU + w.phase;
      const slope = Math.cos(at) * w.size;
      [slope * w.x, slope * w.y, Math.sin(at) * w.size].forEach((n, k) => {sum[k] = (sum[k] as number) + n;});
    }
    sum.forEach((n, k) => { raw[i * 3 + k] = n; most[k] = Math.max(most[k] as number, Math.abs(n)); });
  }
  const steep = Math.max(most[0] as number, most[1] as number);
  const out = new Uint8Array(pixels * pixels * 4);
  for (let i = 0; i < pixels * pixels; i++) {
    const at = (k: number): number => raw[i * 3 + k] as number;
    const height = at(2) / (most[2] as number);
    out.set([MIDDLE + MIDDLE * (at(0) / steep), MIDDLE + MIDDLE * (at(1) / steep), MIDDLE + MIDDLE * height, 255 * (1 - Math.abs(height)) ** 4], i * 4);
  }
  return out;
}
