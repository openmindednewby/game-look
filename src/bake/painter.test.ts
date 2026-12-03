import { createPainter, smoothPath, type BrushPoint } from './painter';
import type { BakedSprite } from './sprite';

const at = (s: BakedSprite, x: number, y: number): number[] => Array.from(s.data.slice((y * s.width + x) * 4, (y * s.width + x) * 4 + 4));
const RED = '#ff0000';
const BLUE = '#0000ff';

describe('painter', () => {
  it('stroke_overlappingJoints_paintsOnceSoHalfAlphaStaysHalf', () => {
    const g = createPainter(40, 20);
    g.stroke([[8, 10, 4], [20, 10, 4], [32, 10, 4]], { color: RED, alpha: 0.5 });
    expect(at(g.toSprite(), 20, 10)[3]).toBe(Math.round(0.5 * 255));
    expect(at(g.toSprite(), 20, 1)[3]).toBe(0);
  });

  it('stroke_twoColours_runsFromHeadToEnd', () => {
    const g = createPainter(60, 20);
    g.stroke([[6, 10, 4], [54, 10, 4]], { color: RED, colorEnd: BLUE });
    const s = g.toSprite();
    expect(at(s, 8, 10)[0]).toBeGreaterThan(220);
    expect(at(s, 52, 10)[2]).toBeGreaterThan(220);
  });

  it('fill_square_coversInsideOnly', () => {
    const g = createPainter(20, 20);
    g.fill([[5, 5], [15, 5], [15, 15], [5, 15]], { color: RED });
    expect(at(g.toSprite(), 10, 10)).toEqual([255, 0, 0, 255]);
    expect(at(g.toSprite(), 2, 10)[3]).toBe(0);
  });

  it('stroke_atop_staysInsideTheShapeUnderIt', () => {
    const g = createPainter(20, 20);
    g.fill([[0, 0], [10, 0], [10, 20], [0, 20]], { color: RED });
    g.stroke([[2, 10, 4], [18, 10, 4]], { color: BLUE, mode: 'atop' });
    expect(at(g.toSprite(), 5, 10)).toEqual([0, 0, 255, 255]);
    expect(at(g.toSprite(), 15, 10)[3]).toBe(0);
  });

  it('stroke_erase_clearsPaint', () => {
    const g = createPainter(20, 20);
    g.fill([[0, 0], [20, 0], [20, 20], [0, 20]], { color: RED });
    g.stroke([[10, 10, 5]], { color: RED, mode: 'erase' });
    expect(at(g.toSprite(), 10, 10)[3]).toBe(0);
    expect(at(g.toSprite(), 1, 1)[3]).toBe(255);
  });

  it('rim_towardTheRight_lightsOnlyTheRightEdge', () => {
    const g = createPainter(30, 30);
    g.fill([[5, 5], [25, 5], [25, 25], [5, 25]], { color: '#000000' });
    g.rim({ color: '#ffffff', toward: [4, 0], strength: 1 });
    expect(at(g.toSprite(), 24, 15)[0]).toBeGreaterThan(200);
    expect(at(g.toSprite(), 6, 15)[0]).toBe(0);
  });

  it('blur_square_keepsPaintAndSoftensTheEdge', () => {
    const g = createPainter(40, 40);
    g.fill([[10, 10], [30, 10], [30, 30], [10, 30]], { color: RED });
    g.blur(3);
    expect(at(g.toSprite(), 20, 20)[3]).toBeGreaterThan(230);
    expect(at(g.toSprite(), 8, 20)[3]).toBeGreaterThan(5);
  });

  it('smoothPath_open_passesThroughItsPointsWithTheirRadius', () => {
    const pts: BrushPoint[] = [[0, 0, 1], [10, 5, 4], [20, 0, 2]];
    const s = smoothPath(pts, false, 4);
    expect(s).toHaveLength(9);
    expect(s[4]).toEqual([10, 5, 4]);
    expect(s[8]).toEqual([20, 0, 2]);
  });

  it('relief_lightFromAbove_brightensTheTopEdgeAndDarkensTheBottom', () => {
    const g = createPainter(40, 40);
    g.fill([[4, 4], [36, 4], [36, 36], [4, 36]], { color: '#808080' });
    g.relief({ toward: [0, -1], light: '#ffffff', dark: '#000000', radius: 6, strength: 1 });
    const s = g.toSprite();
    expect(at(s, 20, 7)[0]).toBeGreaterThan(150);
    expect(at(s, 20, 32)[0]).toBeLessThan(105);
    expect(at(s, 1, 1)[3]).toBe(0);
  });

  it('field_atop_paintsOnlyWherePaintAlreadyIs', () => {
    const g = createPainter(10, 10);
    g.fill([[0, 0], [5, 0], [5, 10], [0, 10]], { color: BLUE });
    g.field(() => [1, 0, 0, 1], 'atop');
    const s = g.toSprite();
    expect(at(s, 2, 5)).toEqual([255, 0, 0, 255]);
    expect(at(s, 8, 5)[3]).toBe(0);
  });
});
