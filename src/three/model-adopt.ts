import { type BufferGeometry, Float32BufferAttribute, type Matrix4, type ShaderMaterial, Vector3, type Vector4 } from 'three';

/** Puts the glowing points of a material made with `core` at their places in the world. */
export function placeCore(material: ShaderMaterial, points: readonly { readonly at: Vector3; readonly radius: number }[]): void {
  const slots = material.uniforms['uCore']?.value as Vector4[] | undefined;
  points.forEach(({ at, radius }, i) => slots?.[i]?.set(at.x, at.y, at.z, radius));
}

/** Renames the glTF attributes of a baked model to the names the modelled material reads; with a node matrix the packed positions are unpacked into metres. */
export function adoptModel(geometry: BufferGeometry, matrix?: Matrix4): BufferGeometry {
  const packed = geometry.getAttribute('position');
  if (matrix && packed) {
    const v = new Vector3();
    const metres = new Float32Array(packed.count * 3);
    for (let i = 0; i < packed.count; i++) {v.fromBufferAttribute(packed, i).applyMatrix4(matrix).toArray(metres, i * 3);}
    geometry.setAttribute('position', new Float32BufferAttribute(metres, 3));
    geometry.computeBoundingSphere();
  }
  for (const [from, to] of [['color', 'paint'], ['uv', 'glowGloss'], ['uv1', 'air']] as const) {
    const a = geometry.getAttribute(from);
    if (a) {
      geometry.setAttribute(to, a);
      geometry.deleteAttribute(from);
    }
  }
  return geometry;
}
