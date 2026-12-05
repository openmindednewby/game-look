import { pathWindow, sameWindow, windowStations } from './path-window';

const SPAN = { behind: 20, ahead: 100, chunk: 50, step: 10 };

describe('pathWindow', () => {
  it('with travel inside a chunk, snaps to the chunk start', () => {
    const travelled = 137;

    const window = pathWindow(travelled, SPAN);

    expect(window).toEqual({ from: 80, to: 250 });
  });

  it('near the course start, never reaches below zero', () => {
    const travelled = -5;

    const window = pathWindow(travelled, SPAN);

    expect(window).toEqual({ from: 0, to: 150 });
  });
});

describe('windowStations', () => {
  it('with a window not a whole number of steps, ends exactly at its end', () => {
    const window = { from: 0, to: 25 };

    const stations = windowStations(window, 10);

    expect(stations).toEqual([0, 10, 20, 25]);
  });

  it('with an empty window, still returns both ends', () => {
    const window = { from: 5, to: 5 };

    const stations = windowStations(window, 10);

    expect(stations).toEqual([5, 5]);
  });
});

describe('sameWindow', () => {
  it('with nothing built yet, is false', () => {
    const next = { from: 0, to: 10 };

    const same = sameWindow(null, next);

    expect(same).toBe(false);
  });

  it('with equal ends, is true and with a moved end, is false', () => {
    const built = { from: 0, to: 10 };

    const result = [sameWindow(built, { from: 0, to: 10 }), sameWindow(built, { from: 0, to: 20 }), sameWindow(built, { from: 5, to: 10 })];

    expect(result).toEqual([true, false, false]);
  });
});
