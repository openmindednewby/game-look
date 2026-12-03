import { CatmullRomCurve3, Vector3 } from 'three';

export interface TrailBuffer {
  push(point: Vector3): void;
  clear(): void;
  sample(head: Vector3, count: number): Vector3[];
}

/** Creates a ring buffer of a moving point's path, kept only when it has moved `spacing` units, sampled as a smooth head-pinned line. */
export function createTrailBuffer(spacing: number, capacity: number): TrailBuffer {
  const points: Vector3[] = [];
  return {
    push(point: Vector3): void {
      const last = points[points.length - 1];
      if (last && last.distanceTo(point) < spacing) {return;}
      points.push(point.clone());
      if (points.length > capacity) {points.shift();}
    },
    clear(): void {
      points.length = 0;
    },
    sample(head: Vector3, count: number): Vector3[] {
      const path = [head.clone(), ...points.slice().reverse().filter((p) => p.distanceTo(head) >= spacing * 0.5)];
      if (path.length < 2) {return Array.from({ length: count }, () => head.clone());}
      const curve = new CatmullRomCurve3(path, false, 'centripetal');
      return curve.getSpacedPoints(count - 1);
    },
  };
}
