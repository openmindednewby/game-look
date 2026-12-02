import type { LookRecipe } from '../src';

export const DUSK_RIBBON: LookRecipe = {
  id: 'dusk-ribbon',
  sky: {
    zenith: '#1b2a47', horizon: '#ef9d68', ground: '#3a2a2a', sunColor: '#ffd49a', sunDir: [-0.22, 0.045, -1],
    sunSize: 0.035, sunIntensity: 6, glowPower: 10, glowStrength: 1.4, horizonSharpness: 0.45,
  },
  fog: { color: '#c7866a', near: 30, far: 520 },
  light: {
    key: '#ffcf9c', keyIntensity: 1.6, keyDir: [-0.25, 0.25, -1], hemiSky: '#6b7fa8', hemiGround: '#3a2422',
    hemiIntensity: 0.9, rim: { color: '#ffb27a', intensity: 1.2, dir: [0.3, 0.4, -1] }, shadows: false,
  },
  ribbon: {
    core: '#f0c9a0', edge: '#ff9f68', edgeAlt: '#ff9f68', edgeWidth: 0.07, edgePeriod: 4,
    dash: '#ffffff', dashPeriod: 6, dashDuty: 0, glow: 0.85,
  },
  post: {
    bloomThreshold: 1.1, bloomStrength: 0.7, exposure: 1.0, vignette: 0.38, grain: 0.035,
    saturation: 1.05, contrast: 1.06, lift: '#0a0807', gain: '#fff4ea',
  },
  roles: { ground: '#3b2c2c', road: '#f0c9a0', hazard: '#1d1517', actor: '#006a60' },
  layers: ['#2b2226', '#4a3434', '#7a5046', '#a86c57'],
};

export const TOY_DIORAMA: LookRecipe = {
  id: 'toy-diorama',
  sky: {
    zenith: '#6fb9ec', horizon: '#dff2ff', ground: '#b7dcef', sunColor: '#fff6e0', sunDir: [0.5, 0.75, 0.3],
    sunSize: 0.03, sunIntensity: 2, glowPower: 6, glowStrength: 0.25, horizonSharpness: 0.7,
  },
  fog: { color: '#d6eefc', near: 140, far: 600 },
  light: {
    key: '#fff3dc', keyIntensity: 2.6, keyDir: [0.55, 0.9, 0.35], hemiSky: '#cfe8ff', hemiGround: '#7a9a5a',
    hemiIntensity: 1.1, shadows: true,
  },
  ribbon: {
    core: '#46525f', edge: '#ffffff', edgeAlt: '#2f6fb5', edgeWidth: 0.09, edgePeriod: 1.6,
    dash: '#f3e3c3', dashPeriod: 4, dashDuty: 0.45, glow: 1.0,
  },
  post: {
    bloomThreshold: 1.6, bloomStrength: 0.25, exposure: 1.05, vignette: 0.2, grain: 0.012,
    saturation: 1.1, contrast: 1.02, lift: '#06080a', gain: '#fffaf2',
  },
  roles: { ground: '#8fd16a', road: '#46525f', hazard: '#ffb627', actor: '#ff5a5f' },
  layers: [],
};

export const PAINTED_GLOW: LookRecipe = {
  id: 'painted-glow',
  sky: {
    zenith: '#061420', horizon: '#3a8f90', ground: '#04090c', sunColor: '#c6f7e6', sunDir: [0.08, 0.16, -1],
    sunSize: 0.05, sunIntensity: 5, glowPower: 5, glowStrength: 1.8, horizonSharpness: 0.35,
  },
  fog: { color: '#235e64', near: 8, far: 210 },
  light: {
    key: '#9fe6d8', keyIntensity: 1.2, keyDir: [0.1, 0.35, -1], hemiSky: '#2c6a70', hemiGround: '#05090c',
    hemiIntensity: 0.6, rim: { color: '#ffd9a0', intensity: 2.2, dir: [-0.2, 0.3, -1] }, shadows: false,
  },
  ribbon: {
    core: '#c9a05c', edge: '#ffbf60', edgeAlt: '#ffc56b', edgeWidth: 0.12, edgePeriod: 4,
    dash: '#ffffff', dashPeriod: 6, dashDuty: 0, glow: 0.8,
  },
  post: {
    bloomThreshold: 0.9, bloomStrength: 0.75, exposure: 0.92, vignette: 0.48, grain: 0.03,
    saturation: 1.12, contrast: 1.08, lift: '#020608', gain: '#fff6e6',
  },
  roles: { ground: '#081217', road: '#c9a05c', hazard: '#a02a36', actor: '#fff6e2' },
  layers: ['#050b0f', '#0c2128', '#164049', '#245f66'],
};

export const PAINTED_GLOW_P1: LookRecipe = {
  ...PAINTED_GLOW,
  id: 'painted-glow-p1',
  sky: { ...PAINTED_GLOW.sky, zenith: '#03101a', horizon: '#256f72', glowPower: 9, glowStrength: 0.55 },
  post: { ...PAINTED_GLOW.post, painterly: { radius: 3, warp: 0.003, strokes: 0.28, strokeScale: 140 } },
};

export const PAINTED_GLOW_R3: LookRecipe = { ...PAINTED_GLOW_P1, id: 'painted-glow-r3' };

export const RECIPES: Record<string, LookRecipe> = {
  [PAINTED_GLOW_R3.id]: PAINTED_GLOW_R3,
  [PAINTED_GLOW_P1.id]: PAINTED_GLOW_P1,
  [DUSK_RIBBON.id]: DUSK_RIBBON,
  [TOY_DIORAMA.id]: TOY_DIORAMA,
  [PAINTED_GLOW.id]: PAINTED_GLOW,
};
