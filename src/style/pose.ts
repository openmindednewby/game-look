import type { BoneName, GaitRecipe, PartRecipe, Vec3 } from './types';

const TAU = Math.PI * 2;
const ELBOW = -1.2;
const ARM_OUT = 0.15;
const KNEE_REST = 0.35;
const HIP_TWIST = 0.15;
const CHEST_TWIST = 0.25;
const HEAD_COUNTER = 0.6;
const STAND_ARM_OUT = 0.12;

export interface Pose {
  readonly rot: Readonly<Record<BoneName, Vec3>>;
  readonly lift: number;
}

/** A neutral standing pose for turnarounds. */
export function standPose(): Pose {
  const z: Vec3 = [0, 0, 0];
  return {
    lift: 0,
    rot: { hips: z, chest: z, head: z, armL: [0, 0, STAND_ARM_OUT], foreL: z, armR: [0, 0, -STAND_ARM_OUT], foreR: z, thighL: z, shinL: z, thighR: z, shinR: z },
  };
}

/** The run cycle at phase 0..1 (periodic): legs and arms opposed, knees fold on the recovery swing. */
export function runPose(phase: number, g: GaitRecipe): Pose {
  const a = phase * TAU;
  const s = Math.sin(a);
  const c = Math.cos(a);
  const knee = (k: number): number => g.knee * (KNEE_REST + (1 - KNEE_REST) * Math.max(0, k));
  return {
    lift: g.bounce * Math.abs(c),
    rot: {
      hips: [0, HIP_TWIST * s, 0],
      chest: [g.lean, -CHEST_TWIST * s, 0],
      head: [-g.lean * HEAD_COUNTER, 0, 0],
      thighL: [-g.stride * s, 0, 0],
      shinL: [knee(c), 0, 0],
      thighR: [g.stride * s, 0, 0],
      shinR: [knee(-c), 0, 0],
      armL: [g.armSwing * s, 0, ARM_OUT],
      foreL: [ELBOW, 0, 0],
      armR: [-g.armSwing * s, 0, -ARM_OUT],
      foreR: [ELBOW, 0, 0],
    },
  };
}

/** A limb segment hanging down its bone, mirrored to the R side by default. */
export function limb(bone: BoneName, length: number, radius: number, color: string, extra: Partial<PartRecipe> = {}): PartRecipe {
  return { kind: 'capsule', bone, at: [0, -length / 2, 0], size: [radius, length / 2 + radius, radius], color, mirror: true, ...extra };
}

/** Deterministic 0..1 random stream (mulberry32). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
