import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Matrix4, OctahedronGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { BoneName, PartKind, PartRecipe, Pose, RigRecipe } from '../../style';

type BoneKey = BoneName | 'root';
const ATTRS = ['position', 'normal', 'aColor', 'aGlow'] as const;
const MIRROR: Readonly<Partial<Record<BoneName, BoneName>>> = { armL: 'armR', foreL: 'foreR', thighL: 'thighR', shinL: 'shinR' };
const TORUS_TUBE = 0.3;

function unitGeometry(kind: PartKind, seg: number): BufferGeometry {
  switch (kind) {
    case 'ball': return new SphereGeometry(1, seg * 2, seg);
    case 'capsule': return new CapsuleGeometry(0.5, 1, Math.max(2, Math.round(seg / 2)), seg * 2).scale(2, 1, 2);
    case 'cone': return new ConeGeometry(1, 2, seg * 2);
    case 'box': return new BoxGeometry(2, 2, 2);
    case 'cylinder': return new CylinderGeometry(1, 1, 2, seg * 2);
    case 'torus': return new TorusGeometry(1, TORUS_TUBE, seg, seg * 3);
    default: return new OctahedronGeometry(1, 0);
  }
}

function partMatrix(p: PartRecipe, mirror: boolean): Matrix4 {
  const at = p.at ?? [0, 0, 0];
  const rot = p.rot ?? [0, 0, 0];
  const s = mirror ? -1 : 1;
  const q = new Quaternion().setFromEuler(new Euler(rot[0], rot[1] * s, rot[2] * s));
  return new Matrix4().compose(new Vector3(at[0] * s, at[1], at[2]), q, new Vector3(p.size[0], p.size[1], p.size[2]));
}

/** Converts a geometry to flat-coloured triangles carrying the aColor and aGlow attributes the style material reads. */
export function paintGeometry(g: BufferGeometry, color: string, glow: number): BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.deleteAttribute('uv');
  const n = ng.getAttribute('position').count;
  const c = new Color(color);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {col.set([c.r, c.g, c.b], i * 3);}
  ng.setAttribute('aColor', new BufferAttribute(col, 3));
  ng.setAttribute('aGlow', new BufferAttribute(new Float32Array(n).fill(glow), 1));
  return ng;
}

/** Concatenates painted geometries into one draw. */
export function mergeParts(geoms: readonly BufferGeometry[]): BufferGeometry {
  const out = new BufferGeometry();
  ATTRS.forEach((name) => {
    const size = name === 'aGlow' ? 1 : 3;
    const total = geoms.reduce((t, g) => t + g.getAttribute(name).array.length, 0);
    const arr = new Float32Array(total);
    let off = 0;
    geoms.forEach((g) => {
      const a = g.getAttribute(name).array;
      arr.set(a, off);
      off += a.length;
    });
    out.setAttribute(name, new BufferAttribute(arr, size));
  });
  out.computeBoundingSphere();
  return out;
}

/** World matrices of the biped bones for a rig in a pose. */
export function boneMatrices(rig: RigRecipe, pose: Pose): Record<BoneKey, Matrix4> {
  const R = (b: BoneName): Matrix4 => {
    const r = pose.rot[b];
    return new Matrix4().makeRotationFromEuler(new Euler(r[0], r[1], r[2]));
  };
  const T = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
  const hips = T(0, rig.foot + rig.legLower + rig.legUpper + pose.lift, 0).multiply(R('hips'));
  const chest = hips.clone().multiply(T(0, rig.waist, 0)).multiply(R('chest'));
  const head = chest.clone().multiply(T(0, rig.chest + rig.neck, 0)).multiply(R('head'));
  const arm = (side: number, b: BoneName): Matrix4 => chest.clone().multiply(T(side * rig.shoulder, rig.chest, 0)).multiply(R(b));
  const fore = (m: Matrix4, b: BoneName): Matrix4 => m.clone().multiply(T(0, -rig.armUpper, 0)).multiply(R(b));
  const thigh = (side: number, b: BoneName): Matrix4 => hips.clone().multiply(T(side * rig.hipWidth, 0, 0)).multiply(R(b));
  const shin = (m: Matrix4, b: BoneName): Matrix4 => m.clone().multiply(T(0, -rig.legUpper, 0)).multiply(R(b));
  const armL = arm(1, 'armL');
  const armR = arm(-1, 'armR');
  const thighL = thigh(1, 'thighL');
  const thighR = thigh(-1, 'thighR');
  return {
    root: new Matrix4(), hips, chest, head, armL, armR, thighL, thighR,
    foreL: fore(armL, 'foreL'), foreR: fore(armR, 'foreR'), shinL: shin(thighL, 'shinL'), shinR: shin(thighR, 'shinR'),
  };
}

function placeParts(parts: readonly PartRecipe[], boneOf: (b: BoneKey) => Matrix4, seg: number): BufferGeometry {
  const out: BufferGeometry[] = [];
  const place = (p: PartRecipe, bone: BoneKey, mirror: boolean): void => {
    const g = unitGeometry(p.kind, p.seg ?? seg);
    g.applyMatrix4(boneOf(bone).clone().multiply(partMatrix(p, mirror)));
    out.push(paintGeometry(g, p.color, p.glow ?? 0));
  };
  parts.forEach((p) => {
    place(p, p.bone ?? 'root', false);
    if (p.mirror) {place(p, p.bone ? (MIRROR[p.bone] ?? p.bone) : 'root', true);}
  });
  return mergeParts(out);
}

/** One merged geometry of a character's parts on its posed rig. */
export function heroGeometry(parts: readonly PartRecipe[], rig: RigRecipe, pose: Pose, seg: number): BufferGeometry {
  const bones = boneMatrices(rig, pose);
  return placeParts(parts, (k) => bones[k], seg);
}

/** One merged geometry of a static model's parts. */
export function staticGeometry(parts: readonly PartRecipe[], seg: number): BufferGeometry {
  const id = new Matrix4();
  return placeParts(parts, () => id, seg);
}
