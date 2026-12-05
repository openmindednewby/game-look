import type { HeroParam, MaterialRecipe, RunFrame } from '@dloizides/game-skins';
import type { Object3D } from 'three';

/** A built hero body: its object, the channels it reads, which of them flip with the drift side, and how to free it. */
export interface HeroBody {
  readonly object: Object3D;
  readonly channels: readonly string[];
  readonly signed: readonly string[];
  apply(channels: Readonly<Record<string, number>>, frame: RunFrame): void;
  dispose(): void;
}

/** Builds a hero body from a skin recipe's plain-data params and optional material repaints. */
export type HeroBuilder = (params: Readonly<Record<string, HeroParam>>, materials?: Readonly<Record<string, MaterialRecipe>>) => HeroBody;
