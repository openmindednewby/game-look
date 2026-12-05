import type { AssetRef } from '@dloizides/game-skins';
import type { Camera, Object3D, Scene, Skeleton, Vector3, WebGLRenderer } from 'three';
import type { PostQuality } from '../quality';

/** A hero loaded from a model file, with its skeleton when it is rigged. */
export interface LoadedHero {
  readonly object: Object3D;
  readonly skeleton?: Skeleton;
}

/** What a three.js game hands a skin's scene hooks and hero: renderer, scene, camera, course path, quality and loader. */
export interface ThreeSceneContext {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: Camera;
  readonly quality: PostQuality;
  readonly follow: Object3D;
  pathAt(distance: number): Vector3;
  widthAt(distance: number): number;
  loadModel?(ref: AssetRef): Promise<LoadedHero>;
}
