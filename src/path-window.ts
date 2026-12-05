/** A stretch of course, in metres travelled, that a chunked scene part keeps built. */
export interface PathWindow {
  readonly from: number;
  readonly to: number;
}

/** How far behind and ahead a part reaches, how long one chunk is and how far apart its stations are. */
export interface PathSpan {
  readonly behind: number;
  readonly ahead: number;
  readonly chunk: number;
  readonly step: number;
}

/** The window round `travelled`, snapped to whole chunks so it only changes when a chunk boundary is crossed. */
export function pathWindow(travelled: number, span: PathSpan): PathWindow {
  const start = Math.floor(Math.max(0, travelled) / span.chunk) * span.chunk;
  return { from: Math.max(0, start - span.behind), to: start + span.chunk + span.ahead };
}

/** The stations from `from` to `to` every `step` metres, both ends included. */
export function windowStations(window: PathWindow, step: number): number[] {
  const count = Math.max(1, Math.ceil((window.to - window.from) / step));
  return Array.from({ length: count + 1 }, (_, i) => Math.min(window.to, window.from + i * step));
}

export const sameWindow = (a: PathWindow | null, b: PathWindow): boolean => a !== null && a.from === b.from && a.to === b.to;
