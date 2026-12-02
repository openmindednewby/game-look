import { BufferAttribute, BufferGeometry, Color, Euler, Fog, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Scene, Vector3 } from 'three';
import type { Material, Object3D, Texture } from 'three';
import type { EnvRecipe, PropRecipe, PropScatter, StyleRecipe } from '../../style';
import { runPose, seeded } from '../../style';
import type { Pose } from '../../style';
import { createBlobShadow, createGlowSprite, createMotes, createTrail } from './fx';
import { heroGeometry, mergeParts, paintGeometry, staticGeometry } from './geometry';
import { createGradientSky, createStyleMaterial } from './material';

const HERO_SEG = 10;
const PROP_SEG = 8;
const SCATTER_SEG = 6;
const STRIPE = 3;
const BEND_PERIOD = 45;
const MB = 1e6;
const FLAT_MARGIN = 6;
const GROUND_DROP = 0.12;

export interface TrackOptions {
  readonly length: number;
  readonly start: number;
  readonly bend: boolean;
}

export interface StyleWorld {
  readonly scene: Scene;
  readonly hero: Group;
  readonly trail: Mesh;
  readonly hazards: readonly Group[];
}

export interface DrawCost {
  readonly draws: number;
  readonly triangles: number;
  readonly textureMB: number;
  readonly geometryMB: number;
}

type Drawable = Object3D & { isMesh?: boolean; isPoints?: boolean; isSprite?: boolean; isInstancedMesh?: boolean; count?: number; geometry?: BufferGeometry; material?: Material | Material[] };

/** Lateral centre of the track at depth z. */
export function trackX(env: EnvRecipe, z: number): number {
  return env.track.bend * Math.sin(z / BEND_PERIOD);
}

/** Ground height at (x, z): flat beside the track, rising into hills away from it. */
export function groundY(env: EnvRecipe, x: number, z: number): number {
  const away = Math.min(1, Math.max(0, (Math.abs(x - trackX(env, z)) - env.track.width - FLAT_MARGIN) / 25));
  return env.hills * away * (0.6 + 0.4 * Math.sin(x * 0.09) * Math.cos(z * 0.06)) - GROUND_DROP;
}

function strip(env: EnvRecipe, x0: number, x1: number, o: TrackOptions, colorAt: (z: number) => string, glow: number): BufferGeometry {
  const g = paintGeometry(new PlaneGeometry(x1 - x0, o.length, 1, Math.ceil(o.length / 1.5)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.01, o.start - o.length / 2), '#ffffff', glow);
  const pos = g.getAttribute('position');
  const col = g.getAttribute('aColor');
  const c = new Color();
  for (let i = 0; i < pos.count; i += 3) {
    c.set(colorAt((pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3));
    for (let k = 0; k < 3; k++) {col.setXYZ(i + k, c.r, c.g, c.b);}
  }
  if (o.bend) {for (let i = 0; i < pos.count; i++) {pos.setX(i, pos.getX(i) + trackX(env, pos.getZ(i)));}}
  return g;
}

/** The running track: striped surface plus two edge bands, one draw. */
export function createTrack(style: StyleRecipe, o: TrackOptions): Mesh {
  const t = style.env.track;
  const half = t.width / 2;
  const main = strip(style.env, -half, half, o, (z) => (Math.floor(z / STRIPE) & 1 ? t.colors[1] : t.colors[0]), 0);
  const left = strip(style.env, -half - t.edge, -half, o, () => t.edgeColor, t.edgeGlow);
  const right = strip(style.env, half, half + t.edge, o, () => t.edgeColor, t.edgeGlow);
  return new Mesh(mergeParts([main, left, right]), createStyleMaterial(style.shade, style.env, { terrain: true }));
}

/** Rolling ground around the track, vertex-coloured, one draw. */
export function createGround(style: StyleRecipe, length: number, start: number): Mesh {
  const env = style.env;
  const g = new PlaneGeometry(260, length + 60, 130, Math.ceil(length / 5)).rotateX(-Math.PI / 2).translate(0, 0, start - length / 2);
  const pos = g.getAttribute('position');
  const n = pos.count;
  const col = new Float32Array(n * 3);
  const a = new Color(env.ground[0]);
  const b = new Color(env.ground[1]);
  const c = new Color();
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundY(env, x, z));
    c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('aColor', new BufferAttribute(col, 3));
  g.setAttribute('aGlow', new BufferAttribute(new Float32Array(n), 1));
  g.computeVertexNormals();
  return new Mesh(g, createStyleMaterial(style.shade, env, { terrain: true }));
}

/** Deterministic transforms for props scattered on both sides of the track. */
export function placements(env: EnvRecipe, sc: PropScatter, o: TrackOptions, seed: number): Matrix4[] {
  const rnd = seeded(seed);
  const out: Matrix4[] = [];
  for (let i = 0; i < sc.count; i++) {
    const z = o.start - rnd() * o.length;
    const side = i % 2 === 0 ? 1 : -1;
    const x = trackX(env, z) + side * (env.track.width / 2 + env.track.edge + sc.spread[0] + rnd() * (sc.spread[1] - sc.spread[0]));
    const s = sc.scale[0] + rnd() * (sc.scale[1] - sc.scale[0]);
    const q = new Quaternion().setFromEuler(new Euler(0, rnd() * Math.PI * 2, 0));
    out.push(new Matrix4().compose(new Vector3(x, groundY(env, x, z), z), q, new Vector3(s, s, s)));
  }
  return out;
}

function segOf(style: StyleRecipe, fallback: number): number {
  return style.shade.seg ?? fallback;
}

function withLook(style: StyleRecipe, geo: BufferGeometry, halos: PropRecipe['halos'], shadow: number): Group {
  const g = new Group();
  g.add(new Mesh(geo, createStyleMaterial(style.shade, style.env)));
  if (style.shade.outline) {g.add(new Mesh(geo, createStyleMaterial(style.shade, style.env, { line: true })));}
  (halos ?? []).forEach((h) => {
    const s = createGlowSprite(h.color, h.size);
    s.position.set(h.at[0], h.at[1], h.at[2]);
    g.add(s);
  });
  if (shadow > 0) {g.add(createBlobShadow(shadow, 0.45));}
  return g;
}

/** The style's hero in a pose, with its outline, halos and contact shadow. */
export function buildHeroMesh(style: StyleRecipe, pose: Pose): Group {
  return withLook(style, heroGeometry(style.hero.parts, style.hero.rig, pose, segOf(style, HERO_SEG)), style.hero.halos, 0.55);
}

/** A static model (hazard or prop) in the style's look. */
export function buildPropMesh(style: StyleRecipe, prop: PropRecipe): Group {
  return withLook(style, staticGeometry(prop.parts, segOf(style, PROP_SEG)), prop.halos, prop.shadow ?? 1.4);
}

/** Many copies of a prop: one instanced draw, plus one for the outline. */
export function scatterProps(style: StyleRecipe, prop: PropRecipe, mats: readonly Matrix4[]): Group {
  const geo = staticGeometry(prop.parts, segOf(style, SCATTER_SEG));
  const g = new Group();
  const add = (line: boolean): void => {
    const m = new InstancedMesh(geo, createStyleMaterial(style.shade, style.env, { line }), mats.length);
    mats.forEach((x, i) => m.setMatrixAt(i, x));
    m.frustumCulled = false;
    g.add(m);
  };
  add(false);
  if (style.shade.outline) {add(true);}
  return g;
}

/** A full runnable world for a style: sky, fog, ground, track, scattered kit, hero with trail, hazards and motes. */
export function buildStyleWorld(style: StyleRecipe, o: { length: number; start: number; hazardZ: readonly number[]; phase: number }): StyleWorld {
  const env = style.env;
  const track: TrackOptions = { length: o.length, start: o.start, bend: true };
  const scene = new Scene();
  scene.fog = new Fog(env.fog.color, env.fog.near, env.fog.far);
  scene.add(createGradientSky(env), createGround(style, o.length, o.start), createTrack(style, track));
  env.props.forEach((sc, k) => scene.add(scatterProps(style, sc.prop, placements(env, sc, track, 101 + k * 17))));
  const hero = buildHeroMesh(style, runPose(o.phase, style.hero.gait));
  hero.position.set(trackX(env, 0), 0, 0);
  hero.rotation.y = Math.PI;
  const trail = createTrail(style.fx, (d) => new Vector3(trackX(env, d + 0.4), 0.9, d + 0.4));
  const hazards = style.hazards.map((h, i) => {
    const z = o.hazardZ[i] ?? -20 - i * 15;
    const m = buildPropMesh(style, h);
    m.position.set(trackX(env, z), 0, z);
    return m;
  });
  scene.add(hero, trail, ...hazards, createMotes(env.motes, { x: [-18, 18], y: [0.3, 7], z: [o.start - 140, o.start] }, 9, style.fx.additive));
  return { scene, hero, trail, hazards };
}

/** Draw calls, triangles, texture and geometry memory of an object tree (visible parts only). */
export function measureCost(root: Object3D): DrawCost {
  let draws = 0;
  let triangles = 0;
  const geos = new Set<BufferGeometry>();
  const texs = new Set<Texture>();
  root.traverseVisible((o) => {
    const d = o as Drawable;
    if (!(d.isMesh || d.isPoints || d.isSprite) || !d.geometry) {return;}
    draws += 1;
    const verts = d.geometry.index ? d.geometry.index.count : d.geometry.getAttribute('position').count;
    if (!d.isPoints) {triangles += (verts / 3) * (d.isInstancedMesh ? d.count ?? 1 : 1);}
    geos.add(d.geometry);
    const mats = Array.isArray(d.material) ? d.material : [d.material];
    mats.forEach((m) => {
      const map = (m as { map?: Texture | null } | undefined)?.map;
      if (map) {texs.add(map);}
    });
  });
  let geoBytes = 0;
  geos.forEach((g) => Object.values(g.attributes).forEach((a) => { geoBytes += a.array.byteLength; }));
  let texBytes = 0;
  texs.forEach((t) => {
    const img = t.image as { width?: number; height?: number } | undefined;
    texBytes += (img?.width ?? 0) * (img?.height ?? 0) * 4;
  });
  return { draws, triangles: Math.round(triangles), textureMB: texBytes / MB, geometryMB: geoBytes / MB };
}
