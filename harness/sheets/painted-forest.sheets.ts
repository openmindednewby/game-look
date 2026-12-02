import { runCycle } from '../../src/bake';
import type { AssetRecipe, Bone, FigurePose, FigureRig, PaintRecipe, ShapeRecipe } from '../../src/bake';
import type { Item, Panel, Sheet, SheetOption, Src } from './sheet-types';

const REF = 'file:///C:/desktopContents/projects/SaaS/.claude/skills/visual-foundation/.ref-cache/raw/';
const SCENE = 'linear-gradient(180deg,#0d2d38 0%,#1c5058 55%,#0b1a1e 100%)';
const LIGHT = '#d9d6cf';
const DARK = '#2a2e32';
const UP_RIGHT: readonly [number, number] = [0.35, 0.94];

function paint(light: string, shadow: string, rim: string, over: Partial<PaintRecipe> = {}): PaintRecipe {
  return { light, shadow, rim, rimDir: UP_RIGHT, rimWidth: 5, rimStrength: 1.4, edgeNoise: 2, grain: { scale: [4, 4], amount: 0.5 }, topLight: 0.3, smooth: 4, ...over };
}
const flat = (c: string): PaintRecipe => paint(c, c, c, { rimStrength: 0, edgeNoise: 0, grain: { scale: [4, 4], amount: 0 }, topLight: 0, smooth: 0 });
const sp = (id: string, width: number, height: number, shape: ShapeRecipe, p: PaintRecipe): Src => ({ sprite: { id, width, height, shape, paint: p } as AssetRecipe });
const glow = (size: number, color: string, core: number, falloff: number, extra: object = {}): Src => ({ glow: { size, color, coreShareOfRadius: core, falloffPower: falloff, ...extra } });
const band = (width: number, height: number, stops: [number, string, number][], noise?: [number, number, number, number]): Src => ({
  band: { width, height, stops: stops.map(([atFromTop, color, alpha]) => ({ atFromTop, color, alpha })), noise: noise ? { scale: [noise[0], noise[1]], amount: noise[2], seed: noise[3] } : undefined },
});
const at = (src: Src, x: number, y: number, w: number, more: Partial<Item> = {}): Item => ({ src, x, y, w, ...more });

function kit(main: Item[], mainLabel: string, mainBg = SCENE): Panel[] {
  const s = 0.48;
  const small = (filter: Item['filter']): Item[] => main.map((it) => ({ ...it, x: 4 + it.x * s, y: 64 + it.y * s, w: it.w === undefined ? undefined : it.w * s, h: it.h === undefined ? undefined : it.h * s, filter: it.add ? it.filter : filter }));
  return [
    { label: mainLabel, x: 0, y: 0, w: 960, h: 400, bg: mainBg, items: main },
    { label: 'Silhouette (shape only)', x: 0, y: 412, w: 470, h: 320, bg: LIGHT, items: small('silhouette').filter((it) => !it.add) },
    { label: 'Value (greyscale)', x: 490, y: 412, w: 470, h: 320, bg: '#333', items: small('grey') },
  ];
}

const HERO_W = 160;
const HERO_H = 256;
const ASPECT = HERO_W / HERO_H;
const BIPED: Bone[] = [
  { id: 'torso', length: 0.2, ra: 0.085, rb: 0.07 },
  { id: 'thighB', parent: 'torso', at: 0, length: 0.14, ra: 0.05, rb: 0.04, angle: 190 },
  { id: 'shinB', parent: 'thighB', length: 0.14, ra: 0.04, rb: 0.028 },
  { id: 'footB', parent: 'shinB', length: 0.05, ra: 0.03, rb: 0.024, angle: -95 },
  { id: 'armB', parent: 'torso', at: 0.85, length: 0.11, ra: 0.03, rb: 0.025, angle: 195 },
  { id: 'foreB', parent: 'armB', length: 0.1, ra: 0.025, rb: 0.02, angle: -30 },
  { id: 'thighA', parent: 'torso', at: 0, length: 0.14, ra: 0.05, rb: 0.04, angle: 170 },
  { id: 'shinA', parent: 'thighA', length: 0.14, ra: 0.04, rb: 0.028 },
  { id: 'footA', parent: 'shinA', length: 0.05, ra: 0.03, rb: 0.024, angle: -95 },
  { id: 'armA', parent: 'torso', at: 0.85, length: 0.11, ra: 0.03, rb: 0.025, angle: 165 },
  { id: 'foreA', parent: 'armA', length: 0.1, ra: 0.025, rb: 0.02, angle: -30 },
];
const GAIT_BONES = { torso: 'torso', thighs: ['thighA', 'thighB'], shins: ['shinA', 'shinB'], arms: ['armA', 'armB'], forearms: ['foreA', 'foreB'] } as const;

interface HeroDef {
  readonly name: string;
  readonly why: string;
  readonly features: Bone[];
  readonly headR: number;
  readonly body: PaintRecipe;
  readonly eye: string;
  readonly glow: string;
  readonly side: FigurePose;
  readonly front: FigurePose;
  readonly gait: { strideDeg: number; kneeDeg: number; armDeg: number; leanDeg: number; bobShareOfHeight: number };
}

const FRONT_LIMBS: FigurePose = { torso: 0, thighA: 163, thighB: 197, footA: 0, footB: 0, armA: 150, armB: 210, foreA: 0, foreB: 0 };
const POSES: [string, FigurePose][] = [
  ['jump', { torso: 5, thighA: 140, thighB: 150, shinA: 85, shinB: 95, armA: -35, armB: 35, foreA: 0, foreB: 0 }],
  ['dash', { torso: 42, thighA: 120, thighB: 225, shinA: 40, shinB: 70, armA: 225, armB: 235 }],
  ['hit', { torso: -28, thighA: 160, thighB: 205, shinA: 25, shinB: 20, armA: 20, armB: -25, foreA: 20, foreB: -20 }],
];

function heroRig(h: HeroDef): FigureRig {
  return { root: [0.5, 0.36], bones: [...BIPED, ...h.features], blobs: [{ bone: 'torso', at: 1, r: h.headR, off: [0, 0.12] }, { bone: 'foreA', at: 1, r: 0.03 }, { bone: 'foreB', at: 1, r: 0.03 }] };
}
const figure = (h: HeroDef, pose: FigurePose, lift = 0, flip = false): Src => sp('hero', HERO_W, HERO_H, { kind: 'figure', rig: heroRig(h), pose, aspect: ASPECT, lift, flip }, h.body);

const EYE_Y = 0.69;
const EYES: [string, ShapeRecipe][] = [
  ['calm', { kind: 'custom', segs: [], blobs: [{ at: [0.42, EYE_Y], r: 0.03 }, { at: [0.58, EYE_Y], r: 0.03 }] }],
  ['squint', { kind: 'custom', segs: [{ a: [0.38, EYE_Y], b: [0.46, EYE_Y + 0.004], ra: 0.013, rb: 0.01 }, { a: [0.54, EYE_Y + 0.004], b: [0.62, EYE_Y], ra: 0.01, rb: 0.013 }], blobs: [] }],
  ['focused', { kind: 'custom', segs: [{ a: [0.37, EYE_Y + 0.02], b: [0.46, EYE_Y - 0.006], ra: 0.018, rb: 0.012 }, { a: [0.54, EYE_Y - 0.006], b: [0.63, EYE_Y + 0.02], ra: 0.012, rb: 0.018 }], blobs: [] }],
  ['surprised', { kind: 'custom', segs: [], blobs: [{ at: [0.42, EYE_Y + 0.005], r: 0.042 }, { at: [0.58, EYE_Y + 0.005], r: 0.042 }, { at: [0.5, 0.625], r: 0.016 }] }],
];
const eyes = (h: HeroDef, k: number): Src => sp('eyes', HERO_W, HERO_H, (EYES[k] as [string, ShapeRecipe])[1], flat(h.eye));
const heroGlow = (h: HeroDef): Src => glow(128, h.glow, 0.05, 2.2);

function heroSheet(h: HeroDef): SheetOption {
  const front = { ...FRONT_LIMBS, ...h.front };
  const views: [Src, Src | null][] = [[figure(h, front), eyes(h, 0)], [figure(h, h.side), null], [figure(h, front), null]];
  const cycle = runCycle(6, h.gait, GAIT_BONES);
  const W = 112;
  const turn: Item[] = views.flatMap(([body, eye], i) => [at(heroGlow(h), 12 + i * 150, 46, 150, { add: true, alpha: 0.55 }), at(body, 30 + i * 150, 40, W), ...(eye ? [at(eye, 30 + i * 150, 40, W)] : [])]);
  return {
    name: h.name,
    why: h.why,
    layers: 2,
    game: [...cycle.map((f) => figure(h, { ...h.side, ...f.pose }, f.lift)), ...POSES.map(([, p]) => figure(h, { ...h.side, ...p })), heroGlow(h)],
    panels: [
      { label: 'Silhouette: front / side / back', x: 0, y: 0, w: 470, h: 236, bg: LIGHT, items: views.map(([b], i) => at(b, 40 + i * 140, 40, W, { filter: 'silhouette' })) },
      { label: 'Turnaround with rim + glow', x: 490, y: 0, w: 470, h: 236, bg: SCENE, items: turn },
      { label: 'Run cycle: 6 frames', x: 0, y: 248, w: 960, h: 228, bg: SCENE, items: cycle.flatMap((f, i) => [at(heroGlow(h), 10 + i * 155, 60, 140, { add: true, alpha: 0.35 }), at(figure(h, { ...h.side, ...f.pose }, f.lift), 30 + i * 155, 40, 110)]) },
      { label: 'Expressions', x: 0, y: 488, w: 470, h: 244, bg: DARK, items: EYES.flatMap(([name], k) => [at(figure(h, front), 8 + k * 115, 40, 105, { crop: [0.12, 0.06, 0.76, 0.42], text: name }), at(eyes(h, k), 8 + k * 115, 40, 105, { crop: [0.12, 0.06, 0.76, 0.42] })]) },
      { label: 'Poses: jump / dash / hit', x: 490, y: 488, w: 470, h: 244, bg: SCENE, items: POSES.map(([name, p], i) => at(figure(h, { ...h.side, ...p }), 30 + i * 145, 34, 112, { text: name })) },
    ],
  };
}

const HEROES: HeroDef[] = [
  {
    name: 'Seedling', why: 'Big round head, two leaf ears, tiny body: the brightest value on screen, warm rim and glow; reads as one cream shape against teal (quality: Ori-style glow hero, own design).',
    headR: 0.19, body: paint('#f6ead0', '#b3946c', '#fff2c0', { outline: '#2a1d14', outlineWidth: 2, rimWidth: 6, grain: { scale: [5, 5], amount: 0.3 } }), eye: '#20150e', glow: '#ffd27a',
    features: [
      { id: 'earB1', parent: 'torso', length: 0.13, ra: 0.016, rb: 0.055, angle: -38 }, { id: 'earB2', parent: 'earB1', length: 0.12, ra: 0.055, rb: 0.004, angle: -12 },
      { id: 'earA1', parent: 'torso', length: 0.13, ra: 0.016, rb: 0.055, angle: -18 }, { id: 'earA2', parent: 'earA1', length: 0.12, ra: 0.055, rb: 0.004, angle: -12 },
    ],
    side: { torso: 8 }, front: { earA1: 28, earA2: 12, earB1: -28, earB2: -12 },
    gait: { strideDeg: 42, kneeDeg: 75, armDeg: 40, leanDeg: 12, bobShareOfHeight: 0.03 },
  },
  {
    name: 'Lantern Courier', why: 'Dark hooded cloak with a long scarf and a lantern glow in the hand: a dark figure with a hot rim and glowing eyes, the scarf shows speed (quality: Hollow Knight silhouette clarity, own design).',
    headR: 0.15, body: paint('#2c4248', '#0a1214', '#ffcf8a', { outline: '#040707', outlineWidth: 2, rimWidth: 7, rimStrength: 1.9 }), eye: '#ffe9a6', glow: '#ffbf66',
    features: [
      { id: 'hood', parent: 'torso', length: 0.13, ra: 0.1, rb: 0.012, angle: -128 },
      { id: 'cloak', parent: 'torso', at: 0.95, length: 0.28, ra: 0.1, rb: 0.17, angle: 196 },
      { id: 'scarfA', parent: 'torso', at: 0.92, length: 0.17, ra: 0.032, rb: 0.026, angle: -98 },
      { id: 'scarfB', parent: 'scarfA', length: 0.15, ra: 0.026, rb: 0.01, angle: 18 },
    ],
    side: { torso: 8 }, front: { hood: 0, cloak: 180, scarfA: 150, scarfB: 10 },
    gait: { strideDeg: 38, kneeDeg: 70, armDeg: 30, leanDeg: 16, bobShareOfHeight: 0.025 },
  },
  {
    name: 'Horned Wisp', why: 'Slim pale spirit with swept horns and a flame-tipped tail: a cool white shape with a cyan glow, the tail trails like a comet (quality: Ori-style light creature, own design).',
    headR: 0.14, body: paint('#d6f3f2', '#5f9aa6', '#ffffff', { outline: '#0b2026', outlineWidth: 2, rimWidth: 6 }), eye: '#0c2a33', glow: '#9ff0ff',
    features: [
      { id: 'hornB1', parent: 'torso', length: 0.13, ra: 0.032, rb: 0.02, angle: -48 }, { id: 'hornB2', parent: 'hornB1', length: 0.11, ra: 0.02, rb: 0.003, angle: -48 },
      { id: 'hornA1', parent: 'torso', length: 0.13, ra: 0.032, rb: 0.02, angle: -30 }, { id: 'hornA2', parent: 'hornA1', length: 0.11, ra: 0.02, rb: 0.003, angle: -48 },
      { id: 'tail1', parent: 'torso', at: 0.05, length: 0.15, ra: 0.03, rb: 0.026, angle: -140 }, { id: 'tail2', parent: 'tail1', length: 0.13, ra: 0.026, rb: 0.05, angle: 62 },
      { id: 'tail3', parent: 'tail2', length: 0.07, ra: 0.05, rb: 0.004, angle: 25 },
    ],
    side: { torso: 8 }, front: { hornA1: 35, hornA2: 40, hornB1: -35, hornB2: -40, tail1: 160, tail2: 30, tail3: 10 },
    gait: { strideDeg: 46, kneeDeg: 80, armDeg: 34, leanDeg: 18, bobShareOfHeight: 0.035 },
  },
];

const TRACK_GREY = 'linear-gradient(180deg,#5d6266,#44494d)';
interface HazardDef { name: string; why: string; low: Src; high: Src; wall: Src; glowColor?: string }

function hazardSheet(d: HazardDef): SheetOption {
  const set: [string, Src, boolean][] = [['low: jump', d.low, false], ['overhead: duck', d.high, true], ['wall: steer', d.wall, false]];
  const g = d.glowColor ? glow(160, d.glowColor, 0.05, 2) : null;
  const studio: Item[] = set.flatMap(([name, s, flipY], i) => [...(g ? [at(g, 30 + i * 320, 60, 260, { add: true, alpha: 0.6 })] : []), at(s, 50 + i * 320, flipY ? 40 : 80, 220, { flipY, text: name })]);
  return {
    name: d.name, why: d.why, layers: g ? 2 : 1,
    game: [d.low, d.high, d.wall, ...(g ? [g] : [])],
    panels: [
      { label: 'Studio: the three hazard types', x: 0, y: 0, w: 960, h: 330, bg: SCENE, items: studio },
      { label: 'Silhouette', x: 0, y: 342, w: 470, h: 190, bg: LIGHT, items: set.map(([, s, flipY], i) => at(s, 20 + i * 150, 40, 130, { flipY, filter: 'silhouette' })) },
      { label: 'Read at speed: phone size, grey, smeared', x: 490, y: 342, w: 470, h: 190, bg: TRACK_GREY, items: set.flatMap(([, s, flipY], i) => [at(s, 20 + i * 150, 50, 56, { flipY, filter: 'grey' }), at(s, 80 + i * 150, 50, 56, { flipY, filter: 'smear' })]) },
      { label: 'Scale against the hero (grey stand-in)', x: 0, y: 544, w: 960, h: 188, bg: SCENE, items: [...set.map(([, s, flipY], i) => at(s, 60 + i * 320, flipY ? 24 : 60, 160, { flipY })), at(figure(HEROES[0] as HeroDef, { torso: 8 }), 230, 40, 80, { filter: 'silhouette', alpha: 0.6 })] },
    ],
  };
}

const RED = paint('#e0505c', '#5a0d18', '#ffb09a', { outline: '#140407', outlineWidth: 3, rimWidth: 6, edgeNoise: 1.5 });
const EMBER = paint('#ffb347', '#7a2e08', '#fff1c9', { outline: '#1a0802', outlineWidth: 3, rimWidth: 7, edgeNoise: 1, grain: { scale: [6, 12], amount: 0.35 } });
const BLIGHT = paint('#43141b', '#0c0305', '#ff4d5e', { outline: '#000000', outlineWidth: 2, rimWidth: 5, rimStrength: 2.2 });
const HAZARDS: HazardDef[] = [
  { name: 'Thorn bramble', why: 'Red thorn fans: the only saturated red in a teal world, spikes point at the player so the threat reads before colour (quality: Hollow Knight hazard clarity).',
    low: sp('thorn-low', 256, 176, { kind: 'fan', seed: 13, spikes: 11, spread: 1.7, width: 0.05, body: 0.2 }, RED),
    high: sp('thorn-high', 256, 176, { kind: 'fan', seed: 14, spikes: 13, spread: 1.2, width: 0.045, body: 0.16 }, RED),
    wall: sp('thorn-wall', 176, 256, { kind: 'fan', seed: 15, spikes: 9, spread: 0.7, width: 0.07, body: 0.22 }, RED) },
  { name: 'Ember crystals', why: 'Few big glowing amber crystals with a hot core glow: fewer, larger shapes, so they read even when smeared at speed (quality: Ratchet-style chunky readable props).',
    low: sp('ember-low', 256, 176, { kind: 'fan', seed: 21, spikes: 5, spread: 1.3, width: 0.11, body: 0.14 }, EMBER),
    high: sp('ember-high', 256, 176, { kind: 'fan', seed: 22, spikes: 6, spread: 1.0, width: 0.1, body: 0.12 }, EMBER),
    wall: sp('ember-wall', 176, 256, { kind: 'fan', seed: 23, spikes: 4, spread: 0.5, width: 0.13, body: 0.2 }, EMBER), glowColor: '#ff9a3c' },
  { name: 'Blight roots', why: 'Near-black curling roots with a hot red rim and a red under-glow: dark value against the lit track, danger told by the red edge (quality: Ori corruption mood, own shapes).',
    low: sp('blight-low', 256, 176, { kind: 'tuft', seed: 31, blades: 9, spread: 2.4, curl: 1.4, width: 0.06 }, BLIGHT),
    high: sp('blight-high', 256, 176, { kind: 'tuft', seed: 32, blades: 11, spread: 1.6, curl: 1.1, width: 0.05 }, BLIGHT),
    wall: sp('blight-wall', 176, 256, { kind: 'tuft', seed: 33, blades: 7, spread: 0.8, curl: 1.6, width: 0.08 }, BLIGHT), glowColor: '#ff2a3a' },
];

const trunk = (id: string, seed: number, w: number, h: number, shape: object, p: PaintRecipe): Src => sp(id, w, h, { kind: 'trunk', seed, lean: 0, bend: 0.1, base: 0.16, tip: 0.035, branches: 2, roots: 2, ...shape } as ShapeRecipe, p);
interface TrunkDef { name: string; why: string; shape: object; near: PaintRecipe; far: PaintRecipe; crown?: PaintRecipe }
const NEAR_WARM = paint('#163a44', '#03080b', '#ffd9a0', { outline: '#010304', outlineWidth: 2.5, edgeNoise: 2.5, grain: { scale: [3, 22], amount: 0.7 }, rimWidth: 6, rimStrength: 1.6, smooth: 6 });
const FAR_TEAL = paint('#2e747a', '#143c45', '#9fe6d8', { rimWidth: 4, rimStrength: 0.45, grain: { scale: [3, 18], amount: 0.45 }, topLight: 0.35, smooth: 5 });
const TRUNKS: TrunkDef[] = [
  { name: 'Old twisted', why: 'Bent trunks with branches and flared roots, warm rim on the lit side; far copies paler and cooler so depth reads in three steps.', shape: { bend: 0.22, branches: 3, roots: 3, base: 0.2 }, near: NEAR_WARM, far: FAR_TEAL },
  { name: 'Tall pillars', why: 'Near-straight mossy columns with root feet: calm vertical rhythm that frames a fast horizontal run, cool white rim.', shape: { lean: 0, bend: 0.04, base: 0.11, tip: 0.07, branches: 0, roots: 4 }, near: paint('#1d4a46', '#040d0c', '#e6fff6', { outline: '#010303', outlineWidth: 2, grain: { scale: [2, 30], amount: 0.8 }, rimWidth: 5, rimStrength: 1.3 }), far: FAR_TEAL },
  { name: 'Leaning giants', why: 'Thick trunks leaning into the path with a crown mass: a heavier, older forest, the lean pulls the eye down the track.', shape: { lean: 0.14, bend: 0.1, base: 0.24, tip: 0.05, branches: 2, roots: 2 }, near: NEAR_WARM, far: FAR_TEAL, crown: paint('#1c5058', '#040d10', '#ffd9a0', { outline: '#010304', outlineWidth: 2, edgeNoise: 9, grain: { scale: [6, 6], amount: 0.75 }, rimWidth: 9, rimStrength: 1.8, smooth: 12 }) },
];
function trunkSheet(d: TrunkDef, k: number): SheetOption {
  const near = [trunk('tn1', 1 + k * 10, 128, 448, d.shape, d.near), trunk('tn2', 2 + k * 10, 128, 448, d.shape, d.near)];
  const far = [trunk('tf1', 4 + k * 10, 96, 320, d.shape, d.far), trunk('tf2', 5 + k * 10, 96, 320, d.shape, d.far)];
  const crown = d.crown ? sp('crown', 256, 192, { kind: 'canopy', seed: 6 + k, lobes: 8, squash: 0.7 }, d.crown) : null;
  const items: Item[] = [
    ...[0, 1, 2, 3, 4, 5].map((i) => at(far[i % 2] as Src, 40 + i * 150, 120, 60, { alpha: 0.6 })),
    ...[0, 1, 2].map((i) => at(far[(i + 1) % 2] as Src, 140 + i * 280, 60, 100)),
    ...(crown ? [at(crown, -40, -30, 300), at(crown, 660, -40, 320, { flipX: true })] : []),
    at(near[0] as Src, 20, 0, 150), at(near[1] as Src, 780, -10, 160, { flipX: true }),
  ];
  return { name: d.name, why: d.why, layers: 1, game: [...near, ...far, ...(crown ? [crown] : [])], panels: kit(items, 'Depth set: far / mid / near') };
}

interface FgDef { name: string; why: string; items: Item[]; game: Src[] }
const FERN = sp('fern', 320, 256, { kind: 'tuft', seed: 12, blades: 9, spread: 2.3, curl: 0.9, width: 0.045 }, paint('#123a36', '#020706', '#e6fff6', { outline: '#010304', outlineWidth: 2, rimWidth: 4, rimStrength: 0.9, grain: { scale: [3, 12], amount: 0.6 } }));
const VINE = sp('vine', 200, 360, { kind: 'tuft', seed: 41, blades: 7, spread: 0.5, curl: 0.25, width: 0.022 }, paint('#174a3c', '#03100b', '#ffd9a0', { outline: '#010403', outlineWidth: 1.5, rimWidth: 3 }));
const LEAF = sp('leaf', 128, 96, { kind: 'canopy', seed: 42, lobes: 5, squash: 0.6 }, paint('#1f5a48', '#04120d', '#ffd9a0', { outline: '#010403', outlineWidth: 1.5, edgeNoise: 6, smooth: 8 }));
const ROCK = sp('rock', 320, 192, { kind: 'canopy', seed: 43, lobes: 5, squash: 0.55 }, paint('#2a3a3c', '#050909', '#ffe2b0', { outline: '#000', outlineWidth: 2.5, edgeNoise: 4, grain: { scale: [10, 6], amount: 0.6 }, rimWidth: 7, smooth: 14 }));
const GRASS = sp('grass', 128, 96, { kind: 'tuft', seed: 44, blades: 9, spread: 1.8, curl: 0.7, width: 0.03 }, paint('#226656', '#06140f', '#ffd9a0', { rimWidth: 3, rimStrength: 1.2, grain: { scale: [2, 10], amount: 0.5 }, topLight: 0.5, smooth: 2 }));
const TRACK_GLOW = band(960, 120, [[0, '#f4e2b5', 0], [0.5, '#f4e2b5', 0.55], [1, '#8fd0c0', 0]]);
const FGS: FgDef[] = [
  { name: 'Fern frame', why: 'Big dark outlined ferns in the bottom corners frame the track and add speed parallax; the centre stays clear.', game: [FERN], items: [at(TRACK_GLOW, 0, 250, 960), at(FERN, -60, 190, 420), at(FERN, 600, 200, 420, { flipX: true }), at(FERN, 140, 290, 200)] },
  { name: 'Hanging vines', why: 'Vines and leaf clusters hang from the top corners: frames from above so the ground stays open for hazards.', game: [VINE, LEAF], items: [at(TRACK_GLOW, 0, 250, 960), at(VINE, 0, 0, 190, { flipY: true }), at(VINE, 120, -40, 150, { flipY: true }), at(VINE, 770, 0, 190, { flipY: true, flipX: true }), at(LEAF, -10, -10, 200), at(LEAF, 780, -20, 200, { flipX: true })] },
  { name: 'Boulders and grass', why: 'Heavy dark rocks with warm rim and grass tufts on the near verge: a grounded frame, few big shapes.', game: [ROCK, GRASS], items: [at(TRACK_GLOW, 0, 250, 960), at(ROCK, -70, 250, 360), at(ROCK, 690, 240, 340, { flipX: true }), at(GRASS, 230, 300, 140), at(GRASS, 600, 300, 140, { flipX: true })] },
];

interface GroundDef { name: string; why: string; items: Item[]; game: Src[] }
const DIRT = band(960, 160, [[0, '#102a2c', 1], [1, '#050c0d', 1]], [40, 10, 0.25, 7]);
const RIBBON = band(960, 90, [[0, '#8fd0c0', 0.9], [0.5, '#f4e2b5', 1], [1, '#8fd0c0', 0.9]], [60, 8, 0.15, 3]);
const STONE = sp('stone', 192, 96, { kind: 'canopy', seed: 51, lobes: 5, squash: 0.45 }, paint('#9fc4bc', '#2e4c4c', '#fff2cc', { outline: '#071012', outlineWidth: 2, edgeNoise: 3, grain: { scale: [8, 5], amount: 0.5 }, smooth: 12 }));
const PLANK = sp('roots', 512, 96, { kind: 'custom', segs: [0, 1, 2, 3].map((i) => ({ a: [0.0, 0.25 + i * 0.16], b: [1.0, 0.3 + ((i * 7) % 3) * 0.12], ra: 0.03, rb: 0.026 })), blobs: [] }, paint('#5a3a26', '#160b05', '#ffcf8a', { outline: '#070302', outlineWidth: 2, grain: { scale: [24, 3], amount: 0.7 }, rimWidth: 4, smooth: 10 }));
const GROUNDS: GroundDef[] = [
  { name: 'Lit ribbon', why: 'A pale glowing path with moss verges: the brightest band in the frame leads the eye to the hazard.', game: [RIBBON, GRASS], items: [at(DIRT, 0, 200, 960), at(RIBBON, 0, 240, 960), ...[0, 1, 2, 3, 4, 5, 6].map((i) => at(GRASS, i * 140, 200, 110)), ...[0, 1, 2, 3, 4, 5, 6].map((i) => at(GRASS, 40 + i * 140, 300, 110, { flipX: true }))] },
  { name: 'Stepping stones', why: 'Pale flat stones laid in a band on dark earth: the track has rhythm and texture, speed reads from the stones passing.', game: [STONE, DIRT], items: [at(DIRT, 0, 200, 960), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => at(STONE, i * 122 - 20, 240 + (i % 2) * 14, 150))] },
  { name: 'Root bridge', why: 'A woven bridge of warm-rimmed roots over a dark drop: the path is a built object, a warmer palette under the hero.', game: [PLANK], items: [at(band(960, 200, [[0, '#0a1a1c', 1], [1, '#000000', 1]]), 0, 200, 960), at(PLANK, 0, 230, 480), at(PLANK, 480, 230, 480)] },
];

interface SkyDef { name: string; why: string; sky: Src; sun: Src; sunAt: [number, number, number]; extra: Item[] }
const CANOPY_FAR = sp('canopy-far', 192, 128, { kind: 'canopy', seed: 8, lobes: 7, squash: 0.7 }, paint('#3c8c8e', '#1c4d56', '#c6f7e6', { rimWidth: 5, rimStrength: 0.4, edgeNoise: 7, smooth: 10 }));
const SKIES: SkyDef[] = [
  { name: 'Teal dusk', why: 'Deep teal top to a warm amber horizon with a low sun: one key light behind the forest so every shape gets a warm rim.', sky: band(960, 400, [[0, '#0b2530', 1], [0.6, '#2f7a7c', 1], [1, '#f3c98b', 1]]), sun: glow(256, '#ffd9a0', 0.08, 2), sunAt: [560, 190, 240], extra: [] },
  { name: 'Moonlit blue', why: 'Night blue with a cold moon and a few stars: quiet, high contrast, hero glow becomes the warmest thing on screen.', sky: band(960, 400, [[0, '#040a16', 1], [0.7, '#14304a', 1], [1, '#2d5d6a', 1]]), sun: glow(192, '#e8f6ff', 0.12, 3), sunAt: [700, 50, 140], extra: [3, 1, 4, 1, 5, 9, 2, 6].map((v, i) => at(glow(16, '#ffffff', 0.1, 2), 60 + i * 110, 20 + v * 14, 10, { add: true })) },
  { name: 'Gold dawn', why: 'Slate top to a hot gold horizon with a rayed sun: the warmest, most hopeful sky, rays give a sense of reaching the light.', sky: band(960, 400, [[0, '#2e3b4a', 1], [0.6, '#c98a5a', 1], [1, '#ffe0a8', 1]]), sun: glow(320, '#fff0c8', 0.06, 2, { rays: { count: 12, sharpness: 18, strength: 0.6 } }), sunAt: [420, 150, 300], extra: [] },
];
function skySheet(d: SkyDef): SheetOption {
  const items: Item[] = [at(d.sky, 0, 0, 960), at(d.sun, d.sunAt[0], d.sunAt[1], d.sunAt[2], { add: true }), ...d.extra, ...[0, 1, 2, 3, 4, 5, 6].map((i) => at(CANOPY_FAR, -40 + i * 150, 290, 200, { alpha: 0.85 }))];
  return { name: d.name, why: d.why, layers: 2, game: [d.sky, d.sun], panels: kit(items, 'Sky with key light and far canopy', '#000') };
}

interface MistDef { name: string; why: string; items: Item[]; game: Src[]; layers: number }
const FAR_T = trunk('tf1', 4, 96, 320, {}, FAR_TEAL);
const FOREST: Item[] = [at(band(960, 400, [[0, '#0b2530', 1], [1, '#163c44', 1]]), 0, 0, 960), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => at(FAR_T, 20 + i * 120, 60 + (i % 3) * 20, 90))];
const GROUND_MIST = band(960, 180, [[0, '#bfeee6', 0], [0.6, '#bfeee6', 0.55], [1, '#bfeee6', 0.2]], [90, 14, 0.6, 5]);
const SHAFT = sp('shaft', 128, 512, { kind: 'custom', segs: [{ a: [0.7, 1], b: [0.3, 0], ra: 0.12, rb: 0.4 }], blobs: [] }, flat('#fff0c8'));
const MOTE = glow(32, '#fff2c0', 0.1, 2);
const MISTS: MistDef[] = [
  { name: 'Ground mist + motes', why: 'Low drifting mist hides the forest floor and floating light motes give the air depth; the trunks stand in it.', game: [GROUND_MIST, MOTE], layers: 2, items: [...FOREST, at(GROUND_MIST, 0, 220, 960), ...[1, 4, 2, 7, 3, 8, 5, 6, 2, 9].map((v, i) => at(MOTE, 40 + i * 92, 60 + v * 22, 12 + (v % 3) * 6, { add: true }))] },
  { name: 'Light shafts', why: 'Soft diagonal shafts from the key light cut through the canopy: the light direction is written into the air.', game: [SHAFT], layers: 1, items: [...FOREST, ...[0, 1, 2, 3].map((i) => at(SHAFT, 120 + i * 210, -60, 140, { add: true, alpha: 0.18 + (i % 2) * 0.08 }))] },
  { name: 'Layered fog', why: 'Three fog bands at three depths: each layer back is paler, so depth reads as steps of value like a stage set.', game: [GROUND_MIST], layers: 1, items: [FOREST[0] as Item, ...[0, 1, 2].flatMap((d) => [...[0, 1, 2, 3, 4, 5].map((i) => at(FAR_T, 30 + i * 160 + d * 50, 40 + d * 60, 70 + d * 30)), at(GROUND_MIST, 0, 80 + d * 70, 960, { alpha: 0.75 - d * 0.15 })])] },
];

const HERO_STAND = (x: number, y: number, w: number): Item => at(figure(HEROES[0] as HeroDef, { torso: 14, thighA: 135, thighB: 215, shinA: 40, shinB: 60, armA: 220, armB: 140 }), x, y, w);
interface FxDef { name: string; why: string; seq: (t: number) => Item[]; game: Src[]; layers: number }
function fxSheet(d: FxDef, label: string): SheetOption {
  const seq = [0, 1, 2, 3].flatMap((t) => d.seq(t).map((it) => ({ ...it, x: it.x * 0.5 + t * 240, y: it.y * 0.5 + 270, w: it.w === undefined ? undefined : it.w * 0.5 })));
  return { name: d.name, why: d.why, layers: d.layers, game: d.game, panels: kit([...d.seq(2), ...seq], label) };
}
const COMET = sp('comet', 512, 64, { kind: 'custom', segs: [{ a: [0.02, 0.5], b: [0.98, 0.5], ra: 0.002, rb: 0.05 }], blobs: [] }, paint('#fff2c0', '#ffbf66', '#ffffff', { rimStrength: 0.4, edgeNoise: 0.5, grain: { scale: [30, 4], amount: 0.3 } }));
const PETAL = sp('petal', 48, 32, { kind: 'canopy', seed: 61, lobes: 3, squash: 0.5 }, paint('#ffd6a8', '#d9825a', '#fff6e6', { rimWidth: 2, edgeNoise: 1, smooth: 4 }));
const WAVE = sp('wave', 512, 96, { kind: 'custom', segs: Array.from({ length: 12 }, (_, i) => ({ a: [i / 12, 0.5 + 0.3 * Math.sin(i * 0.9)], b: [(i + 1) / 12, 0.5 + 0.3 * Math.sin((i + 1) * 0.9)], ra: 0.004 + i * 0.0025, rb: 0.004 + (i + 1) * 0.0025 })), blobs: [] }, paint('#9ff0ff', '#2f8f9a', '#ffffff', { rimStrength: 0.8, edgeNoise: 0.5 }));
const SOFT = glow(128, '#ffd27a', 0.05, 2.2);
const TRAILS: FxDef[] = [
  { name: 'Comet tail', why: 'One tapered light streak with a soft glow: the cheapest, clearest speed read, length grows with speed.', layers: 2, game: [COMET, SOFT], seq: (t) => [at(COMET, 60, 150, 200 + t * 80, { add: true }), at(SOFT, 220 + t * 80, 90, 160, { add: true, alpha: 0.6 }), HERO_STAND(260 + t * 80, 40, 110)] },
  { name: 'Petal wake', why: 'Warm petals peel off behind the hero and drift: speed shown as matter left behind, ties the hero to the forest.', layers: 1, game: [PETAL], seq: (t) => [...[0, 1, 2, 3, 4, 5].map((i) => at(PETAL, 240 + t * 60 - i * 38, 150 + ((i * 37) % 50), 26 - i * 2, { alpha: 1 - i * 0.13 })), HERO_STAND(260 + t * 60, 40, 110)] },
  { name: 'Spirit ribbon', why: 'A cyan ribbon that waves behind the hero like a scarf of light: shows the path just run, reads the line of a dodge.', layers: 1, game: [WAVE], seq: (t) => [at(WAVE, 20 + t * 60, 130, 300, { add: true }), HERO_STAND(280 + t * 60, 40, 110)] },
];
const RING = (s: number): Src => glow(256, '#fff0c8', 0.02, 6, { ring: { at: 0.3 + s * 0.2, width: 0.12, strength: 1 - s * 0.25 } });
const STAR = glow(256, '#ffe0a0', 0.04, 4, { rays: { count: 8, sharpness: 24, strength: 1 } });
const SPLASH = sp('splash', 256, 256, { kind: 'canopy', seed: 71, lobes: 12, squash: 1 }, paint('#ff5a4e', '#5a0d18', '#ffd0b0', { outline: '#140407', outlineWidth: 3, edgeNoise: 14, smooth: 6 }));
const IMPACTS: FxDef[] = [
  { name: 'Ring burst', why: 'An expanding light ring over a white core: the hit point reads in one frame, then clears fast.', layers: 1, game: [RING(0), RING(1), RING(2), RING(3)], seq: (t) => [HERO_STAND(150, 40, 110), at(RING(t), 140, 20, 220 + t * 30, { add: true, alpha: 1 - t * 0.2 })] },
  { name: 'Star flash', why: 'Eight sharp rays: a bolder, comic-book hit that fits big crashes and wins.', layers: 1, game: [STAR], seq: (t) => [HERO_STAND(150, 40, 110), at(STAR, 150 - t * 15, 40 - t * 15, 200 + t * 30, { add: true, alpha: 1 - t * 0.22 })] },
  { name: 'Ink splash', why: 'A red-edged splat: a painted, physical crash mark that matches the hazard colour.', layers: 1, game: [SPLASH], seq: (t) => [HERO_STAND(150, 40, 110), at(SPLASH, 130 - t * 10, 30 - t * 10, 150 + t * 25, { alpha: 1 - t * 0.2 })] },
];
const ORB = glow(128, '#fff2c0', 0.18, 2.5, { ring: { at: 0.6, width: 0.08, strength: 0.6 } });
const SEED = sp('seed', 96, 128, { kind: 'fan', seed: 81, spikes: 3, spread: 0.6, width: 0.12, body: 0.12 }, paint('#ffd27a', '#8a5a12', '#fffbe6', { outline: '#2a1a04', outlineWidth: 2, rimWidth: 5 }));
const RUNE = sp('rune', 96, 96, { kind: 'custom', segs: [{ a: [0.5, 0.08], b: [0.5, 0.92], ra: 0.05, rb: 0.05 }, { a: [0.15, 0.5], b: [0.85, 0.5], ra: 0.05, rb: 0.05 }], blobs: [{ at: [0.5, 0.5], r: 0.2 }] }, paint('#9ff0ff', '#1d6a74', '#ffffff', { outline: '#062228', outlineWidth: 2 }));
const PICK_GLOW = glow(128, '#ffd27a', 0.05, 2);
const PICKUPS: FxDef[] = [
  { name: 'Spirit orb', why: 'A small bright orb with a halo ring: pure light, the same family as the hero glow, reads as good at any size.', layers: 1, game: [ORB], seq: (t) => [at(ORB, 200 - t * 10, 80 - t * 10, 100 + t * 20 * (t > 1 ? 2 : 0.5), { add: true, alpha: t === 3 ? 0.4 : 1 })] },
  { name: 'Seed crystal', why: 'A gold three-point crystal with a warm glow: a collectible object with a shape, ties into a seed or growth theme.', layers: 2, game: [SEED, PICK_GLOW], seq: (t) => [at(PICK_GLOW, 170, 60, 160, { add: true, alpha: 0.7 - t * 0.1 }), at(SEED, 210, 70 - t * 12, 80)] },
  { name: 'Leaf rune', why: 'A cyan cross rune: a cooler, more magical pickup that never confuses with warm hazards.', layers: 2, game: [RUNE, PICK_GLOW], seq: (t) => [at(glow(128, '#9ff0ff', 0.05, 2), 170, 60, 160, { add: true, alpha: 0.7 }), at(RUNE, 210, 80, 80 + t * 6)] },
];

interface PaletteDef { name: string; why: string; roles: [string, string][]; script: [string, string, string][] }
const PALETTES: PaletteDef[] = [
  { name: 'Teal + amber', why: 'Cool teal world, one warm amber key light, red only for danger: the current Painted Glow logic made strict.', roles: [['sky', '#0d2d38'], ['far', '#3c8c8e'], ['mid', '#1c5058'], ['near', '#040d10'], ['track', '#f4e2b5'], ['hero', '#fff1c4'], ['hazard', '#d84a56'], ['pickup', '#ffd27a']], script: [['#0b2530', '#2f7a7c', '#f3c98b'], ['#081c24', '#1c5058', '#9fe6d8'], ['#10202a', '#5a6a5a', '#ffb070'], ['#02060a', '#14304a', '#ffe0a8']] },
  { name: 'Moss + rose', why: 'Green forest, cream light, rose danger, ice-blue pickups: softer and more natural, still one warm key.', roles: [['sky', '#14261c'], ['far', '#5d8a5a'], ['mid', '#2b4a30'], ['near', '#070f09'], ['track', '#e9e0c2'], ['hero', '#fff6e0'], ['hazard', '#ff5a4e'], ['pickup', '#9ff0ff']], script: [['#14261c', '#5d8a5a', '#e9e0c2'], ['#0c1a12', '#2b4a30', '#c8e6a0'], ['#1a1a10', '#7a6a3a', '#ffcf8a'], ['#05080a', '#1c2a3a', '#e8f6ff']] },
  { name: 'Night blue + ember', why: 'Deep blue night, ice-white track, ember-orange hazards: the highest contrast, the hero glow is the only warm light.', roles: [['sky', '#050b18'], ['far', '#2d5d6a'], ['mid', '#14304a'], ['near', '#02040a'], ['track', '#cfe6ee'], ['hero', '#e8fbff'], ['hazard', '#ff7a2e'], ['pickup', '#ffe07a']], script: [['#050b18', '#14304a', '#2d5d6a'], ['#02040a', '#1a2a4a', '#cfe6ee'], ['#0a0a14', '#3a2a3a', '#ff7a2e'], ['#0a1a2a', '#3a6a8a', '#ffe0a8']] },
];
function paletteSheet(d: PaletteDef): SheetOption {
  const sw = (filter?: Item['filter']): Item[] => d.roles.map(([role, c], i) => at({ fill: c, w: 100, h: 110 }, 12 + i * 117, 40, 100, { h: 110, filter, text: filter ? undefined : `${role} ${c}` }));
  const script = d.script.map((s, i) => at(band(220, 260, [[0, s[0], 1], [0.65, s[1], 1], [1, s[2], 1]]), 12 + i * 236, 40, 220, { text: ['level 1 dusk', 'level 2 deep', 'level 3 burn', 'finale dawn'][i] }));
  return {
    name: d.name, why: d.why, layers: 0, game: [],
    panels: [
      { label: 'Role colours', x: 0, y: 0, w: 960, h: 180, bg: DARK, items: sw() },
      { label: 'Value of each role (greyscale): hero and track lightest, near darkest', x: 0, y: 192, w: 960, h: 180, bg: DARK, items: sw('grey') },
      { label: 'Colour script: one mood per level', x: 0, y: 384, w: 960, h: 348, bg: DARK, items: script },
    ],
  };
}

const ref = (file: string, note: string): { file: string; note: string } => ({ file: REF + file, note });
const ASK = (what: string): string => `Which ${what} should we build on? (compare with the reference qualities on the left)`;
export const SHEETS: Sheet[] = [
  { id: 'hero', element: 'Hero character', question: ASK('hero character'), quality: 'Take: one clear silhouette, the hero as the brightest value, rim light and glow, a readable run. Never their character.', refs: [ref('ori-bf-0.jpg', 'Ori and the Blind Forest'), ref('hollow-knight-1.jpg', 'Hollow Knight')], options: HEROES.map(heroSheet) },
  { id: 'hazards', element: 'Hazards (low, overhead, wall)', question: ASK('hazard family'), quality: 'Take: danger told by shape first (spikes, points), one danger colour, readable at speed and small.', refs: [ref('hollow-knight-3.jpg', 'Hollow Knight'), ref('ratchet-rift-1.jpg', 'Ratchet & Clank: Rift Apart')], options: HAZARDS.map(hazardSheet) },
  { id: 'trunks', element: 'Environment: trunks', question: ASK('tree trunk set'), quality: 'Take: depth in three value steps, near shapes dark with a lit rim, far shapes paler and cooler.', refs: [ref('ori-wotw-0.jpg', 'Ori and the Will of the Wisps'), ref('hollow-knight-0.jpg', 'Hollow Knight')], options: TRUNKS.map(trunkSheet) },
  { id: 'foreground', element: 'Environment: foreground frame', question: ASK('foreground frame'), quality: 'Take: dark near-camera shapes that frame the play space and sell speed, never covering it.', refs: [ref('ori-wotw-1.jpg', 'Ori and the Will of the Wisps'), ref('ori-bf-2.jpg', 'Ori and the Blind Forest')], options: FGS.map((d) => ({ name: d.name, why: d.why, layers: 1, game: d.game, panels: kit(d.items, 'Frame at game scale (track in the middle)') })) },
  { id: 'ground', element: 'Environment: ground / track', question: ASK('track surface'), quality: 'Take: the path as the leading line, the most readable band on screen.', refs: [ref('ori-bf-3.jpg', 'Ori and the Blind Forest'), ref('ratchet-rift-0.jpg', 'Ratchet & Clank: Rift Apart')], options: GROUNDS.map((d) => ({ name: d.name, why: d.why, layers: d.game.length, game: d.game, panels: kit(d.items, 'Track strip (repeats)') })) },
  { id: 'sky', element: 'Environment: sky', question: ASK('sky and key light'), quality: 'Take: one key light that sets the rim colour of everything, a sky that is a gradient of mood.', refs: [ref('ori-wotw-2.jpg', 'Ori and the Will of the Wisps'), ref('ori-bf-1.jpg', 'Ori and the Blind Forest')], options: SKIES.map(skySheet) },
  { id: 'mist', element: 'Environment: mist and air', question: ASK('mist / air layer'), quality: 'Take: atmosphere as layers of value, light you can see in the air.', refs: [ref('ori-wotw-3.jpg', 'Ori and the Will of the Wisps'), ref('hollow-knight-2.jpg', 'Hollow Knight')], options: MISTS.map((d) => ({ name: d.name, why: d.why, layers: d.layers, game: d.game, panels: kit(d.items, 'Over the far forest') })) },
  { id: 'trail', element: 'VFX: speed trail', question: ASK('speed trail'), quality: 'Take: particles and light that react to the player, speed you can feel.', refs: [ref('ori-bf-4.jpg', 'Ori and the Blind Forest'), ref('ratchet-rift-2.jpg', 'Ratchet & Clank: Rift Apart')], options: TRAILS.map((d) => fxSheet(d, 'Trail on the hero; below: 4 frames')) },
  { id: 'impact', element: 'VFX: impact', question: ASK('impact effect'), quality: 'Take: a hit that reads in one frame and clears fast.', refs: [ref('ratchet-rift-3.jpg', 'Ratchet & Clank: Rift Apart'), ref('hollow-knight-4.jpg', 'Hollow Knight')], options: IMPACTS.map((d) => fxSheet(d, 'Impact on the hero; below: 4 frames')) },
  { id: 'pickup', element: 'VFX: pickup', question: ASK('pickup'), quality: 'Take: collect juice (the bolt-pickup feeling), good things glow.', refs: [ref('ratchet-rift-4.jpg', 'Ratchet & Clank: Rift Apart'), ref('ori-wotw-4.jpg', 'Ori and the Will of the Wisps')], options: PICKUPS.map((d) => fxSheet(d, 'Pickup idle; below: 4 frames to collected')) },
  { id: 'palette', element: 'Palette and value script', question: ASK('palette and colour script'), quality: 'Take: a limited palette per area, an emotional colour script across levels.', refs: [ref('ori-wotw-0.jpg', 'Ori and the Will of the Wisps'), ref('hollow-knight-0.jpg', 'Hollow Knight')], options: PALETTES.map(paletteSheet) },
];
