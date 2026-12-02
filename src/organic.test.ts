import { bentPath, clumpOutline, hash1, smoothNoise1, splineSample, taper, validatePainterly } from './organic';
import { validateLook } from './rig';
import type { LookRecipe } from './types';

const look: LookRecipe = {
  id: 't',
  sky: { zenith: '#102030', horizon: '#e0a070', ground: '#302020', sunColor: '#ffe0b0', sunDir: [0, 0.1, -1], sunSize: 0.05, sunIntensity: 4, glowPower: 8, glowStrength: 1, horizonSharpness: 0.6 },
  fog: { color: '#c08060', near: 10, far: 300 },
  light: { key: '#ffffff', keyIntensity: 2, keyDir: [0, 1, 0], hemiSky: '#8090a0', hemiGround: '#202020', hemiIntensity: 1, shadows: false },
  ribbon: { core: '#ffeecc', edge: '#ffaa77', edgeAlt: '#ffaa77', edgeWidth: 0.1, edgePeriod: 2, dash: '#ffffff', dashPeriod: 4, dashDuty: 0, glow: 1.5 },
  post: { bloomThreshold: 1, bloomStrength: 0.5, exposure: 1, vignette: 0.3, grain: 0.02, saturation: 1, contrast: 1, lift: '#000000', gain: '#ffffff' },
  roles: { ground: '#302626', road: '#ffeecc', hazard: '#1a1418', actor: '#00a090' },
  layers: [],
};
const good = { radius: 3, warp: 0.004, strokes: 0.2, strokeScale: 90 };

describe('organic', () => {
  it('hash1_SameInput_SameValueInUnitRange', () => {
    expect(hash1(3)).toBe(hash1(3));
    for (let i = 0; i < 50; i++) {
      expect(hash1(i)).toBeGreaterThanOrEqual(0);
      expect(hash1(i)).toBeLessThan(1);
    }
  });
  it('smoothNoise1_IntegerPoint_EqualsHashAndIsContinuous', () => {
    expect(smoothNoise1(4, 2)).toBeCloseTo(hash1(4 + 202), 10);
    expect(Math.abs(smoothNoise1(4.9999, 2) - smoothNoise1(5, 2))).toBeLessThan(1e-3);
  });
  it('taper_EndsAndClamp_ReturnBaseAndTip', () => {
    expect(taper(0, 2, 0.5)).toBe(2);
    expect(taper(1, 2, 0.5)).toBe(0.5);
    expect(taper(-1, 2, 0.5)).toBe(2);
    expect(taper(0.5, 2, 0, 2)).toBeCloseTo(1.5, 10);
  });
  it('bentPath_RisesFromOriginToHeight_AndCurves', () => {
    const p = bentPath({ origin: [1, 2, 3], height: 10, bend: 1, lean: 0.5, seed: 7, segments: 8 });
    expect(p).toHaveLength(9);
    expect(p[0]).toEqual([1, 2, 3]);
    expect(p[8]![1]).toBeCloseTo(12, 10);
    expect(new Set(p.map((v) => v[0].toFixed(4))).size).toBeGreaterThan(5);
  });
  it('splineSample_PassesThroughControls_ShortInputUnchanged', () => {
    const s = splineSample([0, 1, 0, 2], 4);
    expect(s).toHaveLength(13);
    expect(s[0]).toBe(0);
    expect(s[4]).toBeCloseTo(1, 10);
    expect(s[12]).toBe(2);
    expect(splineSample([5], 4)).toEqual([5]);
  });
  it('clumpOutline_PointsAroundOrigin_WithinRadiusBand', () => {
    const o = clumpOutline(2, 5, 11, 48);
    expect(o).toHaveLength(48);
    for (const [x, y] of o) {
      const r = Math.hypot(x, y);
      expect(r).toBeGreaterThanOrEqual(2 * 0.72 - 1e-9);
      expect(r).toBeLessThanOrEqual(2 * 1.12 + 1e-9);
    }
  });
  it('validatePainterly_GoodAndEachBadField', () => {
    expect(validatePainterly(good)).toEqual([]);
    for (const bad of [{ radius: 2.5 }, { radius: 0 }, { radius: 7 }, { warp: -1 }, { warp: 0.5 }, { strokes: -0.1 }, { strokes: 1 }, { strokeScale: 0 }]) {
      expect(validatePainterly({ ...good, ...bad })).toHaveLength(1);
    }
  });
  it('validateLook_PainterlyPresent_ReportsItsErrors', () => {
    expect(validateLook({ ...look, post: { ...look.post, painterly: good } })).toEqual([]);
    expect(validateLook({ ...look, post: { ...look.post, painterly: { ...good, radius: 0 } } })).toContain('painterly radius must be an integer in [1, 6]');
  });
});
