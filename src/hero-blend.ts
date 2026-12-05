/** The run state a pose blend reads; a subset of a skin contract's run frame. */
export interface BlendFrame {
  readonly boost: number;
  readonly drift: number;
  readonly height: number;
  readonly sinceHit: number;
}

type Turn = readonly [x: number, y: number, z: number];

/** A pose as data: recipe channels and bone turns in degrees. */
export interface BlendPose {
  readonly channels?: Readonly<Record<string, number>>;
  readonly bones?: Readonly<Record<string, Turn>>;
}

/** The key poses; `jump` falls back to `run`. */
export interface BlendPoses {
  readonly run: BlendPose;
  readonly boost: BlendPose;
  readonly drift: BlendPose;
  readonly hit: BlendPose;
  readonly jump?: BlendPose;
}

/** How strongly each key pose shows, 0..1, and which side a drift goes (-1 or 1). */
export interface PoseWeights {
  readonly jump: number;
  readonly drift: number;
  readonly boost: number;
  readonly hit: number;
  readonly side: number;
}

/** Seconds a hit pose takes to fade and the height at which the jump pose is full. */
export interface BlendTuning {
  readonly hitSeconds: number;
  readonly jumpHeight: number;
}

export const DEFAULT_BLEND_TUNING: BlendTuning = { hitSeconds: 0.6, jumpHeight: 1.5 };

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Weights the key poses from the run state: boost and |drift| as given, jump from height, hit fading after the hit. */
export function poseWeights(frame: BlendFrame, tuning: BlendTuning = DEFAULT_BLEND_TUNING): PoseWeights {
  const fresh = frame.sinceHit >= 0 && frame.sinceHit < tuning.hitSeconds;
  return {
    jump: clamp01(frame.height / tuning.jumpHeight),
    drift: clamp01(Math.abs(frame.drift)),
    boost: clamp01(frame.boost),
    hit: fresh ? 1 - frame.sinceHit / tuning.hitSeconds : 0,
    side: frame.drift < 0 ? -1 : 1,
  };
}

interface Layer {
  readonly pose: BlendPose;
  readonly weight: number;
  readonly sided: boolean;
}

const layers = (poses: BlendPoses, w: PoseWeights): Layer[] => [
  { pose: poses.jump ?? poses.run, weight: w.jump, sided: false },
  { pose: poses.drift, weight: w.drift, sided: true },
  { pose: poses.boost, weight: w.boost, sided: false },
  { pose: poses.hit, weight: w.hit, sided: false },
];

const keysOf = (records: readonly (Readonly<Record<string, unknown>> | undefined)[]): Set<string> =>
  new Set(records.flatMap((r) => Object.keys(r ?? {})));

/** Blends recipe channels run, jump, drift, boost, hit in that order; `signed` channels flip with the drift side. */
export function blendChannels(poses: BlendPoses, w: PoseWeights, signed: readonly string[] = []): Record<string, number> {
  const stack = layers(poses, w);
  const out: Record<string, number> = {};
  for (const name of keysOf([poses.run.channels, ...stack.map((l) => l.pose.channels)])) {
    const rest = poses.run.channels?.[name] ?? 0;
    out[name] = stack.reduce((value, l) => {
      const flip = l.sided && signed.includes(name) ? w.side : 1;
      const target = (l.pose.channels?.[name] ?? rest) * flip;
      return value + (target - value) * l.weight;
    }, rest);
  }
  return out;
}

/** Blends bone turns in the same order as channels; a bone a pose leaves out keeps its run turn. */
export function blendBones(poses: BlendPoses, w: PoseWeights): Record<string, Turn> {
  const stack = layers(poses, w);
  const out: Record<string, Turn> = {};
  for (const name of keysOf([poses.run.bones, ...stack.map((l) => l.pose.bones)])) {
    const rest: Turn = poses.run.bones?.[name] ?? [0, 0, 0];
    out[name] = stack.reduce<Turn>((value, l) => {
      const target = l.pose.bones?.[name] ?? rest;
      return [0, 1, 2].map((i) => (value[i] as number) + ((target[i] as number) - (value[i] as number)) * l.weight) as unknown as Turn;
    }, rest);
  }
  return out;
}
