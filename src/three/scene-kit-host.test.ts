import type { SceneKit } from '@dloizides/game-skins';
import { mountSceneKit } from './scene-kit-host';
import { runFrame } from './test-context';

const recordingKit = (log: string[]): SceneKit<string> => ({
  post: (ctx) => ({ update: (f) => log.push(`post:${ctx}:${f.travelled}`), dispose: () => log.push('post:x') }),
  ground: (ctx) => ({ update: (f) => log.push(`ground:${ctx}:${f.travelled}`), dispose: () => log.push('ground:x') }),
  sky: () => ({}),
});

describe('mountSceneKit', () => {
  it('with three hooks, builds three parts and updates them back to front, post last', () => {
    const log: string[] = [];
    const host = mountSceneKit(recordingKit(log), 'ctx');

    host.update(runFrame({ travelled: 12 }));

    expect([host.parts, ...log]).toEqual([3, 'ground:ctx:12', 'post:ctx:12']);
  });

  it('when disposed twice, frees each part once front to back and ignores later frames', () => {
    const log: string[] = [];
    const host = mountSceneKit(recordingKit(log), 'ctx');

    host.dispose();
    host.dispose();
    host.update(runFrame());

    expect(log).toEqual(['post:x', 'ground:x']);
  });

  it('with an empty kit, builds nothing', () => {
    const kit: SceneKit<string> = {};

    const host = mountSceneKit(kit, 'ctx');

    expect(host.parts).toBe(0);
  });
});
