import { hexLuma, limb, MIN_VALUE_GAP, runPose, seeded, standPose, validateStyle } from './index';
import type { StyleRecipe } from './types';

const gait = { stride: 0.8, knee: 1.4, armSwing: 0.9, lean: 0.3, bounce: 0.06 };
const rig = { foot: 0.07, legUpper: 0.3, legLower: 0.28, waist: 0.08, chest: 0.32, neck: 0.05, shoulder: 0.2, armUpper: 0.25, hipWidth: 0.1 };
const part = { kind: 'ball' as const, size: [1, 1, 1] as const, color: '#ffffff' };
const style = (over: Partial<StyleRecipe> = {}): StyleRecipe => ({
  id: 's', name: 'S', exposure: 1,
  shade: { bands: 3, wrap: 0.3, rim: { color: '#ffffff', power: 3, strength: 0.5 }, spec: 0, flat: false, outline: null, glowBoost: 1, shadowTint: '#808080' },
  hero: { name: 'h', key: '#ff8000', rig, gait, parts: [part] },
  hazards: [{ name: 'a', danger: '#ff0000', parts: [part] }, { name: 'b', danger: '#ff0000', parts: [part] }],
  env: {
    sky: { zenith: '#000000', horizon: '#ffffff', ground: '#000000', sunDir: [0, 1, 0], sunColor: '#ffffff', sunSize: 0.1 },
    fog: { color: '#000000', near: 1, far: 2 }, key: { dir: [0, 1, 0], color: '#ffffff', intensity: 1 }, ambient: { sky: '#000000', ground: '#000000' },
    track: { width: 3, edge: 0.3, colors: ['#ffffff', '#eeeeee'], edgeColor: '#ff0000', edgeGlow: 0, bend: 0 },
    ground: ['#000000', '#111111'], hills: 1, props: [{ prop: { name: 'p', parts: [part] }, count: 1, spread: [1, 2], scale: [1, 1] }], motes: { color: '#ffffff', count: 1, size: 1 },
  },
  fx: { additive: true, trail: { from: '#ffffff', to: '#000000', width: 1, length: 1 }, burst: { colors: ['#ffffff'], count: 1, radius: 1, size: 1 } },
  ...over,
});

describe('style recipes', () => {
  it('measures luma of white, black and green', () => {
    expect(hexLuma('#ffffff')).toBeCloseTo(1);
    expect(hexLuma('#000000')).toBe(0);
    expect(hexLuma('#00ff00')).toBeCloseTo(0.7152);
  });
  it('passes a readable style', () => {
    expect(validateStyle(style())).toEqual([]);
  });
  it('flags a bad size, a zero rig length, a hero and a hazard that sink into the track', () => {
    const bad = style({
      hero: { name: 'h', key: '#f8f8f8', rig: { ...rig, chest: 0 }, gait, parts: [{ ...part, size: [1, 0, 1] }] },
      hazards: [{ name: 'a', danger: '#fafafa', parts: [part] }, { name: 'b', danger: '#000000', parts: [part] }],
    });
    expect(validateStyle(bad)).toEqual([
      'a ball part has a non-positive size',
      'rig lengths must be positive',
      'hero key colour does not separate from the track by value',
      'hazard a danger colour does not separate from the track by value',
    ]);
    expect(MIN_VALUE_GAP).toBeGreaterThan(0);
  });
  it('runs a periodic cycle with opposed legs and arms', () => {
    const a = runPose(0.2, gait);
    const b = runPose(1.2, gait);
    expect(a.rot.thighL[0]).toBeCloseTo(b.rot.thighL[0]);
    expect(a.rot.thighL[0]).toBeCloseTo(-a.rot.thighR[0]);
    expect(a.rot.armL[0]).toBeCloseTo(-a.rot.armR[0]);
    expect(Math.sign(a.rot.armL[0])).toBe(-Math.sign(a.rot.thighL[0]));
    expect(runPose(0, gait).rot.shinL[0]).toBeCloseTo(gait.knee);
    expect(runPose(0, gait).rot.shinR[0]).toBeCloseTo(gait.knee * 0.35);
    expect(runPose(0, gait).lift).toBeCloseTo(gait.bounce);
  });
  it('stands neutral with arms slightly out', () => {
    const p = standPose();
    expect(p.lift).toBe(0);
    expect(p.rot.thighL).toEqual([0, 0, 0]);
    expect(p.rot.armL[2]).toBeGreaterThan(0);
    expect(p.rot.armR[2]).toBeLessThan(0);
  });
  it('hangs a mirrored limb from its joint, with overrides', () => {
    const l = limb('armL', 0.2, 0.05, '#fff');
    expect(l).toMatchObject({ kind: 'capsule', bone: 'armL', at: [0, -0.1, 0], color: '#fff', mirror: true });
    expect(l.size[1]).toBeCloseTo(0.15);
    expect(limb('thighL', 0.2, 0.05, '#fff', { kind: 'box', glow: 1 }).kind).toBe('box');
  });
  it('streams the same numbers for the same seed, in 0..1, seed 0 allowed', () => {
    const a = seeded(7);
    const b = seeded(7);
    const xs = [a(), a(), a()];
    expect(xs).toEqual([b(), b(), b()]);
    xs.forEach((x) => expect(x).toBeGreaterThanOrEqual(0));
    xs.forEach((x) => expect(x).toBeLessThan(1));
    expect(seeded(0)()).toBe(seeded(1)());
  });
});
