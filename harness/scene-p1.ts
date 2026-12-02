import { AdditiveBlending, Color, Group, Mesh, MeshBasicMaterial, type PerspectiveCamera, PointLight, type Scene, SphereGeometry, Vector3 } from 'three';
import { bentPath, hash1, type LookRecipe, type Vec3 } from '../src';
import {
  buildClumps, buildSplineRidge, buildTaperedTubes, type ClumpSpec, createForegroundFrame, createOutlineMaterial,
  createRimMaterial, fitToCamera, type TubeSpec,
} from '../src/three';

const ROAD_HALF = 3;
const HAZARD_Z = -34;
const ACTOR_Z = 4;
const HERO_SCALE = 0.55;
const HERO_SIDE_SHIFT = 0.2;
const TRUNK_RIM = 0.22;
const TRUNK_RIM_POWER = 7;
const PORTRAIT_REACH = 0.42;
const PORTRAIT_BLUR = 0.0025;
const CANOPY_RIM = 1.1;
const CANOPY_RIM_POWER = 6;
const DEPTHS = [-60, -95, -140, -200];
const FAR_LAYER = 2;
const NEAR_RADIAL = 6;
const FAR_RADIAL = 4;
const BLADE_SEGMENTS = 3;
const FAR_CLUMP_POINTS = 24;

const pathX = (z: number): number => 8 * Math.sin(z * 0.03 + 0.6);
const hdr = (hex: string, k: number): Color => new Color(hex).multiplyScalar(k);

function addForest(scene: Scene, look: LookRecipe): void {
  const rim = look.light.rim?.color ?? '#ffd9a0';
  look.layers.forEach((c, i) => {
    const z = DEPTHS[i]!;
    const base = 12 + i * 5;
    const flat = new MeshBasicMaterial({ color: c, fog: true, side: 2 });
    scene.add(new Mesh(buildSplineRidge({ z, base, amp: 14, span: 9, seed: i + 5, from: -420, to: 420, band: 5 + i * 1.5 }), flat));
    const clumps: ClumpSpec[] = [];
    const tubes: TubeSpec[] = [];
    for (let t = 0; t < 70; t++) {
      const x = (hash1(t * 7 + i * 31) - 0.5) * 260;
      if (Math.abs(x - pathX(z)) < 6 + i * 2) {continue;}
      const tz = z + (hash1(t + 77) - 0.5) * 10;
      const height = base + 6;
      const w = 0.25 + hash1(t + i) * 0.6;
      const trunk = bentPath({ origin: [x, -2, tz], height, bend: 0.6 + hash1(t + 9) * 1.4, lean: (hash1(t + 5) - 0.5) * 3, seed: t + i * 100, segments: 12 });
      tubes.push({ path: trunk, base: w * 1.6, tip: w * 0.35, taperCurve: 0.6 });
      for (let b = 0; b < 2; b++) {
        const at = trunk[7 + b * 2]!;
        tubes.push({ path: bentPath({ origin: at, height: 3 + hash1(t + b) * 3, bend: 0.4, lean: (b ? 1 : -1) * (2 + hash1(t + b + 3) * 2), seed: t * 3 + b, segments: 6 }), base: w * 0.5, tip: 0.03 });
      }
      const top = trunk[trunk.length - 1]!;
      clumps.push({ centre: [top[0], top[1] - 1, tz], radius: 2.5 + hash1(t + 13) * 3, lobes: 4 + Math.floor(hash1(t) * 4), seed: t + i * 50, squash: 0.7 });
    }
    scene.add(new Mesh(buildTaperedTubes(tubes, i >= FAR_LAYER ? FAR_RADIAL : NEAR_RADIAL), createRimMaterial({ color: c, rim, rimStrength: TRUNK_RIM / (1 + i), rimPower: TRUNK_RIM_POWER, backLightDir: look.sky.sunDir })));
    scene.add(new Mesh(buildClumps(clumps, i >= FAR_LAYER ? FAR_CLUMP_POINTS : undefined), createRimMaterial({ color: c, rim, rimStrength: CANOPY_RIM / (1 + i), rimPower: CANOPY_RIM_POWER, backLightDir: look.sky.sunDir })));
  });
}

function addVerge(scene: Scene, look: LookRecipe): void {
  const blades: TubeSpec[] = [];
  const bushes: ClumpSpec[] = [];
  let s = 0;
  for (let z = 9; z > -80; z -= 0.45) {
    for (const side of [-1, 1]) {
      s++;
      const x = pathX(z) + side * (ROAD_HALF - 0.15 + hash1(s) * 0.7);
      for (let b = 0; b < 3; b++) {
        const h = (0.25 + hash1(s * 3 + b) * 0.75) * (z > -20 ? 1.2 : 1);
        blades.push({ path: bentPath({ origin: [x + (hash1(s + b) - 0.5) * 0.4, 0, z], height: h, bend: 0.12, lean: -side * (0.1 + hash1(s * 5 + b) * 0.5), seed: s * 7 + b, segments: BLADE_SEGMENTS }), base: 0.05, tip: 0.004 });
      }
      if (s % 9 === 0 && z < -6) {
        bushes.push({ centre: [x + side * (1.2 + hash1(s) * 2), 0.4, z], radius: 0.8 + hash1(s + 1) * 1.3, lobes: 5, seed: s, squash: 0.6 });
      }
    }
  }
  const rim = look.light.rim?.color ?? '#ffd9a0';
  scene.add(new Mesh(buildTaperedTubes(blades, 3), createRimMaterial({ color: '#0d2a26', rim, rimStrength: 1.3, rimPower: 3.5, backLightDir: look.sky.sunDir })));
  scene.add(new Mesh(buildClumps(bushes), new MeshBasicMaterial({ color: look.layers[1], fog: true, side: 2 })));
}

function addHazard(scene: Scene, look: LookRecipe): Vector3 {
  const x = pathX(HAZARD_Z) - 6 * 0.2;
  const thorns: TubeSpec[] = [];
  for (let i = 0; i < 11; i++) {
    const ox = x - 1.7 + i * 0.34;
    thorns.push({ path: bentPath({ origin: [ox, 0, HAZARD_Z], height: 1.3 + hash1(i + 2) * 1.2, bend: 0.25, lean: (i - 5) * 0.16 + (hash1(i) - 0.5) * 0.4, seed: i + 40, segments: 7 }), base: 0.24, tip: 0.01, taperCurve: 0.7 });
  }
  const geo = buildTaperedTubes(thorns, 6);
  const body = new Mesh(new SphereGeometry(1, 20, 12), createRimMaterial({ color: look.roles.hazard, rim: '#ff8a70', rimStrength: 2, rimPower: 2.5 }));
  body.scale.set(1.9, 0.75, 0.6);
  body.position.set(x, 0.45, HAZARD_Z);
  const ink = createOutlineMaterial('#140407', 0.06);
  const inkBody = new Mesh(body.geometry, createOutlineMaterial('#140407', 0.05));
  inkBody.scale.copy(body.scale);
  inkBody.position.copy(body.position);
  scene.add(new Mesh(geo, createRimMaterial({ color: look.roles.hazard, rim: '#ff8a70', rimStrength: 2.4, rimPower: 2 })), new Mesh(geo, ink), body, inkBody);
  return new Vector3(x, 0.7, HAZARD_Z + 0.31);
}

function addSpirit(scene: Scene, look: LookRecipe, actorZ: number, heroScale: number): Vector3 {
  const skin = createRimMaterial({ color: hdr(look.roles.actor, 2.6), rim: '#ffd9a0', rimStrength: 6, rimPower: 2, fog: false });
  const body = new Mesh(new SphereGeometry(0.42, 28, 18), skin);
  body.scale.set(1, 1.18, 1);
  body.position.set(0, 1.6, 0);
  const ears: TubeSpec[] = [-1, 1].map((s) => ({ path: bentPath({ origin: [s * 0.17, 1.95, 0], height: 0.55, bend: 0.08, lean: s * 0.3, seed: 5 + s, segments: 6 }), base: 0.13, tip: 0.01 }));
  const tailPath: Vec3[] = [];
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    tailPath.push([0.75 * Math.sin(t * 2.6), 1.5 - 0.75 * t + 0.25 * Math.sin(t * 5), 0.25 + 1.8 * t]);
  }
  const tail = new Mesh(buildTaperedTubes([{ path: tailPath, base: 0.3, tip: 0.015, taperCurve: 0.8 }], 10), new MeshBasicMaterial({
    color: hdr(look.roles.actor, 1.8), transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending, fog: false,
  }));
  const eyeMat = new MeshBasicMaterial({ color: '#0b1a1e', fog: false });
  const eyes = [-1, 1].map((s) => {
    const e = new Mesh(new SphereGeometry(0.065, 12, 8), eyeMat);
    e.scale.set(1, 1.5, 0.5);
    e.position.set(s * 0.15, 1.7, 0.4);
    return e;
  });
  const hero = new Group();
  hero.name = 'hero';
  hero.add(body, new Mesh(buildTaperedTubes(ears, 8), skin), tail, ...eyes);
  hero.scale.setScalar(heroScale);
  hero.position.set(pathX(actorZ) + HERO_SIDE_SHIFT, 0, actorZ);
  const centre = new Vector3(0, 1.6, 0).multiplyScalar(heroScale).add(hero.position);
  const glow = new PointLight(new Color('#ffd9a0'), 12 * heroScale, 24, 2);
  glow.position.copy(centre);
  scene.add(hero, glow);
  return centre;
}

/** P1 proof-frame world: organic forest, verge grass, drawn hazard and a rim-lit spirit hero. */
export function addP1World(scene: Scene, look: LookRecipe, actorZ = ACTOR_Z, heroScale = HERO_SCALE): { hazard: Vector3; actor: Vector3 } {
  addForest(scene, look);
  addVerge(scene, look);
  return { hazard: addHazard(scene, look), actor: addSpirit(scene, look, actorZ, heroScale) };
}

/** Dark blurred foreground frame placed just in front of the camera. */
export function addP1Foreground(scene: Scene, camera: PerspectiveCamera, aspect: number, reachScale = 1): void {
  const reach = (aspect < 1 ? PORTRAIT_REACH : 0.5) * reachScale;
  const frame = createForegroundFrame({ color: '#020608', rim: '#e6fff6', seed: 3, aspect, blurOfHeight: aspect < 1 ? PORTRAIT_BLUR : 0.006, reach });
  fitToCamera(frame, camera, 0.5);
  scene.add(frame);
}
