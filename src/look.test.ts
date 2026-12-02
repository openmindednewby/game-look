import { hexToRgb, lightness, mixHex, srgbToLinear } from './color';
import { fogFactor, MIN_ROLE_GAP, roleGaps, validateLook } from './rig';
import type { LookRecipe } from './types';

const base: LookRecipe = {
  id: 't',
  sky: { zenith: '#102030', horizon: '#e0a070', ground: '#302020', sunColor: '#ffe0b0', sunDir: [0, 0.1, -1], sunSize: 0.05, sunIntensity: 4, glowPower: 8, glowStrength: 1, horizonSharpness: 0.6 },
  fog: { color: '#c08060', near: 10, far: 300 },
  light: { key: '#ffffff', keyIntensity: 2, keyDir: [0, 1, 0], hemiSky: '#8090a0', hemiGround: '#202020', hemiIntensity: 1, shadows: false },
  ribbon: { core: '#ffeecc', edge: '#ffaa77', edgeAlt: '#ffaa77', edgeWidth: 0.1, edgePeriod: 2, dash: '#ffffff', dashPeriod: 4, dashDuty: 0, glow: 1.5 },
  post: { bloomThreshold: 1, bloomStrength: 0.5, exposure: 1, vignette: 0.3, grain: 0.02, saturation: 1, contrast: 1, lift: '#000000', gain: '#ffffff' },
  roles: { ground: '#302626', road: '#ffeecc', hazard: '#1a1418', actor: '#00a090' },
  layers: ['#2a2328', '#4a3536'],
};

describe('color', () => {
  it('hexToRgb_ValidHex_ReturnsUnitChannels', () => {
    expect(hexToRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
    expect(hexToRgb('00ff00')).toEqual([0, 1, 0]);
  });
  it('hexToRgb_ShortOrJunk_Throws', () => {
    expect(() => hexToRgb('#fff')).toThrow('Not a 6-digit hex colour');
    expect(() => hexToRgb('nothex')).toThrow();
  });
  it('srgbToLinear_BothSegments_MatchSpec', () => {
    expect(srgbToLinear(0.02)).toBeCloseTo(0.02 / 12.92, 6);
    expect(srgbToLinear(1)).toBeCloseTo(1, 6);
  });
  it('lightness_BlackWhiteGrey_MatchesCieLab', () => {
    expect(lightness('#000000')).toBeCloseTo(0, 3);
    expect(lightness('#ffffff')).toBeCloseTo(100, 3);
    expect(lightness('#777777')).toBeCloseTo(50, 0);
  });
  it('mixHex_EndpointsMidAndClamp', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 2)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', -1)).toBe('#000000');
    expect(mixHex('#000000', '#ff0000', 0.5)).toBe('#800000');
  });
});

describe('rig', () => {
  it('roleGaps_SeparatedRoles_AllOk', () => {
    const gaps = roleGaps(base.roles);
    expect(gaps.map((g) => `${g.from}-${g.to}`)).toEqual(['ground-road', 'road-hazard', 'road-actor']);
    expect(gaps.every((g) => g.ok && g.gap >= MIN_ROLE_GAP)).toBe(true);
  });
  it('roleGaps_CustomMinimum_FlagsClosePair', () => {
    expect(roleGaps(base.roles, 99).some((g) => !g.ok)).toBe(true);
  });
  it('fogFactor_BeforeInsideAfter_Clamps', () => {
    expect(fogFactor(5, 10, 20)).toBe(0);
    expect(fogFactor(15, 10, 20)).toBe(0.5);
    expect(fogFactor(30, 10, 20)).toBe(1);
  });
  it('fogFactor_DegenerateRange_IsStep', () => {
    expect(fogFactor(5, 10, 10)).toBe(0);
    expect(fogFactor(10, 10, 10)).toBe(1);
  });
  it('validateLook_GoodRecipe_NoErrors', () => {
    expect(validateLook(base)).toEqual([]);
  });
  it('validateLook_BadColour_ReportsOnlyColours', () => {
    expect(validateLook({ ...base, layers: ['#zzzzzz'] })).toEqual(['bad colour #zzzzzz']);
  });
  it('validateLook_BadNumbersAndCloseRoles_ListsEach', () => {
    const errors = validateLook({
      ...base,
      fog: { ...base.fog, near: 400 },
      ribbon: { ...base.ribbon, edgeWidth: 0.6 },
      post: { ...base.post, bloomThreshold: -1 },
      roles: { ...base.roles, actor: '#ffeecd' },
    });
    expect(errors.slice(0, 3)).toEqual([
      'fog near must be below far',
      'ribbon edgeWidth must be in [0, 0.5)',
      'bloomThreshold must be >= 0',
    ]);
    expect(errors[3]).toMatch(/^road vs actor L\* gap 0\.\d < 15$/);
  });
  it('validateLook_NegativeEdgeWidth_Flags', () => {
    expect(validateLook({ ...base, ribbon: { ...base.ribbon, edgeWidth: -0.1 } })).toEqual(['ribbon edgeWidth must be in [0, 0.5)']);
  });
});
