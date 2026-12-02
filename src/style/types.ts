import type { Vec3 } from '../types';

export type { Vec3 };

export type PartKind = 'ball' | 'capsule' | 'cone' | 'box' | 'cylinder' | 'torus' | 'octa';

export type BoneName = 'hips' | 'chest' | 'head' | 'armL' | 'foreL' | 'armR' | 'foreR' | 'thighL' | 'shinL' | 'thighR' | 'shinR';

export interface PartRecipe {
  readonly kind: PartKind;
  readonly size: Vec3;
  readonly at?: Vec3;
  readonly rot?: Vec3;
  readonly color: string;
  readonly glow?: number;
  readonly bone?: BoneName;
  readonly mirror?: boolean;
  readonly seg?: number;
}

export interface HaloRecipe {
  readonly at: Vec3;
  readonly color: string;
  readonly size: number;
}

export interface RigRecipe {
  readonly foot: number;
  readonly legUpper: number;
  readonly legLower: number;
  readonly waist: number;
  readonly chest: number;
  readonly neck: number;
  readonly shoulder: number;
  readonly armUpper: number;
  readonly hipWidth: number;
}

export interface GaitRecipe {
  readonly stride: number;
  readonly knee: number;
  readonly armSwing: number;
  readonly lean: number;
  readonly bounce: number;
}

export interface HeroRecipe {
  readonly name: string;
  readonly key: string;
  readonly rig: RigRecipe;
  readonly gait: GaitRecipe;
  readonly parts: readonly PartRecipe[];
  readonly halos?: readonly HaloRecipe[];
}

export interface PropRecipe {
  readonly name: string;
  readonly parts: readonly PartRecipe[];
  readonly halos?: readonly HaloRecipe[];
  readonly shadow?: number;
}

export interface HazardRecipe extends PropRecipe {
  readonly danger: string;
}

export interface ShadeRecipe {
  readonly bands: number;
  readonly wrap: number;
  readonly rim: { readonly color: string; readonly power: number; readonly strength: number };
  readonly spec: number;
  readonly flat: boolean;
  readonly outline: { readonly color: string; readonly width: number } | null;
  readonly glowBoost: number;
  readonly shadowTint: string;
  readonly seg?: number;
}

export interface PropScatter {
  readonly prop: PropRecipe;
  readonly count: number;
  readonly spread: readonly [number, number];
  readonly scale: readonly [number, number];
}

export interface EnvRecipe {
  readonly sky: { readonly zenith: string; readonly horizon: string; readonly ground: string; readonly sunDir: Vec3; readonly sunColor: string; readonly sunSize: number };
  readonly fog: { readonly color: string; readonly near: number; readonly far: number };
  readonly key: { readonly dir: Vec3; readonly color: string; readonly intensity: number };
  readonly ambient: { readonly sky: string; readonly ground: string };
  readonly track: { readonly width: number; readonly edge: number; readonly colors: readonly [string, string]; readonly edgeColor: string; readonly edgeGlow: number; readonly bend: number };
  readonly ground: readonly [string, string];
  readonly hills: number;
  readonly props: readonly PropScatter[];
  readonly motes: { readonly color: string; readonly count: number; readonly size: number };
}

export interface FxRecipe {
  readonly additive: boolean;
  readonly trail: { readonly from: string; readonly to: string; readonly width: number; readonly length: number };
  readonly burst: { readonly colors: readonly string[]; readonly count: number; readonly radius: number; readonly size: number };
}

export interface StyleRecipe {
  readonly id: string;
  readonly name: string;
  readonly exposure: number;
  readonly shade: ShadeRecipe;
  readonly hero: HeroRecipe;
  readonly hazards: readonly [HazardRecipe, HazardRecipe];
  readonly env: EnvRecipe;
  readonly fx: FxRecipe;
}
