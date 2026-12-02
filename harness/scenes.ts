import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  type Material,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  RedFormat,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';
import type { LookRecipe } from '../src';
import { addP1World } from './scene-p1';
import { addR3World } from './scene-r3';
import { applyLookRig, buildRibbonGeometry, createRibbonMaterial, createSky } from '../src/three';

const ROAD_WIDTH = 6;
const HAZARD_Z = -34;
const ACTOR_Z = 4;
const SKY_RADIUS = 1000;

export interface Sample { readonly name: string; readonly world: Vector3; readonly size: number }
export interface Built { readonly scene: Scene; readonly camera: PerspectiveCamera; readonly samples: Sample[] }

type Style = 'dusk' | 'toy' | 'painted';
/** frame = the target-frame camera; chase and fp copy Surge v1's rig (config.ts camDist/camHeight/fov, cameraRig.ts Chase row). */
export type CamMode = 'frame' | 'chase' | 'fp';
const RUNNER_FOV = 68;
/** Runner cameras sit 16 m before the hazard, the distance a player reads it from at speed. */
const RUNNER_ACTOR_Z = HAZARD_Z + 16;
const CHASE_HERO_SCALE = 1;
const RUNNER_VIEWS: Record<Exclude<CamMode, 'frame'>, { back: number; up: number; lookPast: number; lookY: number }> = {
  chase: { back: 7.5, up: 3.4, lookPast: 8, lookY: 1 },
  fp: { back: 0, up: 1.25, lookPast: 22, lookY: 0.6 },
};

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const h = (i: number, j: number): number => hash(i * 157 + j * 113);
  const a = h(ix, iz) * (1 - ux) + h(ix + 1, iz) * ux;
  const b = h(ix, iz + 1) * (1 - ux) + h(ix + 1, iz + 1) * ux;
  return a * (1 - uz) + b * uz;
}

function fbm(x: number, z: number): number {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  for (let o = 0; o < 4; o++) {
    sum += amp * noise2(x * f, z * f);
    f *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

function smooth(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function pathX(style: Style, z: number): number {
  if (style === 'toy') {return 9 * Math.sin(z * 0.04 + 0.3);}
  if (style === 'painted') {return 8 * Math.sin(z * 0.03 + 0.6);}
  return 13 * Math.sin(z * 0.02) + 4 * Math.sin(z * 0.05 + 1);
}

function terrainHeight(style: Style, x: number, z: number): number {
  const d = Math.abs(x - pathX(style, z));
  const amp = style === 'toy' ? 0.9 : style === 'painted' ? 2.5 : 9;
  const freq = style === 'toy' ? 0.08 : 0.025;
  return amp * fbm(x * freq, z * freq) * smooth(ROAD_WIDTH * 1.1, ROAD_WIDTH * 5, d) - 0.05;
}

function terrain(style: Style, material: Material, width: number, depth: number, centreZ: number): Mesh {
  const segs = style === 'toy' ? 60 : 160;
  const geo = new PlaneGeometry(width, depth, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, centreZ);
  const pos = geo.attributes['position']!;
  for (let i = 0; i < pos.count; i++) {pos.setY(i, terrainHeight(style, pos.getX(i), pos.getZ(i)));}
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const mesh = new Mesh(flat, material);
  mesh.receiveShadow = true;
  return mesh;
}

function ridge(color: string, z: number, base: number, amp: number, freq: number, seed: number, band: number): Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  const step = 6;
  let n = 0;
  for (let x = -900; x <= 900; x += step) {
    const top = base + amp * fbm(x * freq + seed * 17, seed);
    positions.push(x, top, z, x, band > 0 ? top - band * (0.6 + 0.4 * hash(x + seed)) : -40, z);
    if (n > 0) {
      const a = (n - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    n++;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return new Mesh(geo, new MeshBasicMaterial({ color, fog: true, side: 2 }));
}

function roadPoints(style: Style): Vector3[] {
  const pts: Vector3[] = [];
  for (let z = 14; z >= -460; z -= 1) {pts.push(new Vector3(pathX(style, z), 0.03, z));}
  return pts;
}

function toonRamp(): DataTexture {
  const tex = new DataTexture(new Uint8Array([90, 170, 255]), 3, 1, RedFormat);
  tex.minFilter = NearestFilter;
  tex.magFilter = NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function softDot(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function shaftTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 256);
  const side = g.createLinearGradient(0, 0, 32, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.5, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = side;
  g.fillRect(0, 0, 32, 256);
  return new CanvasTexture(c);
}

const hdr = (hex: string, k: number): Color => new Color(hex).multiplyScalar(k);

function addDuskProps(scene: Scene, look: LookRecipe): void {
  const layerDepths = [-110, -190, -290, -430];
  const layerBase = [4, 14, 26, 46];
  look.layers.forEach((c, i) => scene.add(ridge(c, layerDepths[i]!, layerBase[i]!, 18 + i * 10, 0.012 - i * 0.002, i + 1, 0)));
  const treeMat = new MeshStandardMaterial({ color: look.layers[0], flatShading: true, roughness: 1 });
  for (let i = 0; i < 90; i++) {
    const z = -6 - hash(i) * 200;
    const side = hash(i + 50) > 0.5 ? 1 : -1;
    const x = pathX('dusk', z) + side * (12 + hash(i + 99) * 60);
    const h = 3 + hash(i + 7) * 5;
    const tree = new Mesh(new ConeGeometry(h * 0.22, h, 5), treeMat);
    tree.position.set(x, terrainHeight('dusk', x, z) + h / 2 - 0.2, z);
    scene.add(tree);
  }
}

function addToyProps(scene: Scene, ramp: DataTexture): void {
  const trunk = new MeshToonMaterial({ color: '#8a5a3a', gradientMap: ramp });
  const leaf = new MeshToonMaterial({ color: '#3f9e4a', gradientMap: ramp });
  const wall = new MeshToonMaterial({ color: '#f4efe4', gradientMap: ramp });
  const roof = new MeshToonMaterial({ color: '#c7775a', gradientMap: ramp });
  const place = (obj: Group, i: number, minD: number): void => {
    const z = 6 - hash(i) * 150;
    const side = hash(i + 50) > 0.5 ? 1 : -1;
    const x = pathX('toy', z) + side * (minD + hash(i + 99) * 22);
    obj.position.set(x, terrainHeight('toy', x, z), z);
    obj.rotation.y = hash(i + 3) * Math.PI;
    obj.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    scene.add(obj);
  };
  for (let i = 0; i < 46; i++) {
    const g = new Group();
    const t = new Mesh(new CylinderGeometry(0.22, 0.28, 1.4, 6), trunk);
    t.position.y = 0.7;
    const s = 0.9 + hash(i + 11) * 0.8;
    const c = new Mesh(new IcosahedronGeometry(s, 0), leaf);
    c.position.y = 1.4 + s * 0.8;
    g.add(t, c);
    place(g, i, 7);
  }
  for (let i = 0; i < 8; i++) {
    const g = new Group();
    const b = new Mesh(new BoxGeometry(3, 2.2, 3), wall);
    b.position.y = 1.1;
    const r = new Mesh(new ConeGeometry(2.5, 1.7, 4), roof);
    r.position.y = 3.05;
    r.rotation.y = Math.PI / 4;
    g.add(b, r);
    place(g, i + 300, 9);
  }
  const slabSide = new Mesh(new BoxGeometry(170, 6, 280), new MeshToonMaterial({ color: '#b07a4a', gradientMap: ramp }));
  slabSide.position.set(0, -3.1, -90);
  scene.add(slabSide);
}

function addPaintedProps(scene: Scene, look: LookRecipe, organic = false): void {
  const depths = [-60, -95, -140, -200];
  if (!organic) look.layers.forEach((c, i) => {
    const base = 12 + i * 5;
    scene.add(ridge(c, depths[i]!, base, 14, 0.16 - i * 0.02, i + 5, 4 + i * 1.5));
    const mat = new MeshBasicMaterial({ color: c, fog: true });
    for (let t = 0; t < 70; t++) {
      const x = (hash(t * 7 + i * 31) - 0.5) * 260;
      if (Math.abs(x - pathX('painted', depths[i]!)) < 6 + i * 2) {continue;}
      const w = 0.5 + hash(t + i) * 1.2;
      const trunk = new Mesh(new BoxGeometry(w, base + 6, w), mat);
      trunk.position.set(x, (base + 6) / 2 - 2, depths[i]! + (hash(t + 77) - 0.5) * 10);
      trunk.rotation.z = (hash(t + 5) - 0.5) * 0.12;
      scene.add(trunk);
    }
  });
  const dots = softDot();
  const positions: number[] = [];
  for (let i = 0; i < (organic ? 700 : 220); i++) {
    const z = 6 - hash(i + 1) * 90;
    positions.push(pathX('painted', z) + (hash(i + 2) - 0.5) * 22, 0.4 + hash(i + 3) * 6, z);
  }
  const pg = new BufferGeometry();
  pg.setAttribute('position', new Float32BufferAttribute(positions, 3));
  scene.add(new Points(pg, new PointsMaterial({
    color: hdr('#ffe0a0', 3), size: 0.32, map: dots, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
  })));
  const shaft = shaftTexture();
  for (let i = 0; i < 5; i++) {
    const m = new Mesh(new PlaneGeometry(5 + hash(i) * 6, 90), new MeshBasicMaterial({
      color: hdr(look.sky.sunColor, 0.5), map: shaft, transparent: true, opacity: 0.16, depthWrite: false,
      blending: AdditiveBlending, fog: false,
    }));
    m.position.set(pathX('painted', -90) - 30 + i * 14, 30, -95 - i * 8);
    m.rotation.z = -0.32;
    scene.add(m);
  }
}

function addHazard(scene: Scene, style: Style, look: LookRecipe): Vector3 {
  const x = pathX(style, HAZARD_Z) - ROAD_WIDTH * 0.2;
  const mat = new MeshBasicMaterial({ color: look.roles.hazard, fog: true });
  const block = new Mesh(new BoxGeometry(ROAD_WIDTH * 0.6, 1.4, 0.6), mat);
  block.position.set(x, 0.7, HAZARD_Z);
  scene.add(block);
  if (style === 'painted') {
    for (let i = 0; i < 5; i++) {
      const spike = new Mesh(new ConeGeometry(0.35, 1.6 + hash(i) * 0.8, 4), mat);
      spike.position.set(x - 1.4 + i * 0.7, 1.9, HAZARD_Z);
      spike.rotation.z = (hash(i + 4) - 0.5) * 0.6;
      scene.add(spike);
    }
  }
  return new Vector3(x, 0.7, HAZARD_Z + 0.31);
}

function addActor(scene: Scene, style: Style, look: LookRecipe, ramp: DataTexture): Vector3 {
  const x = pathX(style, ACTOR_Z);
  if (style === 'toy') {
    const car = new Group();
    const body = new Mesh(new BoxGeometry(1.5, 0.7, 2.4), new MeshToonMaterial({ color: look.roles.actor, gradientMap: ramp }));
    body.position.y = 0.6;
    const cab = new Mesh(new BoxGeometry(1.2, 0.55, 1.1), new MeshToonMaterial({ color: '#fff4e8', gradientMap: ramp }));
    cab.position.set(0, 1.2, 0.2);
    car.add(body, cab);
    const wheelMat = new MeshToonMaterial({ color: '#2a2a33', gradientMap: ramp });
    for (const [wx, wz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]] as const) {
      const w = new Mesh(new CylinderGeometry(0.32, 0.32, 0.3, 12), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      car.add(w);
    }
    car.traverse((o) => { o.castShadow = true; });
    car.position.set(x, 0, ACTOR_Z);
    car.rotation.y = Math.atan2(pathX(style, ACTOR_Z - 1) - x, -1) + Math.PI;
    scene.add(car);
    return new Vector3(x, 0.6, ACTOR_Z);
  }
  if (style === 'painted') {
    const orb = new Mesh(new SphereGeometry(0.42, 24, 16), new MeshBasicMaterial({ color: hdr(look.roles.actor, 5), fog: false }));
    orb.position.set(x, 1.6, ACTOR_Z);
    const glow = new PointLight(new Color('#ffd9a0'), 12, 24, 2);
    glow.position.copy(orb.position);
    scene.add(orb, glow);
    return orb.position.clone();
  }
  const glider = new Mesh(new ConeGeometry(0.42, 1.3, 3), new MeshBasicMaterial({ color: look.roles.actor, fog: true }));
  glider.rotation.x = -Math.PI / 2;
  glider.position.set(x, 0.42, ACTOR_Z);
  const trailPts = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => new Vector3(pathX(style, ACTOR_Z + 0.8 + k), 0.2, ACTOR_Z + 0.8 + k));
  const trail = new Mesh(buildRibbonGeometry(trailPts, 0.7), new MeshBasicMaterial({
    color: hdr(look.roles.actor, 0.8), transparent: true, opacity: 0.45, depthWrite: false, blending: AdditiveBlending,
  }));
  scene.add(glider, trail);
  return glider.position.clone();
}

function runnerCamera(style: Style, mode: Exclude<CamMode, 'frame'>, aspect: number): PerspectiveCamera {
  const v = RUNNER_VIEWS[mode];
  const cam = new PerspectiveCamera(RUNNER_FOV, aspect, 0.1, 1500);
  const z = RUNNER_ACTOR_Z + v.back;
  cam.position.set(pathX(style, z), v.up, z);
  const lz = RUNNER_ACTOR_Z - v.lookPast;
  cam.lookAt(pathX(style, lz), v.lookY, lz);
  return cam;
}

function cameraFor(style: Style, aspect: number): PerspectiveCamera {
  const portrait = aspect < 1;
  const fov = style === 'toy' ? (portrait ? 44 : 30) : portrait ? 64 : 48;
  const cam = new PerspectiveCamera(fov, aspect, 0.1, 1500);
  if (style === 'toy') {
    cam.position.set(pathX(style, -18) + (portrait ? 14 : 30), portrait ? 44 : 38, portrait ? 40 : 34);
    cam.lookAt(pathX(style, -12), 0, -12);
  } else if (style === 'painted') {
    cam.position.set(pathX(style, 10), 2.6, 10);
    cam.lookAt(pathX(style, -36), 2.4, -36);
  } else {
    cam.position.set(pathX(style, 11), 2.3, 11);
    cam.lookAt(pathX(style, -42), 1.2, -42);
  }
  return cam;
}

/** Builds one target-frame scene (road, ground, layers, props, hazard, actor) for a look and screen aspect. */
export function buildScene(look: LookRecipe, aspect: number, cam: CamMode = 'frame'): Built {
  const style: Style = look.id.startsWith('toy') ? 'toy' : look.id.startsWith('painted') ? 'painted' : 'dusk';
  const scene = new Scene();
  applyLookRig(scene, look.fog, look.light);
  scene.add(createSky(look.sky, SKY_RADIUS));
  const ramp = toonRamp();
  const groundMat = style === 'toy'
    ? new MeshToonMaterial({ color: look.roles.ground, gradientMap: ramp })
    : new MeshStandardMaterial({ color: look.roles.ground, flatShading: true, roughness: 1 });
  scene.add(style === 'toy' ? terrain(style, groundMat, 170, 280, -90) : terrain(style, groundMat, 1000, 1000, -380));
  const road = new Mesh(buildRibbonGeometry(roadPoints(style).filter((p) => style !== 'toy' || p.z > -230), ROAD_WIDTH), createRibbonMaterial(look.ribbon));
  road.receiveShadow = true;
  scene.add(road);
  if (style === 'dusk') {addDuskProps(scene, look);}
  if (style === 'toy') {addToyProps(scene, ramp);}
  const addWorld = look.id === 'painted-glow-r3' ? addR3World : addP1World;
  const world = !look.id.startsWith('painted-glow-') ? null : cam === 'frame' ? addWorld(scene, look) : addWorld(scene, look, RUNNER_ACTOR_Z, cam === 'chase' ? CHASE_HERO_SCALE : undefined);
  if (style === 'painted') {addPaintedProps(scene, look, world !== null);}
  const hazard = world?.hazard ?? addHazard(scene, style, look);
  const actor = world?.actor ?? addActor(scene, style, look, ramp);
  const camera = cam === 'frame' ? cameraFor(style, aspect) : runnerCamera(style, cam, aspect);
  const hero = scene.getObjectByName('hero');
  if (hero && cam === 'fp') {hero.visible = false;}
  const groundZ = -12;
  const gx = pathX(style, groundZ) + ROAD_WIDTH * 1.1;
  const samples: Sample[] = [
    { name: 'ground', world: new Vector3(gx, terrainHeight(style, gx, groundZ), groundZ), size: 6 },
    { name: 'road', world: new Vector3(pathX(style, groundZ) - ROAD_WIDTH * 0.2, 0.03, groundZ), size: 6 },
    { name: 'hazard', world: hazard, size: 4 },
    { name: 'hazardSurround', world: new Vector3(hazard.x + ROAD_WIDTH * 0.45, 0.03, HAZARD_Z + 0.4), size: 4 },
    { name: 'actor', world: actor, size: 4 },
    { name: 'actorSurround', world: new Vector3(actor.x + (style === 'painted' ? 1.3 : 1.6), style === 'painted' ? actor.y : 0.03, actor.z), size: 4 },
  ];
  return { scene, camera, samples };
}
