import { type BufferGeometry, Color, Mesh, type ShaderMaterial, Vector3 } from 'three';
import { clothGeometry, inked } from './sail';

export interface RibbonPath { readonly points: readonly Vector3[]; readonly halfWidthAt: (share: number) => number; readonly twistRadiansAt: (share: number) => number }
export interface ClothRibbonLook { readonly ribbons: number; readonly segments: number; readonly colors: readonly string[]; readonly glow: number; readonly gloss: number }
export interface ClothRibbons { readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; write(paths: readonly RibbonPath[], facing: Vector3): void }

export function createClothRibbons(material: ShaderMaterial, { ribbons, segments, colors, glow, gloss }: ClothRibbonLook): ClothRibbons {
  const n = segments + 1;
  const tones = colors.map(inked);
  const paint: number[] = [];
  const look: number[] = [];
  const index: number[] = [];
  for (let r = 0; r < ribbons; r++) {
    for (let i = 0; i < n; i++) {
      const c = tones[Math.min(tones.length - 1, Math.floor((i / n) * tones.length))] ?? new Color();
      paint.push(c.r, c.g, c.b, 1, c.r, c.g, c.b, 1);
      look.push(glow, gloss, glow, gloss);
      const b = (r * n + i) * 2;
      if (i > 0) {index.push(b - 2, b - 1, b, b, b - 1, b + 1);}
    }
  }
  const { geometry, position, normal } = clothGeometry(ribbons * n * 2, paint, look, index);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const [way, across, outward, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  return {
    mesh,
    write(paths, facing): void {
      if (paths.length !== ribbons || paths.some((q) => q.points.length !== n)) {throw new Error(`expected ${ribbons} ribbons of ${n} points`);}
      paths.forEach(({ points, halfWidthAt, twistRadiansAt }, r) => {
        points.forEach((at, i) => {
          way.subVectors(points[Math.min(n - 1, i + 1)] ?? at, points[Math.max(0, i - 1)] ?? at).normalize();
          across.crossVectors(way, facing).normalize().applyAxisAngle(way, twistRadiansAt(i / segments));
          outward.crossVectors(across, way);
          [1, -1].forEach((side, k) => {
            const v = (r * n + i) * 2 + k;
            p.copy(at).addScaledVector(across, side * halfWidthAt(i / segments));
            position.setXYZ(v, p.x, p.y, p.z);
            normal.setXYZ(v, outward.x, outward.y, outward.z);
          });
        });
      });
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}
