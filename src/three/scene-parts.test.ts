import { MeshBasicMaterial, type Mesh, Texture } from 'three';
import { createHaze } from './haze';
import { ribbonPart, skyPart, trailPart } from './scene-parts';
import { runFrame, testContext } from './test-context';

const RIBBON = { core: '#101010', edge: '#808080', edgeAlt: '#404040', edgeWidth: 0.1, edgePeriod: 4, dash: '#ffffff', dashPeriod: 6, dashDuty: 0.5, glow: 1 };
const SPAN = { behind: 10, ahead: 40, chunk: 20, step: 5 };
const HAZE = { low: '#000000', high: '#ffffff', sun: '#ffff00', sunDirection: [0, 1, 0] as const, sunFocus: 8, distance: 100, curve: 1 };

describe('ribbonPart', () => {
  it('with travel inside one chunk, rebuilds the strip once and again only past the chunk boundary', () => {
    const ctx = testContext();
    const part = ribbonPart(RIBBON, SPAN)(ctx);
    const mesh = ctx.scene.children[0] as Mesh;
    const seen = new Set<string>();

    for (const travelled of [1, 5, 19, 21]) {
      part.update?.(runFrame({ travelled }));
      seen.add(mesh.geometry.uuid);
    }

    expect(seen.size).toBe(2);
  });

  it('when disposed, leaves the scene', () => {
    const ctx = testContext();
    const part = ribbonPart(RIBBON, SPAN)(ctx);

    part.dispose?.();

    expect(ctx.scene.children.length).toBe(0);
  });
});

describe('skyPart', () => {
  it('each frame, centres the dome on the camera', () => {
    const ctx = testContext();
    const part = skyPart(new Texture(), createHaze(HAZE), { azimuth: 3, low: -0.1, high: 1, radius: 500 })(ctx);
    ctx.camera.position.set(3, 4, 5);

    part.update?.(runFrame());

    expect((ctx.scene.children[0] as Mesh).position.toArray()).toEqual([3, 4, 5]);
  });

  it('when disposed, leaves the scene', () => {
    const ctx = testContext();
    const part = skyPart(new Texture(), createHaze(HAZE), { azimuth: 3, low: -0.1, high: 1, radius: 500 })(ctx);

    part.dispose?.();

    expect(ctx.scene.children.length).toBe(0);
  });
});

describe('trailPart', () => {
  it('as the followed object moves, rebuilds the trail strip and frees its material on dispose', () => {
    const ctx = testContext();
    const material = new MeshBasicMaterial();
    const freed = jest.spyOn(material, 'dispose');
    const part = trailPart(material, { width: 1, spacing: 0.5, capacity: 50, count: 16 })(ctx);
    const mesh = ctx.scene.children[0] as Mesh;
    const first = mesh.geometry.uuid;
    ctx.follow.position.set(0, 0, -3);

    part.update?.(runFrame());
    part.dispose?.();

    expect([mesh.geometry.uuid !== first, freed.mock.calls.length, ctx.scene.children.length]).toEqual([true, 1, 0]);
  });
});
