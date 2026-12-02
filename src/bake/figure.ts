import type { Blob, FigurePose, FigureRig, Silhouette, SpriteVec, StrokeSeg } from './types';

const DEG = Math.PI / 180;

export interface PoseOptions {
  readonly flip?: boolean;
  readonly lift?: number;
  readonly hide?: readonly string[];
}

interface Placed { readonly a: SpriteVec; readonly b: SpriteVec; readonly deg: number }

const lerp = (p: Placed, t: number): SpriteVec => [p.a[0] + (p.b[0] - p.a[0]) * t, p.a[1] + (p.b[1] - p.a[1]) * t];

/** Poses a figure rig into strokes and blobs; bone angles add down the chain from the root. */
export function poseFigure(rig: FigureRig, pose: FigurePose, aspect = 1, options: PoseOptions = {}): Silhouette {
  const placed = new Map<string, Placed>();
  const hidden = new Set(options.hide ?? []);
  const mx = (v: SpriteVec): SpriteVec => (options.flip ? [1 - v[0], v[1]] : v);
  const segs: StrokeSeg[] = [];
  for (const bone of rig.bones) {
    const parent = bone.parent === undefined ? undefined : placed.get(bone.parent);
    if (bone.parent !== undefined && !parent) {throw new Error(`bone ${bone.id} comes before its parent ${bone.parent}`);}
    const a: SpriteVec = parent ? lerp(parent, bone.at ?? 1) : [rig.root[0], rig.root[1] + (options.lift ?? 0)];
    const deg = (parent?.deg ?? 0) + (pose[bone.id] ?? bone.angle ?? 0);
    const b: SpriteVec = [a[0] + (Math.sin(deg * DEG) * bone.length) / aspect, a[1] + Math.cos(deg * DEG) * bone.length];
    placed.set(bone.id, { a, b, deg });
    if (!hidden.has(bone.id)) {segs.push({ a: mx(a), b: mx(b), ra: bone.ra, rb: bone.rb });}
  }
  const blobs: Blob[] = (rig.blobs ?? []).flatMap((m) => {
    const on = placed.get(m.bone);
    if (!on || hidden.has(m.bone)) {return [];}
    const c = lerp(on, m.at);
    return [{ at: mx([c[0] + (m.off?.[0] ?? 0), c[1] + (m.off?.[1] ?? 0)]), r: m.r }];
  });
  return { segs, blobs };
}

export interface GaitBones {
  readonly torso: string;
  readonly thighs: readonly [string, string];
  readonly shins: readonly [string, string];
  readonly arms: readonly [string, string];
  readonly forearms?: readonly [string, string];
}

export interface Gait {
  readonly strideDeg: number;
  readonly kneeDeg: number;
  readonly armDeg: number;
  readonly leanDeg: number;
  readonly bobShareOfHeight: number;
}

export interface CycleFrame {
  readonly pose: FigurePose;
  readonly lift: number;
}

const FOREARM_BEND_DEG = -50;

/** Evenly spaced frames of a looping biped run for a rig facing +x; legs and arms swing in opposite phase. */
export function runCycle(frames: number, gait: Gait, bones: GaitBones): CycleFrame[] {
  return Array.from({ length: frames }, (_, f) => {
    const p = (f / frames) * Math.PI * 2;
    const pose: Record<string, number> = { [bones.torso]: gait.leanDeg };
    [0, 1].forEach((side) => {
      const q = p + side * Math.PI;
      pose[bones.thighs[side] as string] = 180 - gait.strideDeg * Math.sin(q) - gait.leanDeg;
      pose[bones.shins[side] as string] = gait.kneeDeg * (0.15 + 0.85 * Math.max(0, Math.cos(q)));
      pose[bones.arms[side] as string] = 180 + gait.armDeg * Math.sin(q) - gait.leanDeg;
      if (bones.forearms) {pose[bones.forearms[side] as string] = FOREARM_BEND_DEG;}
    });
    return { pose, lift: gait.bobShareOfHeight * Math.abs(Math.cos(p)) };
  });
}
