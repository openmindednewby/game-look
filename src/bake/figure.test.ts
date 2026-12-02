import { bakeBand, bakeGlow, smearSprite } from './fx';
import { poseFigure, runCycle } from './figure';
import { bakeSprite } from './sprite';
import type { FigureRig, PaintRecipe } from './types';

const RIG: FigureRig = {
  root: [0.5, 0.4],
  bones: [
    { id: 'torso', length: 0.2, ra: 0.08, rb: 0.07 },
    { id: 'thighA', parent: 'torso', at: 0, length: 0.15, ra: 0.04, rb: 0.03, angle: 180 },
    { id: 'shinA', parent: 'thighA', length: 0.15, ra: 0.03, rb: 0.02 },
    { id: 'thighB', parent: 'torso', at: 0, length: 0.15, ra: 0.04, rb: 0.03, angle: 180 },
    { id: 'shinB', parent: 'thighB', length: 0.15, ra: 0.03, rb: 0.02 },
    { id: 'armA', parent: 'torso', at: 0.9, length: 0.1, ra: 0.03, rb: 0.02, angle: 170 },
    { id: 'armB', parent: 'torso', at: 0.9, length: 0.1, ra: 0.03, rb: 0.02, angle: 190 },
  ],
  blobs: [{ bone: 'torso', at: 1, r: 0.15, off: [0, 0.1] }],
};
const PAINT: PaintRecipe = { light: '#ffffff', shadow: '#808080', rim: '#000000', rimDir: [1, 0], rimWidth: 1, rimStrength: 0, edgeNoise: 0, grain: { scale: [8, 8], amount: 0 }, topLight: 0, smooth: 2 };
const GAIT = { strideDeg: 40, kneeDeg: 70, armDeg: 35, leanDeg: 10, bobShareOfHeight: 0.03 };
const BONES = { torso: 'torso', thighs: ['thighA', 'thighB'], shins: ['shinA', 'shinB'], arms: ['armA', 'armB'] } as const;

describe('figure', () => {
  it('poseFigure_restPose_shinEndsBelowRoot', () => {
    const s = poseFigure(RIG, {});
    expect(s.segs[2]?.b[1]).toBeCloseTo(0.1, 5);
    expect(s.blobs[0]?.at[1]).toBeCloseTo(0.7, 5);
  });

  it('poseFigure_childBeforeParent_throws', () => {
    expect(() => poseFigure({ root: [0.5, 0.5], bones: [{ id: 'a', parent: 'b', length: 0.1, ra: 0.01, rb: 0.01 }] }, {})).toThrow('comes before its parent b');
  });

  it('poseFigure_flip_mirrorsAboutCentre', () => {
    const a = poseFigure(RIG, { torso: 30 });
    const b = poseFigure(RIG, { torso: 30 }, 1, { flip: true });
    expect(b.segs[0]?.b[0]).toBeCloseTo(1 - (a.segs[0]?.b[0] ?? 0), 5);
  });

  it('runCycle_halfCycleApart_legsSwap', () => {
    const f = runCycle(6, GAIT, BONES);
    expect(f).toHaveLength(6);
    expect(f[0]?.pose['thighA']).toBeCloseTo(f[3]?.pose['thighB'] ?? 0, 5);
    expect(Math.abs((f[1]?.pose['thighA'] ?? 0) - (f[1]?.pose['thighB'] ?? 0))).toBeGreaterThan(10);
  });

  it('bakeSprite_figureShape_coversTorsoNotCorner', () => {
    const s = bakeSprite({ id: 'hero', width: 64, height: 96, shape: { kind: 'figure', rig: RIG, pose: {}, aspect: 64 / 96 }, paint: PAINT });
    const alpha = (x: number, row: number): number => s.data[(row * 64 + x) * 4 + 3] ?? -1;
    expect(alpha(32, 48)).toBe(255);
    expect(alpha(1, 1)).toBe(0);
  });
});

describe('fx', () => {
  it('bakeGlow_coreOpaqueEdgeClear', () => {
    const g = bakeGlow({ size: 32, color: '#ffcc88', coreShareOfRadius: 0.2, falloffPower: 2 });
    expect(g.data[(16 * 32 + 16) * 4 + 3]).toBe(255);
    expect(g.data[3]).toBe(0);
  });

  it('bakeBand_twoStops_topAndBottomColours', () => {
    const b = bakeBand({ width: 4, height: 10, stops: [{ atFromTop: 0, color: '#000000', alpha: 1 }, { atFromTop: 1, color: '#ffffff', alpha: 0.5 }] });
    expect(b.data[0]).toBe(0);
    expect(b.data[36 * 4]).toBe(255);
    expect(b.data[36 * 4 + 3]).toBe(128);
  });

  it('bakeBand_oneStop_throws', () => {
    expect(() => bakeBand({ width: 2, height: 2, stops: [{ atFromTop: 0, color: '#000000', alpha: 1 }] })).toThrow('two stops');
  });

  it('smearSprite_dotSpreadsOverTapsOnly', () => {
    const s = { width: 16, height: 1, data: new Uint8ClampedArray(64) };
    s.data[4 * 4 + 3] = 255;
    const out = smearSprite(s, 8, 9);
    expect(out.data[4 * 4 + 3]).toBeGreaterThan(0);
    expect(out.data[12 * 4 + 3]).toBeGreaterThan(0);
    expect(out.data[13 * 4 + 3]).toBe(0);
  });
});
