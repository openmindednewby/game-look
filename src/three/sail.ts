import { BufferAttribute, BufferGeometry, Color, Mesh, type ShaderMaterial, Vector3 } from 'three';
import { sailPoint, type SailShape } from '../sail-math';

export interface SailRing { readonly out: number; readonly color: string; readonly glow: number }
export interface SailLook { readonly corners: number; readonly aroundEachCorner: number; readonly rings: readonly SailRing[]; readonly gloss: number; readonly panels: number }

export interface Sail { readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; write(shape: SailShape, flutter: number, time: number): void }

export const inked = (hex: string): Color => new Color(hex).convertLinearToSRGB();

export function clothGeometry(points: number, paint: readonly number[], look: readonly number[], index: readonly number[]): { geometry: BufferGeometry; position: BufferAttribute; normal: BufferAttribute } {
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(points * 3), 3);
  const normal = new BufferAttribute(new Float32Array(points * 3).fill(1), 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('paint', new BufferAttribute(new Float32Array(paint), 4));
  geometry.setAttribute('glowGloss', new BufferAttribute(new Float32Array(look), 2));
  geometry.setAttribute('air', new BufferAttribute(new Float32Array(Array.from({ length: points }, () => [1, 0]).flat()), 2));
  geometry.setIndex([...index]);
  return { geometry, position, normal };
}

export function createSail(material: ShaderMaterial, { corners, aroundEachCorner, rings, gloss, panels }: SailLook): Sail {
  const around = corners * aroundEachCorner;
  const row = around + 1;
  const paint: number[] = [];
  const look: number[] = [];
  const index: number[] = [];
  rings.forEach(({ color, glow }, j) => {
    const c = inked(color);
    for (let i = 0; i < row; i++) {
      const tone = 1 + panels * (Math.floor((i / aroundEachCorner) * 2 + 0.5) % 2 ? 1 : -1) * Math.min(1, j / 3);
      paint.push(Math.min(1, c.r * tone), Math.min(1, c.g * tone), Math.min(1, c.b * tone), 1);
      look.push(glow, gloss);
      if (j > 0 && i > 0) {
        const b = j * row + i;
        index.push(b - row - 1, b - 1, b - row, b - row, b - 1, b);
      }
    }
  });
  const { geometry, position, normal } = clothGeometry(rings.length * row, paint, look, index);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const [a, b, at, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  return {
    mesh,
    write(shape, flutter, time): void {
      rings.forEach(({ out }, j) => {
        for (let i = 0; i < row; i++) {position.setXYZ(j * row + i, ...sailPoint(shape, i / aroundEachCorner, out, flutter, time));}
      });
      const last = rings.length - 1;
      for (let j = 0; j <= last; j++) {
        for (let i = 0; i < row; i++) {
          const [left, right] = [i === 0 ? around - 1 : i - 1, i === around ? 1 : i + 1];
          const [inner, outer] = [Math.max(0, j - 1), Math.min(last, j + 1)];
          const along = Math.max(1, j) * row;
          a.fromBufferAttribute(position, along + right).sub(at.fromBufferAttribute(position, along + left));
          b.fromBufferAttribute(position, outer * row + i).sub(at.fromBufferAttribute(position, inner * row + i));
          n.crossVectors(a, b).normalize();
          normal.setXYZ(j * row + i, n.x, n.y, n.z);
        }
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}
