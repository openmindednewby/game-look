import { limb } from '../../src';
import type { GaitRecipe, HeroRecipe, PartRecipe, RigRecipe, Vec3 } from '../../src';

export const p = (kind: PartRecipe['kind'], size: Vec3, at: Vec3, color: string, o: Partial<PartRecipe> = {}): PartRecipe => ({ kind, size, at, color, ...o });

const RIG: RigRecipe = { foot: 0.07, legUpper: 0.3, legLower: 0.28, waist: 0.08, chest: 0.32, neck: 0.05, shoulder: 0.2, armUpper: 0.25, hipWidth: 0.1 };
const GAIT: GaitRecipe = { stride: 0.85, knee: 1.5, armSwing: 0.9, lean: 0.28, bounce: 0.06 };
const HALF_PI = Math.PI / 2;

const T = { orange: '#ff8a2a', navy: '#24345a', cream: '#f3efe6', teal: '#38e0d0', steel: '#5d6b82', gold: '#ffd25a', red: '#ff4a4a' };
export const TOY_HERO: HeroRecipe = {
  name: 'Flint, jet courier', key: T.orange, rig: RIG, gait: GAIT,
  parts: [
    p('ball', [0.19, 0.15, 0.15], [0, 0.02, 0], T.navy, { bone: 'hips' }),
    p('capsule', [0.21, 0.24, 0.17], [0, 0.17, 0], T.orange, { bone: 'chest' }),
    p('box', [0.15, 0.045, 0.02], [0, 0.22, 0.165], T.cream, { bone: 'chest' }),
    p('ball', [0.06, 0.06, 0.03], [0, 0.22, 0.185], T.teal, { bone: 'chest', glow: 0.9 }),
    p('box', [0.15, 0.17, 0.09], [0, 0.2, -0.22], T.steel, { bone: 'chest' }),
    p('cylinder', [0.05, 0.07, 0.05], [0.08, 0.02, -0.25], T.gold, { bone: 'chest', glow: 0.9, mirror: true }),
    p('ball', [0.31, 0.29, 0.3], [0, 0.26, 0.01], T.cream, { bone: 'head' }),
    p('ball', [0.25, 0.14, 0.2], [0, 0.24, 0.13], T.teal, { bone: 'head', glow: 0.35 }),
    p('cylinder', [0.1, 0.04, 0.1], [0.3, 0.27, 0], T.orange, { bone: 'head', rot: [0, 0, HALF_PI], mirror: true }),
    p('cylinder', [0.015, 0.13, 0.015], [0.16, 0.6, -0.06], T.steel, { bone: 'head', rot: [-0.3, 0, -0.25] }),
    p('ball', [0.05, 0.05, 0.05], [0.2, 0.73, -0.1], T.red, { bone: 'head', glow: 0.9 }),
    limb('armL', 0.25, 0.075, T.navy), limb('foreL', 0.22, 0.08, T.orange),
    p('ball', [0.12, 0.11, 0.12], [0, -0.27, 0.01], T.cream, { bone: 'foreL', mirror: true }),
    limb('thighL', 0.3, 0.095, T.navy), limb('shinL', 0.28, 0.085, T.navy),
    p('box', [0.11, 0.065, 0.16], [0, -0.3, 0.05], T.cream, { bone: 'shinL', mirror: true }),
    p('box', [0.115, 0.02, 0.17], [0, -0.345, 0.05], T.orange, { bone: 'shinL', mirror: true }),
  ],
  halos: [{ at: [0.08, 0.95, -0.3], color: T.gold, size: 0.5 }, { at: [-0.08, 0.95, -0.3], color: T.gold, size: 0.5 }],
};

const G = { white: '#f4fbff', core: '#9ff0ff', eye: '#16324a' };
const WISP_RIG: RigRecipe = { ...RIG, legUpper: 0.26, legLower: 0.26, chest: 0.26, shoulder: 0.14, armUpper: 0.2, hipWidth: 0.07 };
export const GLOW_HERO: HeroRecipe = {
  name: 'Wisp, a light spirit', key: G.white, rig: WISP_RIG, gait: { ...GAIT, stride: 1.0, lean: 0.38 },
  parts: [
    p('ball', [0.12, 0.12, 0.1], [0, 0.02, 0], G.white, { bone: 'hips', glow: 0.5 }),
    p('capsule', [0.12, 0.18, 0.1], [0, 0.13, 0], G.white, { bone: 'chest', glow: 0.5 }),
    p('ball', [0.06, 0.06, 0.06], [0, 0.15, 0.08], G.core, { bone: 'chest', glow: 1.5 }),
    p('ball', [0.26, 0.24, 0.25], [0, 0.22, 0.02], G.white, { bone: 'head', glow: 0.55 }),
    p('ball', [0.04, 0.065, 0.03], [0.09, 0.22, 0.235], G.eye, { bone: 'head', mirror: true }),
    p('cone', [0.06, 0.3, 0.045], [0.15, 0.42, -0.14], G.white, { bone: 'head', rot: [-0.9, 0, -0.35], glow: 0.55, mirror: true }),
    p('cone', [0.07, 0.32, 0.05], [0, 0, -0.2], G.white, { bone: 'hips', rot: [-2.0, 0, 0], glow: 0.6 }),
    limb('armL', 0.2, 0.045, G.white, { glow: 0.45 }), limb('foreL', 0.18, 0.04, G.white, { glow: 0.45 }),
    limb('thighL', 0.26, 0.055, G.white, { glow: 0.45 }), limb('shinL', 0.26, 0.045, G.white, { glow: 0.45 }),
    p('ball', [0.055, 0.04, 0.09], [0, -0.29, 0.03], G.white, { bone: 'shinL', mirror: true, glow: 0.45 }),
  ],
  halos: [{ at: [0, 0.95, 0], color: G.core, size: 2.6 }, { at: [0, 0.8, 0.1], color: '#ffffff', size: 0.9 }],
};

const K = { black: '#0d0d12', mask: '#ece6da', lamp: '#ffcf6a', steel: '#3a4050' };
export const INK_HERO: HeroRecipe = {
  name: 'Lamplighter', key: K.black, rig: { ...RIG, chest: 0.28, shoulder: 0.16 }, gait: GAIT,
  parts: [
    p('ball', [0.13, 0.12, 0.11], [0, 0.02, 0], K.black, { bone: 'hips' }),
    p('cone', [0.27, 0.36, 0.22], [0, 0.03, -0.02], K.black, { bone: 'chest' }),
    p('cone', [0.08, 0.32, 0.06], [0.14, -0.12, -0.16], K.black, { bone: 'chest', rot: [-2.4, 0, -0.3], mirror: true }),
    p('cone', [0.07, 0.26, 0.05], [0, -0.12, -0.2], K.black, { bone: 'chest', rot: [-2.2, 0, 0] }),
    p('ball', [0.24, 0.22, 0.22], [0, 0.2, 0], K.black, { bone: 'head' }),
    p('cone', [0.2, 0.28, 0.18], [0, 0.48, -0.08], K.black, { bone: 'head', rot: [-0.45, 0, 0] }),
    p('ball', [0.17, 0.2, 0.1], [0, 0.19, 0.14], K.mask, { bone: 'head' }),
    p('box', [0.022, 0.06, 0.02], [0.065, 0.21, 0.235], K.black, { bone: 'head', mirror: true }),
    limb('armL', 0.25, 0.045, K.black), limb('foreL', 0.22, 0.04, K.black),
    limb('thighL', 0.3, 0.05, K.black), limb('shinL', 0.28, 0.045, K.black),
    p('cone', [0.05, 0.09, 0.05], [0, -0.31, 0.03], K.black, { bone: 'shinL', rot: [HALF_PI, 0, 0], mirror: true }),
    p('torus', [0.08, 0.08, 0.08], [0, -0.33, 0], K.steel, { bone: 'foreR', seg: 6 }),
    p('ball', [0.07, 0.07, 0.07], [0, -0.33, 0], K.lamp, { bone: 'foreR', glow: 1.8 }),
  ],
  halos: [{ at: [-0.2, 0.62, 0.2], color: K.lamp, size: 1.6 }],
};

const N = { suit: '#161b30', cyan: '#00e8ff', mag: '#ff2bd6', plate: '#2a3150' };
export const NEON_HERO: HeroRecipe = {
  name: 'Volt, a speedway rider', key: N.mag, rig: RIG, gait: { ...GAIT, lean: 0.4 },
  parts: [
    p('ball', [0.17, 0.13, 0.14], [0, 0.02, 0], N.suit, { bone: 'hips' }),
    p('capsule', [0.19, 0.22, 0.15], [0, 0.17, 0], N.plate, { bone: 'chest' }),
    p('box', [0.012, 0.18, 0.01], [0.07, 0.18, 0.15], N.cyan, { bone: 'chest', glow: 1.2, mirror: true }),
    p('cone', [0.07, 0.16, 0.05], [0.2, 0.33, -0.06], N.plate, { bone: 'chest', rot: [-0.6, 0, -0.9], mirror: true }),
    p('ball', [0.22, 0.22, 0.27], [0, 0.22, 0], N.plate, { bone: 'head' }),
    p('box', [0.17, 0.035, 0.06], [0, 0.24, 0.22], N.mag, { bone: 'head', glow: 1.4 }),
    p('cone', [0.05, 0.2, 0.04], [0, 0.42, -0.14], N.cyan, { bone: 'head', rot: [-1.3, 0, 0], glow: 1 }),
    limb('armL', 0.25, 0.065, N.suit), limb('foreL', 0.22, 0.07, N.plate),
    p('box', [0.012, 0.1, 0.012], [0.07, -0.12, 0], N.cyan, { bone: 'foreL', glow: 1.2, mirror: true }),
    limb('thighL', 0.3, 0.085, N.suit), limb('shinL', 0.28, 0.08, N.plate),
    p('box', [0.012, 0.12, 0.012], [0.08, -0.14, 0.02], N.cyan, { bone: 'shinL', glow: 1.2, mirror: true }),
    p('box', [0.1, 0.06, 0.17], [0, -0.31, 0.05], N.suit, { bone: 'shinL', mirror: true }),
    p('box', [0.105, 0.012, 0.175], [0, -0.36, 0.05], N.cyan, { bone: 'shinL', mirror: true, glow: 1.2 }),
  ],
  halos: [{ at: [0, 1.42, 0.3], color: N.mag, size: 0.8 }],
};

const P = { paper: '#f3ead6', red: '#d9442b', ink: '#26406b' };
export const PAPER_HERO: HeroRecipe = {
  name: 'Fold, a paper courier', key: P.red, rig: RIG, gait: GAIT,
  parts: [
    p('octa', [0.17, 0.16, 0.14], [0, 0.02, 0], P.ink, { bone: 'hips' }),
    p('cone', [0.22, 0.26, 0.18], [0, 0.14, 0], P.paper, { bone: 'chest', rot: [Math.PI, 0, 0] }),
    p('box', [0.18, 0.04, 0.15], [0, 0.32, 0], P.red, { bone: 'chest' }),
    p('cone', [0.2, 0.32, 0.03], [0, -0.05, -0.18], P.red, { bone: 'chest', rot: [-2.6, 0, 0] }),
    p('box', [0.2, 0.2, 0.2], [0, 0.22, 0], P.paper, { bone: 'head', rot: [0.1, 0, 0] }),
    p('box', [0.025, 0.04, 0.01], [0.07, 0.23, 0.21], P.ink, { bone: 'head', mirror: true }),
    p('cone', [0.26, 0.2, 0.26], [0, 0.5, 0], P.red, { bone: 'head', rot: [0, Math.PI / 4, 0] }),
    limb('armL', 0.25, 0.06, P.ink, { kind: 'box' }), limb('foreL', 0.22, 0.06, P.paper, { kind: 'box' }),
    limb('thighL', 0.3, 0.075, P.ink, { kind: 'box' }), limb('shinL', 0.28, 0.07, P.ink, { kind: 'box' }),
    p('cone', [0.07, 0.11, 0.06], [0, -0.31, 0.05], P.red, { bone: 'shinL', rot: [HALF_PI, 0, 0], mirror: true }),
  ],
};
