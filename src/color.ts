export type Rgb = readonly [number, number, number];

const HEX_PATTERN = /^#?([0-9a-f]{6})$/i;
const BYTE = 255;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const HEX_RADIX = 16;
const SRGB_KNEE = 0.04045;
const SRGB_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_SCALE = 1.055;
const SRGB_GAMMA = 2.4;
const LUMA_R = 0.2126;
const LUMA_G = 0.7152;
const LUMA_B = 0.0722;
const LAB_EPSILON = 216 / 24389;
const LAB_KAPPA = 24389 / 27;
const LAB_SCALE = 116;
const LAB_OFFSET = 16;

/** Parses a 6-digit hex colour (with or without #) into 0..1 sRGB; throws on any other form. */
export function hexToRgb(hex: string): Rgb {
  const match = HEX_PATTERN.exec(hex.trim());
  if (!match?.[1]) {throw new Error(`Not a 6-digit hex colour: ${hex}`);}
  const n = parseInt(match[1], HEX_RADIX);
  return [((n >> RED_SHIFT) & BYTE) / BYTE, ((n >> GREEN_SHIFT) & BYTE) / BYTE, (n & BYTE) / BYTE];
}

/** Converts one sRGB channel (0..1) to linear light. */
export function srgbToLinear(c: number): number {
  return c <= SRGB_KNEE ? c / SRGB_SLOPE : ((c + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA;
}

/** CIE L* (0 black .. 100 white) of an sRGB hex colour, D65; the same measure vf_measure.py reports. */
export function lightness(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(srgbToLinear) as [number, number, number];
  const y = LUMA_R * r + LUMA_G * g + LUMA_B * b;
  const f = y > LAB_EPSILON ? Math.cbrt(y) : (LAB_KAPPA * y + LAB_OFFSET) / LAB_SCALE;
  return LAB_SCALE * f - LAB_OFFSET;
}

/** Mixes two hex colours in sRGB space; t = 0 gives a, t = 1 gives b, clamped. */
export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = Math.min(1, Math.max(0, t));
  const out = ca.map((v, i) => Math.round((v + ((cb[i] as number) - v) * k) * BYTE));
  return `#${out.map((v) => v.toString(HEX_RADIX).padStart(2, '0')).join('')}`;
}
