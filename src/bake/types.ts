/** A 2-D point or direction in sprite space: x across 0..1 of the width, y up 0..1 of the height. */
export type SpriteVec = readonly [number, number];

/** One tapered stroke: a segment whose radius (a share of the sprite width) runs from ra at a to rb at b. */
export interface StrokeSeg {
  readonly a: SpriteVec;
  readonly b: SpriteVec;
  readonly ra: number;
  readonly rb: number;
}

/** A round blob: centre and radius as a share of the sprite width. */
export interface Blob {
  readonly at: SpriteVec;
  readonly r: number;
}

/** A shape as a smooth union of tapered strokes and blobs. */
export interface Silhouette {
  readonly segs: readonly StrokeSeg[];
  readonly blobs: readonly Blob[];
}

/** Bent, tapering column with side branches and flared roots (tree trunk, stalk, pillar). */
export interface TrunkShape {
  readonly kind: 'trunk';
  readonly seed: number;
  readonly lean: number;
  readonly bend: number;
  readonly base: number;
  readonly tip: number;
  readonly branches: number;
  readonly roots: number;
}

/** Lobed cloud of blobs inside an ellipse (canopy, bush, cloud, smoke). */
export interface CanopyShape {
  readonly kind: 'canopy';
  readonly seed: number;
  readonly lobes: number;
  readonly squash: number;
}

/** Curved blades from one base (grass, fronds, feathers, flames). */
export interface TuftShape {
  readonly kind: 'tuft';
  readonly seed: number;
  readonly blades: number;
  readonly spread: number;
  readonly curl: number;
  readonly width: number;
}

/** Straight spikes fanned from a base body (thorns, crystals, spines). */
export interface FanShape {
  readonly kind: 'fan';
  readonly seed: number;
  readonly spikes: number;
  readonly spread: number;
  readonly width: number;
  readonly body: number;
}

/** A shape given directly as strokes and blobs. */
export interface CustomShape extends Silhouette {
  readonly kind: 'custom';
}

/** One bone of a 2-D figure rig: length in shares of the sprite height, radii in shares of its width. */
export interface Bone {
  readonly id: string;
  /** Parent bone id; it must come earlier in the list. The root bone has none. */
  readonly parent?: string;
  /** Where on the parent the bone starts, 0 (parent start) to 1 (parent end, the default). */
  readonly at?: number;
  readonly length: number;
  readonly ra: number;
  readonly rb: number;
  /** Rest angle in degrees relative to the parent (root: absolute, 0 = up, positive = toward +x). */
  readonly angle?: number;
}

/** A round mass carried by a bone (head, hand, belly), placed along it and offset in sprite space. */
export interface BoneBlob {
  readonly bone: string;
  readonly at: number;
  readonly r: number;
  readonly off?: SpriteVec;
}

/** A skeleton whose posed bones become tapered strokes: one rig gives turnarounds, poses and run cycles. */
export interface FigureRig {
  readonly root: SpriteVec;
  readonly bones: readonly Bone[];
  readonly blobs?: readonly BoneBlob[];
}

/** Bone angles in degrees overriding the rest angles. */
export type FigurePose = Readonly<Record<string, number>>;

/** A posed figure rig as a shape; aspect is the sprite width over its height. */
export interface FigureShape {
  readonly kind: 'figure';
  readonly rig: FigureRig;
  readonly pose: FigurePose;
  readonly aspect: number;
  readonly flip?: boolean;
  readonly lift?: number;
  readonly hide?: readonly string[];
}

export type ShapeRecipe = TrunkShape | CanopyShape | TuftShape | FanShape | CustomShape | FigureShape;

/** How a silhouette is painted: two-value body with grain, a rim on the lit side, an optional ink outline. */
export interface PaintRecipe {
  readonly light: string;
  readonly shadow: string;
  readonly rim: string;
  /** Direction toward the key light in sprite space; edges facing it get the rim. */
  readonly rimDir: SpriteVec;
  /** Rim band width in pixels. */
  readonly rimWidth: number;
  readonly rimStrength: number;
  readonly outline?: string;
  readonly outlineWidth?: number;
  /** Pixels of noise added to the edge so no outline runs straight. */
  readonly edgeNoise: number;
  /** Grain cell size in pixels along x and y (stretch one axis for bark or veins) and its weight 0..1. */
  readonly grain: { readonly scale: SpriteVec; readonly amount: number };
  /** Lighten toward the top 0..1. */
  readonly topLight: number;
  /** Smooth-union width in pixels. */
  readonly smooth: number;
}

/** One asset to bake: size in pixels, a shape and its paint. */
export interface AssetRecipe {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly shape: ShapeRecipe;
  readonly paint: PaintRecipe;
}

/** Where a baked asset sits in its atlas, in pixels and in UV (v up, as WebGL samples it). */
export interface AtlasFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly u0: number;
  readonly v0: number;
  readonly u1: number;
  readonly v1: number;
}

/** A baked RGBA atlas (rows top to bottom, straight alpha) with its frame table. */
export interface BakedAtlas {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
  readonly frames: Readonly<Record<string, AtlasFrame>>;
}
