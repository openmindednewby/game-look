import type { Texture } from 'three';

export interface SprinkleLook { readonly map: Texture; readonly tilesPerMetre: number; readonly petals: readonly [string, string]; readonly glow: number; readonly blade: string; readonly bladeShare: number }

/** Light inside a body: one glowing line through 2 or more points, seen through the surface. */
export interface CoreLook { readonly points: number; readonly hot: string; readonly hotStrength: number; readonly middle: string; readonly middleStrength: number; readonly outer: string; readonly detail: number }

export interface BrushLook { readonly map: Texture; readonly tilesPerMetre: number; readonly strength: number; readonly tint: string; readonly leanToTint: number }

/** Cracks over a surface, a `live` share of them on fire; `space` is `model` for things that move or bend. */
export interface CrackLook { readonly map: Texture; readonly tilesPerMetre: number; readonly width: number; readonly live: number; readonly halo: number; readonly hot: string; readonly hotStrength: number; readonly warm: string; readonly warmStrength: number; readonly space: 'world' | 'model'; readonly crustOnGlow?: number }
