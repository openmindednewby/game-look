import { Object3D, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import type { RunFrame } from '@dloizides/game-skins';
import { POST_QUALITY } from '../quality';
import type { LoadedHero, ThreeSceneContext } from './scene-context';

/** A scene context for tests: a straight course down -z, 8 m wide, no renderer. */
export function testContext(loadModel?: () => Promise<LoadedHero>): ThreeSceneContext {
  return {
    renderer: {} as WebGLRenderer, scene: new Scene(), camera: new PerspectiveCamera(), quality: POST_QUALITY.low, follow: new Object3D(),
    pathAt: (d: number) => new Vector3(0, 0, -d), widthAt: () => 8, ...(loadModel ? { loadModel } : {}),
  };
}

export const runFrame = (over: Partial<Record<'time' | 'travelled' | 'boost' | 'drift' | 'height' | 'sinceHit', number>> = {}): RunFrame => ({
  time: 0, dt: 1 / 60, travelled: 0, speed: 20, lane: 0, height: 0, boost: 0, drift: 0, sinceHit: Number.POSITIVE_INFINITY, ...over,
});
