import type { RunFrame, SceneKit, ScenePart } from '@dloizides/game-skins';

/** The order a kit's parts are built, updated and freed in: back to front, post last. */
export const SCENE_PART_ORDER = ['sky', 'ground', 'ribbons', 'cards', 'trails', 'post'] as const;

/** A mounted scene kit: how many parts it built, a per-frame update and a release that runs once. */
export interface SceneKitHost {
  readonly parts: number;
  update(frame: RunFrame): void;
  dispose(): void;
}

/** Calls each hook of a skin's scene kit once with the context; parts it leaves out stay the game's own. */
export function mountSceneKit<Ctx>(kit: SceneKit<Ctx>, ctx: Ctx): SceneKitHost {
  const parts: ScenePart[] = SCENE_PART_ORDER.flatMap((name) => {
    const hook = kit[name];
    return hook ? [hook(ctx)] : [];
  });
  let live = true;
  return {
    parts: parts.length,
    update(frame: RunFrame): void {
      if (!live) {return;}
      for (const p of parts) {p.update?.(frame);}
    },
    dispose(): void {
      if (!live) {return;}
      live = false;
      for (const p of parts.slice().reverse()) {p.dispose?.();}
    },
  };
}
