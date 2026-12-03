import { CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, type PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { hash1 } from '../organic';

export interface ForegroundFrameOptions {
  readonly color: string;
  readonly rim?: string;
  readonly seed: number;
  readonly aspect: number;
  readonly blurOfHeight: number;
  readonly reach?: number;
  readonly textureHeight?: number;
}

type Ctx = CanvasRenderingContext2D;

const DEFAULT_REACH = 0.5;
const DEFAULT_TEXTURE_HEIGHT = 640;
const FOREGROUND_RENDER_ORDER = 1000;
const MOUND_BUMPS = 7;
const ROOTS = 7;
const FRONDS_PER_SIDE = 4;
const FROND_STEPS = 9;
const RIM_WIDTH_OF_HEIGHT = 0.004;

function leaf(g: Ctx, x: number, y: number, len: number, ang: number, width: number): void {
  const ex = x + Math.cos(ang) * len;
  const ey = y + Math.sin(ang) * len;
  const nx = -Math.sin(ang) * width;
  const ny = Math.cos(ang) * width;
  const mx = (x + ex) / 2;
  const my = (y + ey) / 2 + len * 0.12;
  g.moveTo(x, y);
  g.quadraticCurveTo(mx + nx, my + ny, ex, ey);
  g.quadraticCurveTo(mx - nx, my - ny, x, y);
}

function frond(g: Ctx, x: number, y: number, len: number, ang: number, droop: number, seed: number): void {
  let px = x;
  let py = y;
  for (let i = 0; i < FROND_STEPS; i++) {
    const t = i / FROND_STEPS;
    const a = ang + droop * t * t;
    const nx = px + Math.cos(a) * (len / FROND_STEPS);
    const ny = py + Math.sin(a) * (len / FROND_STEPS);
    const l = len * 0.32 * (1 - t * 0.7) * (0.8 + 0.4 * hash1(seed + i));
    leaf(g, nx, ny, l, a - 0.9, l * 0.22);
    leaf(g, nx, ny, l, a + 0.9, l * 0.22);
    leaf(g, px, py, len / FROND_STEPS, a, len * 0.012);
    px = nx;
    py = ny;
  }
}

function root(g: Ctx, x: number, y: number, len: number, ang: number, w: number): void {
  const ex = x + Math.cos(ang) * len;
  const ey = y + Math.sin(ang) * len;
  const bend = len * 0.25;
  g.moveTo(x - w, y);
  g.bezierCurveTo(x - w * 0.6, y - bend, ex - bend, ey + bend * 0.2, ex, ey);
  g.bezierCurveTo(ex + bend * 0.3, ey + bend * 0.4, x + w * 0.6, y - bend * 0.6, x + w, y);
}

function mound(g: Ctx, w: number, h: number, seed: number, k: number): void {
  g.moveTo(0, h);
  for (let i = 0; i <= MOUND_BUMPS; i++) {
    const t = i / MOUND_BUMPS;
    const edge = Math.abs(t - 0.5) * 2;
    const top = h * (1 - k * (0.05 + 0.2 * edge ** 2.2 + 0.05 * hash1(seed + i)));
    g.quadraticCurveTo(w * (t - 0.5 / MOUND_BUMPS), top - h * 0.04 * hash1(seed + i + 20), w * t, top);
  }
  g.lineTo(w, h);
  g.closePath();
}

function paintShapes(g: Ctx, w: number, h: number, seed: number, reach: number): void {
  const k = reach * 2;
  mound(g, w, h, seed, k);
  for (let i = 0; i < ROOTS; i++) {
    const left = i % 2 === 0;
    const x = left ? w * 0.1 * hash1(seed + i * 3) : w * (1 - 0.1 * hash1(seed + i * 3));
    const ang = left ? -1.1 - 0.4 * hash1(seed + i) : -2.0 + 0.4 * hash1(seed + i);
    root(g, x, h, h * k * (0.25 + 0.2 * hash1(seed + i * 5)), ang, w * 0.03);
  }
  for (let i = 0; i < FRONDS_PER_SIDE; i++) {
    const y = h * (0.05 + 0.3 * hash1(seed + 40 + i));
    const len = Math.min(w, h) * k * (0.3 + 0.15 * hash1(seed + 50 + i));
    frond(g, 0, y, len, 0.2 + 0.3 * hash1(seed + 60 + i), 0.9, seed + i * 13);
    frond(g, w, y + h * 0.06, len, Math.PI - 0.2 - 0.3 * hash1(seed + 70 + i), -0.9, seed + i * 17);
  }
}

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Paints a dark, blurred near-camera frame (roots, mound, side fronds) onto a canvas texture. */
export function paintForegroundFrame(o: ForegroundFrameOptions): CanvasTexture {
  const h = o.textureHeight ?? DEFAULT_TEXTURE_HEIGHT;
  const w = Math.round(h * o.aspect);
  const [shapes, sg] = canvas(w, h);
  sg.fillStyle = o.color;
  sg.beginPath();
  paintShapes(sg, w, h, o.seed, o.reach ?? DEFAULT_REACH);
  sg.fill();
  const [out, g] = canvas(w, h);
  if (o.rim) {
    const d = h * RIM_WIDTH_OF_HEIGHT;
    g.filter = `blur(${Math.max(1, o.blurOfHeight * h * 0.25)}px)`;
    for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d]] as const) {g.drawImage(shapes, dx, dy);}
    g.filter = 'none';
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = o.rim;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  g.filter = `blur(${o.blurOfHeight * h}px)`;
  g.drawImage(shapes, 0, 0);
  g.filter = 'none';
  const tex = new CanvasTexture(out);
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  return tex;
}

/** A full-screen plane carrying a foreground frame texture; place it with fitToCamera. */
export function createForegroundFrame(o: ForegroundFrameOptions): Mesh {
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({
    map: paintForegroundFrame(o), transparent: true, depthTest: false, depthWrite: false, fog: false,
  }));
  mesh.renderOrder = FOREGROUND_RENDER_ORDER;
  mesh.frustumCulled = false;
  return mesh;
}

/** Places a unit plane `distance` in front of the camera, scaled to exactly fill its view. */
export function fitToCamera(mesh: Mesh, camera: PerspectiveCamera, distance: number): void {
  camera.updateMatrixWorld();
  const hgt = 2 * distance * Math.tan((camera.fov * Math.PI) / 360);
  mesh.scale.set(hgt * camera.aspect, hgt, 1);
  mesh.position.copy(camera.position).add(new Vector3(0, 0, -distance).applyQuaternion(camera.quaternion));
  mesh.quaternion.copy(camera.quaternion);
}
