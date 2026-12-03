export type Vec3 = readonly [number, number, number];

export interface SkyLook {
  readonly zenith: string;
  readonly horizon: string;
  readonly ground: string;
  readonly sunColor: string;
  readonly sunDir: Vec3;
  readonly sunSize: number;
  readonly sunIntensity: number;
  readonly glowPower: number;
  readonly glowStrength: number;
  readonly horizonSharpness: number;
}

export interface FogLook {
  readonly color: string;
  readonly near: number;
  readonly far: number;
}

export interface RimLight {
  readonly color: string;
  readonly intensity: number;
  readonly dir: Vec3;
}

export interface LightLook {
  readonly key: string;
  readonly keyIntensity: number;
  readonly keyDir: Vec3;
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly hemiIntensity: number;
  readonly rim?: RimLight;
  readonly shadows: boolean;
}

export interface RibbonLook {
  readonly core: string;
  readonly edge: string;
  readonly edgeAlt: string;
  readonly edgeWidth: number;
  readonly edgePeriod: number;
  readonly dash: string;
  readonly dashPeriod: number;
  readonly dashDuty: number;
  readonly glow: number;
}

export interface PostLook {
  readonly bloomThreshold: number;
  readonly bloomStrength: number;
  readonly exposure: number;
  readonly vignette: number;
  readonly grain: number;
  readonly saturation: number;
  readonly contrast: number;
  readonly lift: string;
  readonly gain: string;
  readonly painterly?: PainterlyLook;
  /** Speed blur that grows from the vanishing point to the edges, as a share of the frame; 0 is off. */
  readonly rush?: number;
  /** Vanishing point of the speed blur, 0..1 from the bottom left. */
  readonly rushAt?: readonly [number, number];
  /** Distance from that point, as a share of the frame, where the speed blur starts and where it is full. */
  readonly rushKeep?: readonly [number, number];
}

export interface PainterlyLook {
  readonly radius: number;
  readonly warp: number;
  readonly strokes: number;
  readonly strokeScale: number;
}

export interface LookRoles {
  readonly ground: string;
  readonly road: string;
  readonly hazard: string;
  readonly actor: string;
}

export interface LookRecipe {
  readonly id: string;
  readonly sky: SkyLook;
  readonly fog: FogLook;
  readonly light: LightLook;
  readonly ribbon: RibbonLook;
  readonly post: PostLook;
  readonly roles: LookRoles;
  readonly layers: readonly string[];
}
