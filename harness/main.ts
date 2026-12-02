import { PCFSoftShadowMap, WebGLRenderer } from 'three';
import { POST_QUALITY, postTargetMB, validateLook } from '../src';
import { createPostStack } from '../src/three';
import { RECIPES } from './recipes';
import { addP1Foreground } from './scene-p1';
import { atlasReady } from './scene-r3';
import { buildScene, type CamMode } from './scenes';

const FRAMES_BEFORE_READY = 4;
const FIXED_TIME = 1.234;
const PORTRAIT_FP_REACH = 1.3;
const FOREGROUND_REACH: Record<CamMode, number> = { frame: 1, chase: 0.8, fp: 0.7 };

const params = new URLSearchParams(location.search);
const look = RECIPES[params.get('look') ?? 'dusk-ribbon'];
const out = window as unknown as Record<string, unknown>;
if (!look) {throw new Error(`unknown look ${params.get('look')}`);}
const cam = (params.get('cam') ?? 'frame') as CamMode;
const tierName = (params.get('tier') ?? 'high') as keyof typeof POST_QUALITY;
const quality = POST_QUALITY[tierName] ?? POST_QUALITY.high;
const dpr = Number(params.get('dpr') ?? '1');
const perfFrames = Number(params.get('perf') ?? '8');
const painterlyOn = look.post.painterly !== undefined && quality.paintScale > 0;

const width = window.innerWidth;
const height = window.innerHeight;
const renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(dpr);
renderer.setSize(width, height);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const { scene, camera, samples } = buildScene(look, width / height, cam);
if (look.id.startsWith('painted-glow-')) {addP1Foreground(scene, camera, width / height, cam === 'fp' && width < height ? PORTRAIT_FP_REACH : FOREGROUND_REACH[cam]);}
const post = createPostStack(renderer, scene, camera, look.post, quality);
post.setSize(width, height);
out['__warnings'] = validateLook(look);

let frame = 0;
const tick = (): void => {
  post.render(FIXED_TIME);
  frame++;
  if (frame < FRAMES_BEFORE_READY) {
    requestAnimationFrame(tick);
    return;
  }
  camera.updateMatrixWorld();
  out['__samples'] = Object.fromEntries(samples.map((s) => {
    const p = s.world.clone().project(camera);
    const x = Math.round(((p.x + 1) / 2) * width - s.size / 2);
    const y = Math.round(((1 - p.y) / 2) * height - s.size / 2);
    return [s.name, { x, y, w: s.size, h: s.size, onScreen: x >= 0 && y >= 0 && x + s.size <= width && y + s.size <= height }];
  }));
  out['__perf'] = measurePerf();
  out['__ready'] = true;
};

const probe = params.get('probe');
const renderOnce = (): void => {
  if (probe === 'scene') {renderer.setRenderTarget(null); renderer.render(scene, camera); return;}
  if (probe === 'post') {scene.visible = false;}
  post.render(FIXED_TIME);
};

function measurePerf(): Record<string, number> {
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  renderer.info.autoReset = false;
  renderer.info.reset();
  post.render(FIXED_TIME);
  const calls = renderer.info.render.calls;
  const triangles = renderer.info.render.triangles;
  const times: number[] = [];
  for (let i = 0; i < perfFrames; i++) {
    const t0 = performance.now();
    renderOnce();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  let sceneTexBytes = 0;
  scene.traverse((o) => {
    const map = (o as { material?: { map?: { image?: { width: number; height: number } } } }).material?.map;
    if (map?.image) {sceneTexBytes += map.image.width * map.image.height * 4 * (4 / 3);}
  });
  return {
    calls, triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries,
    sceneTexMB: sceneTexBytes / 1048576, postTargetMB: postTargetMB(Math.round(width * dpr), Math.round(height * dpr), quality, painterlyOn),
    tierMsaa: quality.msaa, tierPaintScale: quality.paintScale, dpr, medianMs: times[Math.floor(times.length / 2)]!, p95Ms: times[Math.floor(times.length * 0.95)]!,
  };
}
void atlasReady.then(tick);
