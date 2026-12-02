import { ACESFilmicToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { Object3D } from 'three';
import { runPose, standPose, validateStyle } from '../src';
import type { Pose, StyleRecipe } from '../src';
import { buildHeroMesh, buildPropMesh, buildStyleWorld, createBurst, createGradientSky, createTrack, measureCost, trackX } from '../src/three';
import type { DrawCost, StyleWorld } from '../src/three';
import { QUALITY, REF, REFS, STYLES } from './styles/styles.recipes';

type Rect = readonly [number, number, number, number];
interface View { readonly scene: Scene; readonly cam: PerspectiveCamera; readonly rect: Rect; readonly label?: string; readonly before?: () => void }
interface Shot { readonly element: string; readonly views: View[]; readonly cost: string }

const q = new URLSearchParams(location.search);
const shot = q.get('shot') ?? 'chase';
const isBoard = ['hero', 'hazards', 'fx', 'board'].includes(shot);
const W = isBoard ? 960 : window.innerWidth;
const H = isBoard ? 732 : window.innerHeight;
const HAZARD_Z = [-14, -30];
const out = window as unknown as Record<string, unknown>;

function pickStyle(): StyleRecipe {
  const s = STYLES.find((x) => x.id === q.get('style')) ?? STYLES[0];
  if (!s) {throw new Error('no styles');}
  return s;
}
const style = pickStyle();
const env = style.env;
const v3 = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

function camera(fov: number, rect: Rect, pos: Vector3, look: Vector3): PerspectiveCamera {
  const c = new PerspectiveCamera(fov, rect[2] / rect[3], 0.05, 600);
  c.position.copy(pos);
  c.lookAt(look);
  return c;
}

function studio(): Scene {
  const s = new Scene();
  s.add(createGradientSky(env));
  return s;
}

function floorAt(s: Scene, x: number): void {
  const t = createTrack(style, { length: 14, start: 7, bend: false });
  t.position.x = x;
  s.add(t);
}

function heroAt(s: Scene, x: number, z: number, pose: Pose, rotY: number): Object3D {
  const h = buildHeroMesh(style, pose);
  h.position.set(x, 0, z);
  h.rotation.y = rotY;
  s.add(h);
  return h;
}

let worldCache: StyleWorld | null = null;
function world(): StyleWorld {
  worldCache ??= buildStyleWorld(style, { length: 300, start: 12, hazardZ: HAZARD_Z, phase: 0.3 });
  return worldCache;
}
const chaseCam = (r: Rect): PerspectiveCamera => camera(68, r, v3(trackX(env, 7.5), 3.4, 7.5), v3(trackX(env, -16), 1.2, -16));
const fpCam = (r: Rect): PerspectiveCamera => camera(68, r, v3(trackX(env, -0.3), 1.25, -0.3), v3(trackX(env, -30), 1.0, -30));
const showHero = (on: boolean) => (): void => { world().hero.visible = on; };
const fmt = (c: DrawCost): string => `${c.draws} draws, ${(c.triangles / 1000).toFixed(1)}k tris, ${c.textureMB.toFixed(2)} MB tex, ${c.geometryMB.toFixed(2)} MB mesh`;

function heroShot(): Shot {
  const s = studio();
  const g = style.hero.gait;
  floorAt(s, 0);
  const main = heroAt(s, 0, 0, runPose(0.12, g), 0.6);
  floorAt(s, 30);
  [0, Math.PI / 2, Math.PI].forEach((r, i) => heroAt(s, 30 - 1.1 + i * 1.1, 0, standPose(), r));
  floorAt(s, 60);
  [0, 0.25, 0.5, 0.75].forEach((ph, i) => heroAt(s, 60 - 1.45 + i * 0.97, 0, runPose(ph, g), Math.PI / 2));
  const big: Rect = [0, 0, 560, 732];
  const turn: Rect = [570, 0, 390, 361];
  const cyc: Rect = [570, 371, 390, 361];
  return {
    element: 'Hero: model, run pose, turnaround, run cycle',
    views: [
      { scene: s, cam: camera(30, big, v3(0.3, 1.0, 4.6), v3(0, 0.82, 0)), rect: big, label: `${style.hero.name}: run pose` },
      { scene: s, cam: camera(28, turn, v3(30, 0.95, 6.6), v3(30, 0.8, 0)), rect: turn, label: 'Turnaround: front / side / back' },
      { scene: s, cam: camera(28, cyc, v3(60, 0.95, 7.2), v3(60, 0.75, 0)), rect: cyc, label: 'Run cycle: 4 frames' },
    ],
    cost: `Hero in game: ${fmt(measureCost(main))}`,
  };
}

function hazardShot(): Shot {
  const s = studio();
  const costs: string[] = [];
  const views = style.hazards.map((h, i): View => {
    const x = 90 + i * 30;
    floorAt(s, x);
    const m = buildPropMesh(style, h);
    m.position.set(x, 0, -1);
    s.add(m);
    heroAt(s, x + 1.4, 0.9, standPose(), -0.5);
    costs.push(`${h.name}: ${fmt(measureCost(m))}`);
    const r: Rect = [i * 485, 0, 475, 732];
    return { scene: s, cam: camera(40, r, v3(x - 3.2, 2.6, 8.5), v3(x + 0.2, 1.0, -0.6)), rect: r, label: `${h.name} (hero for scale)` };
  });
  return { element: 'Hazards: two types, hero for scale', views, cost: costs.join(' | ') };
}

function fxShot(): Shot {
  const w = world();
  const burst = createBurst(style.fx, 0.3, 7);
  burst.position.set(trackX(env, -1.8), 1.0, -1.8);
  w.scene.add(burst);
  const top: Rect = [0, 0, 960, 470];
  const s = studio();
  const strip = [0.08, 0.25, 0.5, 0.8].map((t, i): View => {
    const x = 150 + i * 10;
    floorAt(s, x);
    const b = createBurst(style.fx, t, 7);
    b.position.set(x, 1.0, 0);
    s.add(b);
    const r: Rect = [i * 242, 480, 234, 252];
    return { scene: s, cam: camera(40, r, v3(x, 1.1, 3.4), v3(x, 1.0, 0)), rect: r, label: `Impact t=${t}` };
  });
  return {
    element: 'Effect: speed trail and impact burst',
    views: [{ scene: w.scene, cam: camera(45, top, v3(trackX(env, 0) + 3.0, 1.6, 2.4), v3(trackX(env, -1.2), 0.95, -1.4)), rect: top, label: 'Trail + impact in the world', before: showHero(true) }, ...strip],
    cost: `Trail ${fmt(measureCost(w.trail))} | burst ${fmt(measureCost(burst))}`,
  };
}

function boardShot(): Shot {
  const w = world();
  const s = studio();
  floorAt(s, 0);
  heroAt(s, 0, 0, runPose(0.12, style.hero.gait), 0.6);
  const left: Rect = [0, 0, 640, 732];
  const rt: Rect = [650, 0, 310, 361];
  const rb: Rect = [650, 371, 310, 361];
  return {
    element: 'Whole style: chase camera, hero, first person',
    views: [
      { scene: w.scene, cam: chaseCam(left), rect: left, label: 'Chase camera', before: showHero(true) },
      { scene: s, cam: camera(30, rt, v3(0.3, 1.0, 4.6), v3(0, 0.82, 0)), rect: rt, label: 'Hero' },
      { scene: w.scene, cam: fpCam(rb), rect: rb, label: 'First person', before: showHero(false) },
    ],
    cost: `Chase scene: ${fmt(measureCost(w.scene))}`,
  };
}

function gameShot(): Shot {
  const w = world();
  const r: Rect = [0, 0, W, H];
  const fp = shot === 'fp';
  return { element: fp ? 'In game, first person' : 'In game, chase camera', views: [{ scene: w.scene, cam: fp ? fpCam(r) : chaseCam(r), rect: r, before: showHero(!fp) }], cost: fmt(measureCost(w.scene)) };
}

const SHOTS: Record<string, () => Shot> = { hero: heroShot, hazards: hazardShot, fx: fxShot, board: boardShot };

function frame(renderer: WebGLRenderer, views: readonly View[]): void {
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  views.forEach((v) => {
    v.before?.();
    const [x, y, w, h] = v.rect;
    renderer.setViewport(x, H - y - h, w, h);
    renderer.setScissor(x, H - y - h, w, h);
    renderer.render(v.scene, v.cam);
  });
}

function chrome(s: Shot): void {
  document.body.className = isBoard ? 'board' : 'full';
  if (!isBoard) {return;}
  const refs = document.getElementById('refs');
  if (refs) {refs.innerHTML = `<h2>Reference: quality only</h2>${(REFS[style.id] ?? []).map(([f, n]) => `<figure><img src="${REF}${f}"><figcaption>${n}</figcaption></figure>`).join('')}<p class="q">${QUALITY[style.id] ?? ''}</p>`;}
  const head = document.getElementById('head');
  if (head) {head.innerHTML = `<b>${s.element}</b><span>${style.name}</span><i>made by code, game-look style kit</i>`;}
  const stage = document.getElementById('stage');
  s.views.filter((v) => v.label).forEach((v) => stage?.insertAdjacentHTML('beforeend', `<span class="lab" style="left:${v.rect[0] + 8}px;top:${v.rect[1] + 6}px">${v.label ?? ''}</span>`));
  const foot = document.getElementById('cost');
  if (foot) {foot.textContent = s.cost;}
}

function perf(renderer: WebGLRenderer, views: readonly View[], n: number): void {
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  const times: number[] = [];
  for (let i = 0; i < n + 5; i++) {
    const t0 = performance.now();
    frame(renderer, views);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (i >= 5) {times.push(performance.now() - t0);}
  }
  times.sort((a, b) => a - b);
  const at = (f: number): number => times[Math.min(times.length - 1, Math.floor(times.length * f))] ?? 0;
  out.__perf = { medianMs: at(0.5), p95Ms: at(0.95), frames: n };
}

async function main(): Promise<void> {
  const s = (SHOTS[shot] ?? gameShot)();
  chrome(s);
  const renderer = new WebGLRenderer({ antialias: q.get('aa') !== '0', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Number(q.get('dpr') ?? '1'));
  renderer.setSize(W, H);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = style.exposure;
  renderer.setClearColor('#0f1011');
  renderer.info.autoReset = false;
  document.getElementById('stage')?.prepend(renderer.domElement);
  renderer.info.reset();
  frame(renderer, s.views);
  const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  const n = Number(q.get('perf') ?? '0');
  if (n > 0) {perf(renderer, s.views, n);}
  out.__cost = { ...info, element: s.cost, issues: validateStyle(style) };
  out.__ready = true;
}

window.addEventListener('load', () => {
  main().catch((e: unknown) => Object.assign(window, { __error: String(e), __ready: true }));
});
