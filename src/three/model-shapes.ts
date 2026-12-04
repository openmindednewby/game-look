import { type BufferAttribute, Float32BufferAttribute, Matrix3, Matrix4, type SkinnedMesh, Vector3 } from 'three';
import { must } from '../must';
import { shapedNormal } from '../tube-shape';

type Point = readonly [x: number, y: number, z: number];

/** Moves one point of the resting model, in metres on the model's own axes; `bone` is the bone that holds it most. */
export type ModelShape = (p: Point, bone: string) => Point;

export interface ModelShapes<Name extends string> {
  /** How far the model is in each shape, 0 to 1; shapes add up. */
  set(shares: Readonly<Partial<Record<Name, number>>>): void;
}

/** Gives a skinned model extra shapes to blend to before its bones move it. Call while the model is at rest and its root is at the origin. */
export function addModelShapes<Name extends string>(mesh: SkinnedMesh, shapes: Readonly<Record<Name, ModelShape>>): ModelShapes<Name> {
  const { geometry, skeleton } = mesh;
  const read = (name: string): BufferAttribute => must(geometry.getAttribute(name)) as BufferAttribute;
  const [position, normal, index, weight] = [read('position'), read('normal'), read('skinIndex'), read('skinWeight')];
  const first = must(skeleton.bones[0]);
  first.updateWorldMatrix(true, false);
  const unpack = new Matrix4().multiplyMatrices(first.matrixWorld, must(skeleton.boneInverses[0])).multiply(mesh.bindMatrix);
  const pack = unpack.clone().invert();
  const normalOut = new Matrix3().getNormalMatrix(unpack);
  const normalIn = normalOut.clone().invert();
  const names = Object.keys(shapes) as Name[];
  const [p, n, v] = [new Vector3(), new Vector3(), new Vector3()];
  const holder = (i: number): string => {
    const most = [1, 2, 3].reduce((best, k) => (weight.getComponent(i, k) > weight.getComponent(i, best) ? k : best), 0);
    return must(skeleton.bones[index.getComponent(i, most)]).name;
  };
  const made = names.map((name) => {
    const moved = new Float32Array(position.count * 3);
    const faced = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const held = holder(i);
      const shape = (at: Point): Point => shapes[name](at, held);
      p.fromBufferAttribute(position, i).applyMatrix4(unpack);
      n.fromBufferAttribute(normal, i).applyMatrix3(normalOut).normalize();
      const at: Point = [p.x, p.y, p.z];
      const facing: Point = [n.x, n.y, n.z];
      v.set(...shape(at)).applyMatrix4(pack).sub(p.fromBufferAttribute(position, i)).toArray(moved, i * 3);
      v.set(...shapedNormal(shape, at, facing)).applyMatrix3(normalIn).normalize().sub(n.fromBufferAttribute(normal, i)).toArray(faced, i * 3);
    }
    return { moved: new Float32BufferAttribute(moved, 3), faced: new Float32BufferAttribute(faced, 3) };
  });
  geometry.morphAttributes.position = made.map((m) => m.moved);
  geometry.morphAttributes.normal = made.map((m) => m.faced);
  geometry.morphTargetsRelative = true;
  mesh.updateMorphTargets();
  const influences = must(mesh.morphTargetInfluences);
  return { set: (shares): void => { names.forEach((name, i) => {influences[i] = shares[name] ?? 0;}); } };
}
