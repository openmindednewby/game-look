import { type BufferGeometry, Color, Float32BufferAttribute, type Frustum, InstancedMesh, type Material, Matrix4, Matrix3, Sphere, Vector3 } from 'three';
import { levelAt } from '../path-math';

/** A model at two or three levels of detail; `far` may be the same geometry as `near`, `low` is used from `lowFrom` on. */
export interface ModelLevels { readonly near: BufferGeometry; readonly far: BufferGeometry; readonly low?: BufferGeometry }
/** One copy of a model: where it is along the path in metres, its transform and an optional brightness. */
export interface ModelPlace { readonly along: number; readonly matrix: Matrix4; readonly tint?: number }
export interface ModelFieldLook { readonly behind: number; readonly swap: number; readonly lowFrom?: number; readonly reach: number; readonly castShadow?: boolean; readonly growInShare?: number; readonly viewMargin?: number }

export interface ModelField { readonly meshes: readonly InstancedMesh[]; /** Places the copies in reach; with `view`, only those it can see. */ update(along: number, view?: Frustum): void }

/** Many copies of one model along a path in one draw per level of detail: detailed ones near the player, light ones up to `reach`. */
export function createModelField(model: ModelLevels, places: readonly ModelPlace[], material: Material, look: ModelFieldLook): ModelField {
  const sorted = [...places].sort((a, b) => a.along - b.along);
  const make = (geometry: BufferGeometry, shadow: boolean): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, Math.max(1, sorted.length));
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.setColorAt(0, new Color(1, 1, 1));
    return mesh;
  };
  const near = make(model.near, look.castShadow ?? true);
  const far = make(model.far, false);
  const meshes = [near, far, ...(model.low && look.lowFrom !== undefined ? [make(model.low, false)] : [])];
  const limits = meshes.length > 2 ? [look.swap, look.lowFrom ?? look.reach] : [look.swap];
  const tint = new Color();
  const sized = new Matrix4();
  const size = new Vector3();
  model.near.computeBoundingSphere();
  const balls = sorted.map((p) => {
    const ball = (model.near.boundingSphere ?? new Sphere()).clone().applyMatrix4(p.matrix);
    ball.radius += look.viewMargin ?? 0;
    return { p, ball };
  });
  return {
    meshes,
    update(along: number, view?: Frustum): void {
      const count = meshes.map(() => 0);
      for (const { p, ball } of balls) {
        const ahead = p.along - along;
        if (ahead > look.reach) {break;}
        if (ahead < -look.behind || (view && !view.intersectsSphere(ball))) {continue;}
        const k = levelAt(ahead, limits);
        const mesh = meshes[k] ?? far;
        const full = look.growInShare ? Math.min(1, (look.reach - ahead) / (look.reach * look.growInShare)) : 1;
        mesh.setMatrixAt(count[k] ?? 0, full < 1 ? sized.copy(p.matrix).scale(size.setScalar(full)) : p.matrix);
        mesh.setColorAt(count[k] ?? 0, tint.setScalar(p.tint ?? 1));
        count[k] = (count[k] ?? 0) + 1;
      }
      meshes.forEach((mesh, k) => {
        mesh.count = count[k] ?? 0;
        mesh.visible = mesh.count > 0;
        for (const slots of [mesh.instanceMatrix, mesh.instanceColor]) {
          if (!slots || mesh.count === 0) {continue;}
          slots.clearUpdateRanges();
          slots.addUpdateRange(0, mesh.count * slots.itemSize);
          slots.needsUpdate = true;
        }
      });
    },
  };
}

/** Where a straight model point (x to the right, y up, metres along) lands on a path, with the local side and forward directions. */
export type PathFrame = (along: number) => { readonly at: Vector3; readonly side: Vector3; readonly forward: Vector3 };

/** Bends copies of a straight stretch of road (its length runs along -z) end to end onto a path, as one geometry. */
export function bendAlongPath(pieces: readonly { readonly geometry: BufferGeometry; readonly matrix: Matrix4; readonly start: number; readonly mirror?: boolean }[], path: PathFrame): BufferGeometry {
  const out: { position: number[]; normal: number[]; paint: number[]; glowGloss: number[]; air: number[]; index: number[] } = { position: [], normal: [], paint: [], glowGloss: [], air: [], index: [] };
  const v = new Vector3();
  const n = new Vector3();
  for (const piece of pieces) {
    const { geometry: g, matrix } = piece;
    const first = out.position.length / 3;
    const flip = piece.mirror ? -1 : 1;
    const turn = new Matrix3().getNormalMatrix(matrix);
    const [p, q, paint, look, air] = ['position', 'normal', 'paint', 'glowGloss', 'air'].map((name) => g.getAttribute(name));
    if (!p || !q || !paint || !look || !air) {throw new Error('bendAlongPath needs an adopted model');}
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      n.fromBufferAttribute(q, i).applyMatrix3(turn).normalize();
      const f = path(piece.start - v.z);
      const x = v.x * flip;
      out.position.push(f.at.x + f.side.x * x, f.at.y + v.y, f.at.z + f.side.z * x);
      const nx = n.x * flip;
      out.normal.push(f.side.x * nx - f.forward.x * n.z, n.y - f.forward.y * n.z, f.side.z * nx - f.forward.z * n.z);
      out.paint.push(paint.getX(i), paint.getY(i), paint.getZ(i), 1);
      out.glowGloss.push(look.getX(i), look.getY(i));
      out.air.push(air.getX(i), 0);
    }
    const ix = g.getIndex();
    const total = ix ? ix.count : p.count;
    const at = (i: number): number => first + (ix ? ix.getX(i) : i);
    for (let i = 0; i < total; i += 3) {out.index.push(at(i), at(i + (piece.mirror ? 2 : 1)), at(i + (piece.mirror ? 1 : 2)));}
  }
  const result = g3(out.position, out.normal);
  result.setAttribute('paint', new Float32BufferAttribute(out.paint, 4));
  result.setAttribute('glowGloss', new Float32BufferAttribute(out.glowGloss, 2));
  result.setAttribute('air', new Float32BufferAttribute(out.air, 2));
  result.setIndex(out.index);
  return result;

  function g3(position: number[], normal: number[]): BufferGeometry {
    const geometry = pieces[0]?.geometry.clone() as BufferGeometry;
    Object.keys(geometry.attributes).forEach((name) => geometry.deleteAttribute(name));
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}
