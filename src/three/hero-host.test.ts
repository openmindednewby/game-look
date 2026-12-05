import { type HeroLook, HeroSource } from '@dloizides/game-skins';
import { Bone, Group, type Mesh, type ShaderMaterial, Skeleton } from 'three';
import { mountHero } from './hero-host';
import { SPHERE_SPIRIT } from './sphere-spirit';
import { runFrame, testContext } from './test-context';

const SPIRIT: HeroLook = {
  body: { source: HeroSource.Recipe, builder: SPHERE_SPIRIT, params: { gas: 'smoke', sphere: '#222222', halo: '#ff8800' } },
  poses: {
    run: { channels: { coreGlow: 0.4, eyeOpen: 1 } },
    boost: { channels: { coreGlow: 1, haloStretch: 2, eyeOpen: 0.3 } },
    drift: { channels: { haloLag: 0.8, eyeSlide: 1 } },
    hit: { channels: { burst: 1, eyeOpen: 0 } },
  },
  hover: 0.9, scale: 2, castShadow: true,
};

const uniform = (mesh: Mesh, key: string): unknown => (mesh.material as ShaderMaterial).uniforms[key]?.value;

describe('mountHero', () => {
  it('with a sphere spirit recipe at full boost, flares the core and stretches the halo but never the sphere', async () => {
    const ctx = testContext();
    const hero = await mountHero(SPIRIT, ctx);

    hero.update(runFrame({ boost: 1 }));

    const [trail, sphere, halo] = (hero.root.children[0] as Group).children as Mesh[];
    expect([uniform(sphere as Mesh, 'uCoreGlow'), uniform(halo as Mesh, 'uStretch'), uniform(trail as Mesh, 'uLength')]).toEqual([1, 2, 18]);
    expect((sphere as Mesh).scale.toArray()).toEqual([1, 1, 1]);
  });

  it('with a left drift, slides the eyes and lags the halo to the other side', async () => {
    const hero = await mountHero(SPIRIT, testContext());

    hero.update(runFrame({ drift: -1 }));

    const [, sphere, halo] = (hero.root.children[0] as Group).children as Mesh[];
    expect([uniform(sphere as Mesh, 'uEyeSlide'), uniform(halo as Mesh, 'uLag')]).toEqual([-1, -0.8]);
  });

  it('with a fresh hit, bursts the halo, shuts the eyes and stops the bob', async () => {
    const hero = await mountHero(SPIRIT, testContext());

    hero.update(runFrame({ time: 0.15, sinceHit: 0 }));

    const [, sphere, halo] = (hero.root.children[0] as Group).children as Mesh[];
    expect([uniform(halo as Mesh, 'uBurst'), uniform(sphere as Mesh, 'uEyeOpen'), hero.root.position.y]).toEqual([1, 0, 0.9]);
  });

  it('on mount, places the hero on the followed object at its scale with shadows', async () => {
    const ctx = testContext();

    const hero = await mountHero(SPIRIT, ctx);

    const sphere = (hero.root.children[0] as Group).children[1] as Mesh;
    expect([hero.root.parent === ctx.follow, hero.root.scale.x, sphere.castShadow]).toEqual([true, 2, true]);
  });

  it('when disposed twice, frees the body once and leaves the followed object', async () => {
    const ctx = testContext();
    const hero = await mountHero(SPIRIT, ctx);
    const sphere = (hero.root.children[0] as Group).children[1] as Mesh;
    const freed = jest.spyOn(sphere.geometry, 'dispose');

    hero.dispose();
    hero.dispose();
    hero.update(runFrame({ boost: 1 }));

    expect([freed.mock.calls.length, ctx.follow.children.length, uniform(sphere, 'uCoreGlow')]).toEqual([1, 0, 0.5]);
  });

  it('with an unknown builder, refuses to mount', async () => {
    const look = { ...SPIRIT, body: { ...SPIRIT.body, builder: 'cube' } } as HeroLook;

    const mounting = mountHero(look, testContext());

    await expect(mounting).rejects.toThrow('no hero builder cube');
  });

  it('with a model hero and no loader in the context, refuses to mount', async () => {
    const look: HeroLook = { body: { source: HeroSource.Model, model: { url: 'hero.glb' } as never }, poses: SPIRIT.poses };

    const mounting = mountHero(look, testContext());

    await expect(mounting).rejects.toThrow('no model loader');
  });

  it('with a rigged model hero at full boost, turns its bones to the boost pose', async () => {
    const spine = new Bone();
    spine.name = 'spine';
    const object = new Group().add(spine);
    const look: HeroLook = {
      body: { source: HeroSource.Model, model: { url: 'hero.glb' } as never },
      poses: { run: { bones: { spine: [0, 0, 0] } }, boost: { bones: { spine: [90, 0, 0] } }, drift: {}, hit: {} },
    };
    const hero = await mountHero(look, testContext(async () => ({ object, skeleton: new Skeleton([spine]) })));

    hero.update(runFrame({ boost: 1 }));
    hero.dispose();

    expect([Math.round(spine.rotation.x * 100) / 100, object.parent]).toEqual([1.57, null]);
  });
});
