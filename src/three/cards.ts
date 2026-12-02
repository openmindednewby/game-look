import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, SRGBColorSpace, Texture } from 'three';
import type { AtlasFrame } from '../bake/types';

export interface CardPlacement {
  readonly frame: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly height: number;
  readonly width?: number;
  readonly flipX?: boolean;
  readonly brightness?: number;
}

const CORNERS: readonly (readonly [number, number])[] = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]];

/** Builds one geometry of upright bottom-anchored atlas cards along -z: far first to blend, near first for cutout. */
export function buildCardGeometry(frames: Readonly<Record<string, AtlasFrame>>, cards: readonly CardPlacement[], nearFirst = false): BufferGeometry {
  const sorted = [...cards].sort((a, b) => (nearFirst ? b.z - a.z : a.z - b.z));
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  for (const c of sorted) {
    const f = frames[c.frame];
    if (!f) {throw new Error(`unknown atlas frame ${c.frame}`);}
    const w = c.width ?? (c.height * f.w) / f.h;
    const k = c.brightness ?? 1;
    for (const [cx, cy] of CORNERS) {
      pos.push(c.x + cx * w, c.y + cy * c.height, c.z);
      const u = (c.flipX ? -cx : cx) + 0.5;
      uv.push(f.u0 + (f.u1 - f.u0) * u, f.v0 + (f.v1 - f.v0) * cy);
      col.push(k, k, k);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

/** Wraps a decoded atlas image as an sRGB, mipmapped texture. */
export function createAtlasTexture(image: TexImageSource, anisotropy = 4): Texture {
  const tex = new Texture(image as HTMLImageElement);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Unlit, fogged card material: blended, or cutout (depth-writing, cheaper overdraw); brightness above 1 feeds bloom. */
export function createCardMaterial(map: Texture, fog = true, cutout = false): MeshBasicMaterial {
  return new MeshBasicMaterial({ map, transparent: !cutout, depthWrite: cutout, vertexColors: true, side: DoubleSide, fog, alphaTest: cutout ? 0.5 : 0.01 });
}
