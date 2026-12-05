import type { SceneHook } from '@dloizides/game-skins';
import { type BufferGeometry, type Material, Mesh, type Texture, Vector2, Vector3 } from 'three';
import { type PathSpan, pathWindow, sameWindow, type PathWindow, windowStations } from '../path-window';
import type { PostLook, RibbonLook } from '../types';
import type { HazeUniforms } from './haze';
import { createPathCards, type PathCard, type PathCardsLook } from './path-cards';
import { buildProfileGeometry, createPathGroundMaterial, type PathGroundLook, type ProfilePoint } from './path-ground';
import { createPostStack } from './post';
import { buildRibbonGeometry, createRibbonMaterial } from './ribbon';
import type { ThreeSceneContext } from './scene-context';
import { createSkyDome, type SkyDomeLook } from './sky-dome';
import { createTrailBuffer } from './trail-buffer';

type Build = (points: Vector3[], window: PathWindow, ctx: ThreeSceneContext) => BufferGeometry;

/** A mesh laid along the course path in chunks round the distance travelled, rebuilt only when a chunk boundary is crossed. */
export function trackPart(material: Material, span: PathSpan, build: Build): SceneHook<ThreeSceneContext> {
  return (ctx) => {
    const mesh = new Mesh(build([ctx.pathAt(0), ctx.pathAt(span.step)], { from: 0, to: span.step }, ctx), material);
    mesh.frustumCulled = false;
    ctx.scene.add(mesh);
    let built: PathWindow | null = null;
    return {
      update(frame): void {
        const window = pathWindow(frame.travelled, span);
        if (sameWindow(built, window)) {return;}
        built = window;
        mesh.geometry.dispose();
        mesh.geometry = build(windowStations(window, span.step).map((d) => ctx.pathAt(d)), window, ctx);
      },
      dispose(): void {
        ctx.scene.remove(mesh);
        mesh.geometry.dispose();
        material.dispose();
      },
    };
  };
}

/** The road ribbon along the course, as wide as the course is where the window starts. */
export const ribbonPart = (look: RibbonLook, span: PathSpan): SceneHook<ThreeSceneContext> =>
  trackPart(createRibbonMaterial(look), span, (points, window, ctx) => buildRibbonGeometry(points, ctx.widthAt(window.from)));

/** Painted ground along the course with a cross profile per station. */
export const groundPart = (look: PathGroundLook, span: PathSpan, profile: (index: number, along: number) => readonly ProfilePoint[]): SceneHook<ThreeSceneContext> =>
  trackPart(createPathGroundMaterial(look), span, (points) => buildProfileGeometry(points, profile));

/** Painted cards placed per window by the skin, faced to the camera every frame. */
export function cardsPart(look: PathCardsLook, capacity: number, span: PathSpan, place: (window: PathWindow, ctx: ThreeSceneContext) => PathCard[]): SceneHook<ThreeSceneContext> {
  return (ctx) => {
    const cards = createPathCards(look, capacity);
    ctx.scene.add(cards.mesh);
    const forward = new Vector3();
    let built: PathWindow | null = null;
    let placed: PathCard[] = [];
    return {
      update(frame): void {
        const window = pathWindow(frame.travelled, span);
        if (!sameWindow(built, window)) {
          built = window;
          placed = place(window, ctx).slice(0, capacity);
        }
        cards.update(placed, ctx.camera.position, ctx.camera.getWorldDirection(forward), frame.time);
      },
      dispose(): void {
        ctx.scene.remove(cards.mesh);
        cards.mesh.geometry.dispose();
        cards.mesh.material.dispose();
      },
    };
  };
}

/** A painted sky dome that moves with the camera. */
export function skyPart(map: Texture, haze: HazeUniforms, look: SkyDomeLook): SceneHook<ThreeSceneContext> {
  return (ctx) => {
    const dome = createSkyDome(map, haze, look);
    ctx.scene.add(dome);
    return {
      update(): void {
        dome.position.copy(ctx.camera.position);
      },
      dispose(): void {
        ctx.scene.remove(dome);
        dome.geometry.dispose();
        dome.material.dispose();
      },
    };
  };
}

/** How wide a followed trail is, how far apart its kept points are, how many it keeps and how many it draws. */
export interface TrailSpec { readonly width: number; readonly spacing: number; readonly capacity: number; readonly count: number }

/** A ribbon that follows the followed object's path, drawn with the skin's material. */
export function trailPart(material: Material, spec: TrailSpec): SceneHook<ThreeSceneContext> {
  return (ctx) => {
    const buffer = createTrailBuffer(spec.spacing, spec.capacity);
    const head = new Vector3();
    const mesh = new Mesh(buildRibbonGeometry(buffer.sample(head, spec.count), spec.width), material);
    mesh.frustumCulled = false;
    ctx.scene.add(mesh);
    return {
      update(): void {
        ctx.follow.getWorldPosition(head);
        buffer.push(head);
        mesh.geometry.dispose();
        mesh.geometry = buildRibbonGeometry(buffer.sample(head, spec.count), spec.width);
      },
      dispose(): void {
        ctx.scene.remove(mesh);
        mesh.geometry.dispose();
        material.dispose();
      },
    };
  };
}

/** The skin's HDR post stack; it renders the frame, with speed blur from boost times `rush`. */
export function postPart(look: PostLook, rush = 1): SceneHook<ThreeSceneContext> {
  return (ctx) => {
    const stack = createPostStack(ctx.renderer, ctx.scene, ctx.camera, look, ctx.quality);
    const size = new Vector2();
    const sized = new Vector2();
    return {
      update(frame): void {
        ctx.renderer.getSize(size);
        if (!size.equals(sized)) {
          sized.copy(size);
          stack.setSize(size.x, size.y);
        }
        stack.setRush(frame.boost * rush);
        stack.render(frame.time);
      },
      dispose(): void {
        stack.dispose();
      },
    };
  };
}
