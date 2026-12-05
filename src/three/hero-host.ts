import type { HeroLook, HeroModel, HeroRecipe, RunFrame } from '@dloizides/game-skins';
import { Group, type Mesh, type Object3D } from 'three';
import { blendBones, blendChannels, type BlendTuning, DEFAULT_BLEND_TUNING, poseWeights } from '../hero-blend';
import type { HeroBody, HeroBuilder } from './hero-body';
import { createHeroBuilders } from './hero-builders';
import { createModelRig } from './model-rig';
import type { ThreeSceneContext } from './scene-context';

/** A mounted hero: its root on the followed object, a per-frame pose update and a release. */
export interface HeroMount {
  readonly root: Group;
  update(frame: RunFrame): void;
  dispose(): void;
}

/** Which builders a recipe may use, the blend tuning and the run bob (metres, cycles per second). */
export interface HeroHostOptions {
  readonly builders?: ReadonlyMap<string, HeroBuilder>;
  readonly tuning?: BlendTuning;
  readonly bob?: { readonly amplitude: number; readonly rate: number };
}

const DEFAULT_BOB = { amplitude: 0.06, rate: 1.6 };

const isRecipe = (body: HeroModel | HeroRecipe): body is HeroRecipe => 'builder' in body;

function recipeBody(body: HeroRecipe, options: HeroHostOptions): HeroBody {
  const builder = (options.builders ?? createHeroBuilders()).get(body.builder);
  if (!builder) {throw new Error(`no hero builder ${body.builder}`);}
  return builder(body.params, body.materials);
}

async function modelBody(look: HeroLook & { readonly body: HeroModel }, ctx: ThreeSceneContext, tuning: BlendTuning): Promise<HeroBody> {
  if (!ctx.loadModel) {throw new Error('the scene context has no model loader');}
  const loaded = await ctx.loadModel(look.body.model);
  const rig = loaded.skeleton ? createModelRig(loaded.skeleton) : null;
  return {
    object: loaded.object, channels: [], signed: [],
    apply(_channels: Readonly<Record<string, number>>, frame: RunFrame): void {
      rig?.pose(blendBones(look.poses, poseWeights(frame, tuning)));
    },
    dispose(): void {
      loaded.object.removeFromParent();
    },
  };
}

/** Mounts a skin's hero on the context's followed object and blends its key poses from each run frame. */
export async function mountHero(look: HeroLook, ctx: ThreeSceneContext, options: HeroHostOptions = {}): Promise<HeroMount> {
  const tuning = options.tuning ?? DEFAULT_BLEND_TUNING;
  const body = isRecipe(look.body) ? recipeBody(look.body, options) : await modelBody({ ...look, body: look.body }, ctx, tuning);
  const root = new Group();
  root.add(body.object);
  root.scale.setScalar(look.scale ?? 1);
  const hover = look.hover ?? 0;
  root.position.y = hover;
  const shadow = look.castShadow ?? false;
  root.traverse((o: Object3D) => {
    if ((o as Mesh).isMesh) {o.castShadow = shadow;}
  });
  ctx.follow.add(root);
  const bob = options.bob ?? DEFAULT_BOB;
  let live = true;
  return {
    root,
    update(frame: RunFrame): void {
      if (!live) {return;}
      const weights = poseWeights(frame, tuning);
      body.apply(blendChannels(look.poses, weights, body.signed), frame);
      root.position.y = hover + Math.sin(frame.time * bob.rate * Math.PI * 2) * bob.amplitude * (1 - weights.hit);
    },
    dispose(): void {
      if (!live) {return;}
      live = false;
      root.removeFromParent();
      body.dispose();
    },
  };
}
