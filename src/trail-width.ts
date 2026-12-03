type Flat = readonly [x: number, y: number];

/** Widths lowered just enough that neighbours differ by at most `slope` per pixel between them, so a trail has no step, neck or blunt tip. */
export function steadyWidths(points: readonly Flat[], widths: readonly number[], slope: number): number[] {
  const out = [...widths];
  const step = (from: number, to: number): void => {
    const [a, b] = [points[from], points[to]];
    if (!a || !b) {return;}
    out[to] = Math.min(out[to] ?? 0, (out[from] ?? 0) + slope * Math.hypot(b[0] - a[0], b[1] - a[1]));
  };
  for (let i = 1; i < out.length; i++) {step(i - 1, i);}
  for (let i = out.length - 2; i >= 0; i--) {step(i + 1, i);}
  return out;
}
