import type { HazardRecipe, PartRecipe, PropRecipe, StyleRecipe } from '../../src';
import { GLOW_HERO, INK_HERO, NEON_HERO, p, PAPER_HERO, TOY_HERO } from './heroes';

const HALF_PI = Math.PI / 2;
const ring = (n: number, from: number, to: number, f: (a: number, i: number) => PartRecipe): PartRecipe[] =>
  Array.from({ length: n }, (_, i) => f(from + ((to - from) * i) / Math.max(1, n - 1), i));
const row = (n: number, span: number, f: (x: number, i: number) => PartRecipe): PartRecipe[] =>
  Array.from({ length: n }, (_, i) => f(-span / 2 + (span * i) / (n - 1), i));
const posts = (color: string, h: number, x = 1.7): PartRecipe => p('box', [0.12, h, 0.12], [x, h, 0], color, { mirror: true });
const prop = (name: string, parts: PartRecipe[], halos?: PropRecipe['halos']): PropRecipe => ({ name, parts, halos });

const TOY_HAZ: [HazardRecipe, HazardRecipe] = [
  { name: 'Spiked roller', danger: '#e8343a', parts: [
    p('cylinder', [0.62, 1.25, 0.62], [0, 0.7, 0], '#e8343a', { rot: [0, 0, HALF_PI] }),
    ...[-0.75, 0, 0.75].flatMap((x) => ring(8, 0, (Math.PI * 7) / 4, (a) => p('cone', [0.11, 0.2, 0.11], [x, 0.7 + Math.cos(a) * 0.72, Math.sin(a) * 0.72], '#e8eef5', { rot: [a, 0, 0] }))),
    p('cylinder', [0.07, 1.75, 0.07], [0, 0.7, 0], '#5d6b82', { rot: [0, 0, HALF_PI] }), posts('#5d6b82', 0.45, 1.75),
  ] },
  { name: 'Hammer gate', danger: '#e8343a', parts: [
    posts('#5d6b82', 1.4, 1.6), p('box', [1.8, 0.15, 0.2], [0, 2.75, 0], '#5d6b82'), p('cylinder', [0.05, 0.75, 0.05], [0, 1.95, 0], '#8a96aa'),
    p('box', [0.9, 0.35, 0.4], [0, 1.0, 0], '#e8343a'), p('box', [0.1, 0.36, 0.41], [0.3, 1.0, 0], '#ffc928', { mirror: true }),
  ] },
];

const GLOW_HAZ: [HazardRecipe, HazardRecipe] = [
  { name: 'Thorn arch', danger: '#ff3d6e', parts: [
    p('torus', [1.75, 1.75, 1.4], [0, 0, 0], '#2a0f24'),
    ...ring(9, 0.25, Math.PI - 0.25, (a) => p('cone', [0.1, 0.32, 0.1], [Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0], '#ff3d6e', { rot: [0, 0, a + HALF_PI], glow: 0.8 })),
  ], halos: [{ at: [0, 1.4, 0.2], color: '#ff3d6e', size: 2.2 }] },
  { name: 'Spore pod', danger: '#ff3d6e', parts: [
    p('cylinder', [0.07, 0.45, 0.07], [0, 0.45, 0], '#1d0a18'), p('ball', [0.45, 0.4, 0.45], [0, 1.1, 0], '#3a0d2a'),
    ...ring(7, 0, (Math.PI * 12) / 7, (a) => p('cone', [0.08, 0.3, 0.08], [Math.cos(a) * 0.48, 1.1, Math.sin(a) * 0.48], '#ff3d6e', { rot: [Math.sin(a) * HALF_PI, 0, -Math.cos(a) * HALF_PI], glow: 1 })),
  ], halos: [{ at: [0, 1.1, 0], color: '#ff3d6e', size: 2.4 }] },
];

const INK_HAZ: [HazardRecipe, HazardRecipe] = [
  { name: 'Bone spikes', danger: '#e9e4d8', parts: [
    p('box', [1.9, 0.05, 0.3], [0, 0.04, 0], '#10131c'),
    ...row(9, 3.2, (x, i) => p('cone', [0.13, 0.3 + 0.14 * ((i * 7) % 3), 0.13], [x, 0.3 + 0.14 * ((i * 7) % 3), 0], '#e9e4d8')),
  ] },
  { name: 'Pendulum blade', danger: '#d6dbe3', parts: [
    posts('#10131c', 1.6), p('box', [1.9, 0.1, 0.12], [0, 3.2, 0], '#10131c'),
    p('cylinder', [0.03, 0.9, 0.03], [0.32, 2.35, 0], '#3a4050', { rot: [0, 0, 0.35] }),
    p('ball', [0.62, 0.62, 0.05], [0.62, 1.45, 0], '#d6dbe3'), p('ball', [0.66, 0.2, 0.06], [0.62, 0.95, 0], '#c8363a', { glow: 0.3 }),
  ] },
];

const NEON_HAZ: [HazardRecipe, HazardRecipe] = [
  { name: 'Laser fence', danger: '#ff2040', parts: [
    posts('#1a1f36', 0.9), p('box', [0.16, 0.05, 0.16], [1.7, 1.85, 0], '#00e8ff', { glow: 1.5, mirror: true }),
    ...[0.35, 0.8, 1.25].map((y) => p('box', [1.7, 0.025, 0.025], [0, y, 0], '#ff2040', { glow: 2.2 })),
  ], halos: [{ at: [0, 0.8, 0], color: '#ff2040', size: 3.2 }] },
  { name: 'Pulse mine', danger: '#ff2040', parts: [
    p('cylinder', [0.5, 0.08, 0.5], [0, 0.08, 0], '#1a1f36'), p('octa', [0.45, 0.55, 0.45], [0, 0.7, 0], '#ff2040', { glow: 0.7 }),
    p('torus', [0.85, 0.85, 0.85], [0, 0.7, 0], '#00e8ff', { rot: [HALF_PI, 0, 0], glow: 1.2 }),
  ], halos: [{ at: [0, 0.7, 0], color: '#ff2040', size: 2.4 }] },
];

const PAPER_HAZ: [HazardRecipe, HazardRecipe] = [
  { name: 'Scissor gate', danger: '#d9442b', parts: [
    posts('#26406b', 0.9), p('box', [0.13, 1.4, 0.04], [0, 1.2, 0], '#b8c2cc', { rot: [0, 0, 0.62], mirror: true }),
    p('ball', [0.12, 0.12, 0.08], [0, 1.2, 0.05], '#d9442b'), p('torus', [0.28, 0.28, 0.28], [1.05, 0.25, 0], '#d9442b', { mirror: true }),
  ] },
  { name: 'Fold spikes', danger: '#d9442b', parts: [
    ...row(7, 3.0, (x) => p('cone', [0.24, 0.42, 0.24], [x, 0.42, 0], '#d9442b', { rot: [0, Math.PI / 4, 0] })),
  ] },
];

export const STYLES: readonly StyleRecipe[] = [
  {
    id: 'toybox', name: 'Toybox Heroics', exposure: 1.1, hero: TOY_HERO, hazards: TOY_HAZ,
    shade: { bands: 3, wrap: 0.3, rim: { color: '#fff2d0', power: 3, strength: 0.55 }, spec: 60, flat: false, outline: { color: '#141019', width: 0.018 }, glowBoost: 1.2, shadowTint: '#7a6cc0' },
    env: {
      sky: { zenith: '#2f86e0', horizon: '#ffe0b0', ground: '#7a5a48', sunDir: [0.4, 0.35, -1], sunColor: '#fff2c0', sunSize: 0.03 },
      fog: { color: '#f3d2aa', near: 40, far: 300 }, key: { dir: [0.5, 0.8, 0.5], color: '#fff1d8', intensity: 1 }, ambient: { sky: '#5a78a8', ground: '#6a4a3a' },
      track: { width: 3.6, edge: 0.35, colors: ['#efe2c4', '#e2d1ac'], edgeColor: '#ff7a2a', edgeGlow: 0.4, bend: 4 }, ground: ['#d48a52', '#b86a3e'], hills: 6,
      props: [
        { prop: prop('Bulb tree', [p('cylinder', [0.18, 1.2, 0.18], [0, 1.2, 0], '#8a5a3c'), p('ball', [1.3, 1.1, 1.3], [0, 3.0, 0], '#2fc4a0'), p('ball', [0.8, 0.7, 0.8], [0.6, 2.5, 0.3], '#27a98a')]), count: 40, spread: [2, 14], scale: [0.8, 1.5] },
        { prop: prop('Mesa rock', [p('box', [1.2, 1.6, 1.0], [0, 0.8, 0], '#d9824e', { rot: [0, 0.3, 0] }), p('box', [0.8, 0.5, 0.7], [0.4, 1.9, 0.2], '#e89a62'), p('ball', [0.6, 0.5, 0.6], [-0.6, 0.4, 0.5], '#c06a3e')]), count: 30, spread: [4, 30], scale: [1, 3] },
        { prop: prop('Far spire', [p('cone', [2.5, 6, 2.5], [0, 6, 0], '#b56a5a')]), count: 24, spread: [30, 90], scale: [1, 2.5] },
        { prop: prop('Crystal', [p('octa', [0.25, 0.6, 0.25], [0, 0.5, 0], '#6ff0ff', { glow: 0.8 })]), count: 30, spread: [1, 6], scale: [0.6, 1.4] },
      ],
      motes: { color: '#fff6d8', count: 120, size: 0.08 },
    },
    fx: { additive: true, trail: { from: '#ffd25a', to: '#ff5a2a', width: 0.5, length: 6 }, burst: { colors: ['#ffd25a', '#ffffff', '#38e0d0'], count: 60, radius: 1.6, size: 0.22 } },
  },
  {
    id: 'glow', name: 'Painted Glow', exposure: 1.2, hero: GLOW_HERO, hazards: GLOW_HAZ,
    shade: { bands: 0, wrap: 0.6, rim: { color: '#9ff0ff', power: 2.2, strength: 1.1 }, spec: 0, flat: false, outline: null, glowBoost: 1.6, shadowTint: '#5a7ad0' },
    env: {
      sky: { zenith: '#041018', horizon: '#2b6f86', ground: '#030a0c', sunDir: [0, 0.12, -1], sunColor: '#cff6ff', sunSize: 0.05 },
      fog: { color: '#0f3442', near: 6, far: 110 }, key: { dir: [-0.3, 0.6, -0.8], color: '#a8e8ff', intensity: 1.3 }, ambient: { sky: '#16404c', ground: '#06100f' },
      track: { width: 3.2, edge: 0.25, colors: ['#28484a', '#2f5254'], edgeColor: '#9ff0ff', edgeGlow: 1, bend: 3 }, ground: ['#0b1e1c', '#123230'], hills: 5,
      props: [
        { prop: prop('Trunk', [p('capsule', [0.45, 6.5, 0.45], [0, 6, 0], '#0b1d22'), p('cone', [0.25, 0.5, 0.25], [0.4, 0.3, 0], '#0b1d22', { rot: [0, 0, -0.6], mirror: true })]), count: 50, spread: [2, 16], scale: [0.8, 1.6] },
        { prop: prop('Glow cap', [p('cylinder', [0.05, 0.3, 0.05], [0, 0.3, 0], '#cfe8e8'), p('ball', [0.28, 0.12, 0.28], [0, 0.62, 0], '#7fffd4', { glow: 1 })]), count: 60, spread: [0.6, 6], scale: [0.6, 1.6] },
        { prop: prop('Fern', [-0.6, 0, 0.6].map((r) => p('cone', [0.12, 0.6, 0.05], [0, 0.5, 0], '#123a30', { rot: [0.5, r * 2, r] }))), count: 50, spread: [0.8, 10], scale: [0.8, 1.6] },
        { prop: prop('Far trunk', [p('cylinder', [1.2, 10, 1.2], [0, 10, 0], '#1a4250')]), count: 40, spread: [20, 70], scale: [1, 1.8] },
      ],
      motes: { color: '#bff8ff', count: 400, size: 0.12 },
    },
    fx: { additive: true, trail: { from: '#ffffff', to: '#5fd8ff', width: 0.7, length: 8 }, burst: { colors: ['#ffffff', '#9ff0ff', '#7fffd4'], count: 90, radius: 2, size: 0.25 } },
  },
  {
    id: 'ink', name: 'Ink and Lantern', exposure: 1.1, hero: INK_HERO, hazards: INK_HAZ,
    shade: { bands: 2, wrap: 0, rim: { color: '#d6e4ff', power: 2.5, strength: 0.9 }, spec: 0, flat: false, outline: { color: '#000000', width: 0.025 }, glowBoost: 2, shadowTint: '#3a4a70' },
    env: {
      sky: { zenith: '#070a12', horizon: '#56688a', ground: '#05070a', sunDir: [0, 0.2, -1], sunColor: '#dfe8ff', sunSize: 0.02 },
      fog: { color: '#3a4766', near: 6, far: 90 }, key: { dir: [-0.2, 0.7, -0.7], color: '#cfdcff', intensity: 1 }, ambient: { sky: '#1c2436', ground: '#07090e' },
      track: { width: 3.4, edge: 0.2, colors: ['#262d3c', '#2d3546'], edgeColor: '#8fa3c8', edgeGlow: 0.3, bend: 2 }, ground: ['#10141e', '#171c28'], hills: 8,
      props: [
        { prop: prop('Stalagmite', [p('cone', [0.5, 1.6, 0.5], [0, 1.6, 0], '#1a2030'), p('cone', [0.3, 0.8, 0.3], [0.5, 0.8, 0.2], '#1a2030')]), count: 50, spread: [1.5, 14], scale: [0.8, 2] },
        { prop: prop('Arch', [p('torus', [3, 3, 2.5], [0, 0, 0], '#151a26')]), count: 14, spread: [6, 20], scale: [1, 2] },
        { prop: prop('Far pillar', [p('cylinder', [1.4, 9, 1.4], [0, 9, 0], '#4a5878')]), count: 30, spread: [22, 70], scale: [1, 2] },
        { prop: prop('Lamp post', [p('cylinder', [0.04, 1.1, 0.04], [0, 1.1, 0], '#10131c'), p('ball', [0.12, 0.12, 0.12], [0, 2.25, 0], '#ffcf6a', { glow: 1.5 })]), count: 12, spread: [0.5, 1], scale: [1, 1] },
      ],
      motes: { color: '#d8e6ff', count: 200, size: 0.07 },
    },
    fx: { additive: true, trail: { from: '#d6e4ff', to: '#2a3550', width: 0.5, length: 5 }, burst: { colors: ['#ffffff', '#d6e4ff', '#ffcf6a'], count: 50, radius: 1.4, size: 0.2 } },
  },
  {
    id: 'neon', name: 'Neon Velocity', exposure: 1.2, hero: NEON_HERO, hazards: NEON_HAZ,
    shade: { bands: 0, wrap: 0.2, rim: { color: '#00e8ff', power: 3, strength: 1.2 }, spec: 80, flat: false, outline: { color: '#00e8ff', width: 0.01 }, glowBoost: 2.2, shadowTint: '#3a1060' },
    env: {
      sky: { zenith: '#04010e', horizon: '#7a1470', ground: '#020108', sunDir: [0, 0.08, -1], sunColor: '#ff4fd8', sunSize: 0.12 },
      fog: { color: '#2a0a3a', near: 15, far: 200 }, key: { dir: [0.2, 0.5, -0.8], color: '#9a7cff', intensity: 0.8 }, ambient: { sky: '#1a1030', ground: '#05030a' },
      track: { width: 4, edge: 0.3, colors: ['#0b0e1a', '#12162a'], edgeColor: '#00e8ff', edgeGlow: 1.6, bend: 5 }, ground: ['#05060e', '#0a0c18'], hills: 2,
      props: [
        { prop: prop('Tower', [p('box', [2, 8, 2], [0, 8, 0], '#0d1126'), p('box', [0.04, 8, 0.02], [1.0, 8, 2.02], '#00e8ff', { glow: 1.5, mirror: true }), p('box', [1.6, 0.04, 0.02], [0, 12, 2.02], '#ff2bd6', { glow: 1.5 })]), count: 50, spread: [8, 60], scale: [0.8, 2.5] },
        { prop: prop('Pylon', [p('box', [0.1, 1.6, 0.1], [0, 1.6, 0], '#1a1f36'), p('box', [0.4, 0.06, 0.06], [0, 3.25, 0], '#ff2bd6', { glow: 1.6 })]), count: 40, spread: [0.6, 1.2], scale: [1, 1] },
      ],
      motes: { color: '#00e8ff', count: 300, size: 0.06 },
    },
    fx: { additive: true, trail: { from: '#00e8ff', to: '#ff2bd6', width: 0.4, length: 10 }, burst: { colors: ['#00e8ff', '#ff2bd6', '#ffffff'], count: 80, radius: 1.8, size: 0.18 } },
  },
  {
    id: 'paper', name: 'Folded Paper', exposure: 1.05, hero: PAPER_HERO, hazards: PAPER_HAZ,
    shade: { bands: 2, wrap: 0.5, rim: { color: '#fffaf0', power: 3, strength: 0.3 }, spec: 0, flat: true, outline: { color: '#26406b', width: 0.012 }, glowBoost: 1, shadowTint: '#b9a6d8', seg: 3 },
    env: {
      sky: { zenith: '#8fcbe6', horizon: '#fff0d6', ground: '#e6d6b8', sunDir: [0.5, 0.5, -1], sunColor: '#fff8e0', sunSize: 0.04 },
      fog: { color: '#f4e6cc', near: 30, far: 220 }, key: { dir: [0.6, 0.7, 0.4], color: '#fff6e6', intensity: 1.1 }, ambient: { sky: '#9ab8d0', ground: '#c8b090' },
      track: { width: 3.4, edge: 0.3, colors: ['#f3ead6', '#e8dcc2'], edgeColor: '#d9442b', edgeGlow: 0.2, bend: 3 }, ground: ['#9cc27a', '#86b06a'], hills: 5,
      props: [
        { prop: prop('Pine', [p('cone', [0.9, 1.4, 0.9], [0, 1.6, 0], '#5fa06a', { seg: 2 }), p('cone', [0.7, 1.0, 0.7], [0, 2.6, 0], '#74b67c', { seg: 2 }), p('box', [0.1, 0.3, 0.1], [0, 0.3, 0], '#8a6a4a')]), count: 60, spread: [1.5, 16], scale: [0.8, 1.8] },
        { prop: prop('Fold hill', [p('octa', [4, 2, 3], [0, 0, 0], '#e9c98f')]), count: 30, spread: [10, 50], scale: [1, 3] },
        { prop: prop('Cloud', [p('ball', [3, 1.2, 1.8], [0, 12, 0], '#ffffff'), p('ball', [2, 1, 1.5], [2, 12.3, 0], '#ffffff')]), count: 20, spread: [10, 60], scale: [1, 2] },
        { prop: prop('House', [p('box', [0.6, 0.6, 0.6], [0, 0.6, 0], '#f3ead6'), p('cone', [0.75, 0.45, 0.75], [0, 1.6, 0], '#d9442b', { seg: 2, rot: [0, Math.PI / 4, 0] })]), count: 16, spread: [3, 14], scale: [0.8, 1.2] },
      ],
      motes: { color: '#ffffff', count: 60, size: 0.1 },
    },
    fx: { additive: false, trail: { from: '#d9442b', to: '#f3ead6', width: 0.45, length: 5 }, burst: { colors: ['#d9442b', '#26406b', '#f3ead6'], count: 40, radius: 1.4, size: 0.22 } },
  },
];

export const REF = 'file:///C:/desktopContents/projects/SaaS/.claude/skills/visual-foundation/.ref-cache/raw/';
export const REFS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  toybox: [['ratchet-rift-0.jpg', 'Ratchet & Clank: Rift Apart'], ['ratchet-rift-1.jpg', 'Ratchet & Clank: Rift Apart']],
  glow: [['ori-wotw-0.jpg', 'Ori and the Will of the Wisps'], ['ori-bf-0.jpg', 'Ori and the Blind Forest']],
  ink: [['hollow-knight-0.jpg', 'Hollow Knight'], ['hollow-knight-1.jpg', 'Hollow Knight']],
  neon: [['ratchet-rift-2.jpg', 'Rift Apart (closest cached still; no SpeedX / Jak X still cached)'], ['ratchet-rift-3.jpg', 'Ratchet & Clank: Rift Apart']],
  paper: [['isaac-0.jpg', 'The Binding of Isaac (flat, readable shapes)'], ['ori-wotw-2.jpg', 'Ori WotW (colour mood only)']],
};
export const QUALITY: Readonly<Record<string, string>> = {
  toybox: 'Take: chunky readable shapes, rich saturated colour, toon light with a hard gloss, big hands and feet. Never their characters.',
  glow: 'Take: the hero as the brightest light, backlit rims, air full of particles, depth by value layers.',
  ink: 'Take: silhouette clarity, a dark figure with one pale face, cold layered fog, one warm light.',
  neon: 'Take: speed by light: edge-lit track, streaks, one hot accent colour per role on black.',
  paper: 'Take: flat facets and paper colour, a hand-made diorama; original direction, no single source.',
};
