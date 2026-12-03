import { type Bone, Euler, MathUtils, Quaternion, type Skeleton, Vector3 } from 'three';

/** Degrees about the model's own axes (x right, y up, z back), per bone name; missing bones stay at rest. */
export type ModelPose = Readonly<Record<string, readonly [x: number, y: number, z: number]>>;

export interface ModelRig {
  /** Sets every bone; turns are in model axes and carry on to child bones. */
  pose(pose: ModelPose): void;
  bone(name: string): Bone;
}

/** Poses a skinned model in readable model-space degrees, whatever way its bones point at rest. Call before anything moves the model. */
export function createModelRig(skeleton: Skeleton): ModelRig {
  const rest = new Map<string, { bone: Bone; parent: Quaternion; own: Quaternion }>();
  for (const bone of skeleton.bones) {
    bone.updateWorldMatrix(true, false);
    const own = bone.getWorldQuaternion(new Quaternion());
    const parent = bone.parent ? bone.parent.getWorldQuaternion(new Quaternion()) : new Quaternion();
    rest.set(bone.name, { bone, parent: parent.invert(), own });
  }
  const turn = new Quaternion();
  const euler = new Euler();
  return {
    pose(pose: ModelPose): void {
      rest.forEach(({ bone, parent, own }, name) => {
        const [x, y, z] = pose[name] ?? [0, 0, 0];
        turn.setFromEuler(euler.set(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z), 'YXZ'));
        bone.quaternion.copy(parent).multiply(turn).multiply(own);
      });
    },
    bone(name: string): Bone {
      const found = rest.get(name);
      if (!found) {throw new Error(`model has no bone ${name}`);}
      return found.bone;
    },
  };
}

/** Lowest world height of the named bones, to keep feet on the ground. */
export function lowestBone(rig: ModelRig, names: readonly string[]): number {
  const p = new Vector3();
  return Math.min(...names.map((n) => rig.bone(n).getWorldPosition(p).y));
}
