import { PCFSoftShadowMap, WebGLRenderer } from 'three';
import { validateLook } from '../src';
import { createPostStack } from '../src/three';
import { RECIPES } from './recipes';
import { addP1Foreground } from './scene-p1';
import { buildScene } from './scenes';

const FRAMES_BEFORE_READY = 4;
const FIXED_TIME = 1.234;

const params = new URLSearchParams(location.search);
const look = RECIPES[params.get('look') ?? 'dusk-ribbon'];
const out = window as unknown as Record<string, unknown>;
if (!look) {throw new Error(`unknown look ${params.get('look')}`);}

const width = window.innerWidth;
const height = window.innerHeight;
const renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(width, height);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const { scene, camera, samples } = buildScene(look, width / height);
if (look.id === 'painted-glow-p1') {addP1Foreground(scene, camera, width / height);}
const post = createPostStack(renderer, scene, camera, look.post);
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
  out['__ready'] = true;
};
tick();
