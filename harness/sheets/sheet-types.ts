import type { AssetRecipe, BandRecipe, GlowRecipe } from '../../src/bake';

export type Src =
  | { readonly sprite: AssetRecipe; readonly seed?: number }
  | { readonly glow: GlowRecipe }
  | { readonly band: BandRecipe }
  | { readonly fill: string; readonly w: number; readonly h: number };

export interface Item {
  readonly src: Src;
  readonly x: number;
  readonly y: number;
  readonly w?: number;
  readonly h?: number;
  readonly crop?: readonly [number, number, number, number];
  readonly filter?: 'silhouette' | 'grey' | 'smear';
  readonly add?: boolean;
  readonly alpha?: number;
  readonly flipX?: boolean;
  readonly flipY?: boolean;
  readonly text?: string;
}

export interface Panel {
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly bg: string;
  readonly items: readonly Item[];
}

export interface SheetOption {
  readonly name: string;
  readonly why: string;
  readonly panels: readonly Panel[];
  readonly game: readonly Src[];
  readonly layers: number;
}

export interface Sheet {
  readonly id: string;
  readonly element: string;
  readonly question: string;
  readonly quality: string;
  readonly refs: readonly { readonly file: string; readonly note: string }[];
  readonly options: readonly SheetOption[];
}
