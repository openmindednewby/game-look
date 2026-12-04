import { seeded } from './style/pose';

type Vec = readonly [number, number, number];
const GOLDEN = Math.PI * (1 + Math.sqrt(5));

export interface TuftBall {
  readonly count: number;
  readonly radius: number;
  readonly coreShare: number;
  readonly fan: number;
  readonly cup: number;
  readonly sides: number;
  readonly bite?: { readonly toward: Vec; readonly cos: number; readonly ragged?: number };
  readonly seed: number;
}

export interface TuftMesh { readonly position: number[]; readonly axis: number[]; readonly hair: number[]; readonly shade: number[]; readonly index: number[] }

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const along = (a: Vec, k: number, b: Vec, q: number, c: Vec, r: number): Vec => [a[0] * k + b[0] * q + c[0] * r, a[1] * k + b[1] * q + c[1] * r, a[2] * k + b[2] * q + c[2] * r];

/** Adds one seed standing at `from` along `dir`: a stem and a fan of hairs on its end. */
export function addTuft(mesh: TuftMesh, seed: { readonly from: Vec; readonly dir: Vec; readonly stem: number; readonly fan: number; readonly cup: number; readonly sides: number; readonly spin: number; readonly shade: number }): void {
  const d = unit(seed.dir);
  const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const w = cross(d, u);
  const tip = along(seed.from, 1, d, seed.stem, d, 0);
  const first = mesh.position.length / 3;
  const put = (p: Vec, hair: Vec): void => { mesh.position.push(...p); mesh.axis.push(...d); mesh.hair.push(...hair); mesh.shade.push(seed.shade); };
  for (const side of [-1, 1]) { put(seed.from, [0, 0, side]); put(tip, [1, 0, side]); }
  mesh.index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  put(tip, [0.5, 0.5, 0]);
  for (let i = 0; i < seed.sides; i++) {
    const a = (i / seed.sides) * Math.PI * 2 + seed.spin;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const rim = along(u, c * seed.fan, w, s * seed.fan, d, seed.cup * seed.fan);
    put([tip[0] + rim[0], tip[1] + rim[1], tip[2] + rim[2]], [0.5 + c * 0.5, 0.5 + s * 0.5, 0]);
    mesh.index.push(first + 4, first + 5 + i, first + 5 + ((i + 1) % seed.sides));
  }
}

export const emptyTufts = (): TuftMesh => ({ position: [], axis: [], hair: [], shade: [], index: [] });

/** Positions part of the way from one tuft mesh to another built with the same counts, such as a crown folding into a cone. */
export function mixTufts(from: TuftMesh, to: TuftMesh, share: number): number[] {
  if (from.position.length !== to.position.length) {throw new Error('mixTufts needs two meshes with the same counts');}
  return from.position.map((v, i) => v + ((to.position[i] ?? v) - v) * share);
}

/** Evenly spread seeds on a ball around the origin. */
export function tuftBall(ball: TuftBall): TuftMesh {
  const mesh = emptyTufts();
  const rnd = seeded(ball.seed);
  const bite = ball.bite ? unit(ball.bite.toward) : null;
  for (let i = 0; i < ball.count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / ball.count);
    const dir: Vec = [Math.cos(GOLDEN * i) * Math.sin(phi), Math.cos(phi), Math.sin(GOLDEN * i) * Math.sin(phi)];
    const size = 0.9 + 0.2 * rnd();
    const [spin, shade] = [rnd() * 6, 0.75 + 0.4 * rnd()];
    if (bite && ball.bite && dir[0] * bite[0] + dir[1] * bite[1] + dir[2] * bite[2] > ball.bite.cos + (ball.bite.ragged ? ball.bite.ragged * (rnd() - 0.35) : 0)) {continue;}
    const start = ball.radius * ball.coreShare;
    addTuft(mesh, { from: [dir[0] * start, dir[1] * start, dir[2] * start], dir, stem: ball.radius * (0.86 + 0.06 * rnd()) - start, fan: ball.fan * size, cup: ball.cup, sides: ball.sides, spin, shade });
  }
  return mesh;
}
