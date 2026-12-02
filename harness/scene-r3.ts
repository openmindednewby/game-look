import { Mesh, MeshBasicMaterial, type Scene, Vector3 } from 'three';
import { hash1, type LookRecipe } from '../src';
import { buildCardGeometry, buildSplineRidge, type CardPlacement, createAtlasTexture, createCardMaterial } from '../src/three';
import atlas from './assets/painted-forest.frames.json';
import atlasUrl from './assets/painted-forest.png';
import { addSpirit } from './scene-p1';

const ROAD_HALF = 3;
const HAZARD_Z = -34;
const ACTOR_Z = 4;
const HERO_SCALE = 0.55;
const DEPTHS = [-60, -95, -140, -200];
const FAR_LAYER = 2;
const LAYER_BRIGHTNESS = [0.9, 1.4, 0.9, 1.15];
const HAZARD_GLOW = 2.4;
const CUTOUT = new URLSearchParams(location.search).get('cards') !== 'blend';

const pathX = (z: number): number => 8 * Math.sin(z * 0.03 + 0.6);
const pick = (names: readonly string[], h: number): string => names[Math.floor(h * names.length) % names.length]!;

export const atlasImage = new Image();
atlasImage.src = atlasUrl;
export const atlasReady: Promise<void> = atlasImage.decode();

function forestCards(look: LookRecipe, scene: Scene): CardPlacement[] {
  const cards: CardPlacement[] = [];
  look.layers.forEach((c, i) => {
    const z = DEPTHS[i]!;
    const base = 12 + i * 5;
    scene.add(new Mesh(buildSplineRidge({ z, base, amp: 14, span: 9, seed: i + 5, from: -420, to: 420, band: 5 + i * 1.5 }), new MeshBasicMaterial({ color: c, fog: true, side: 2 })));
    const band = i < FAR_LAYER ? 'near' : 'far';
    const trunks = band === 'near' ? ['trunk-near-a', 'trunk-near-b', 'trunk-near-c'] : ['trunk-far-a', 'trunk-far-b'];
    for (let t = 0; t < 70; t++) {
      const x = (hash1(t * 7 + i * 31) - 0.5) * 260;
      if (Math.abs(x - pathX(z)) < 6 + i * 2) {continue;}
      const tz = z + (hash1(t + 77) - 0.5) * 10;
      const height = base + 6 + hash1(t + 3) * 6;
      const brightness = LAYER_BRIGHTNESS[i]! * (0.85 + hash1(t + 21) * 0.3);
      cards.push({ frame: pick(trunks, hash1(t + i * 9)), x, y: -2, z: tz, height, flipX: hash1(t + 5) > 0.5, brightness });
      const size = 7 + hash1(t + 13) * 7;
      const canopy = `canopy-${band}-${hash1(t + 2) > 0.5 ? 'a' : 'b'}`;
      cards.push({ frame: canopy, x: x + (hash1(t + 8) - 0.5) * 2, y: -2 + height * 0.8, z: tz + 0.05, height: size * 0.75, width: size, flipX: hash1(t + 6) > 0.5, brightness });
    }
  });
  return cards;
}

function vergeCards(): CardPlacement[] {
  const cards: CardPlacement[] = [];
  let s = 0;
  for (let z = 9; z > -80; z -= 0.9) {
    for (const side of [-1, 1]) {
      s++;
      const x = pathX(z) + side * (ROAD_HALF + 0.1 + hash1(s) * 0.6);
      const height = (0.5 + hash1(s * 3) * 0.6) * (z > -20 ? 1.2 : 1);
      cards.push({ frame: hash1(s + 1) > 0.5 ? 'tuft-a' : 'tuft-b', x, y: -0.05, z, height, flipX: hash1(s + 2) > 0.5 });
      if (s % 7 === 0 && z < -4) {
        cards.push({ frame: 'fern', x: x + side * (1.5 + hash1(s + 4) * 2.5), y: -0.1, z: z - 0.2, height: 1.6 + hash1(s + 5) * 1.2, flipX: side > 0 });
      }
    }
  }
  return cards;
}

/** Round 3 world: the P1 layout with forest, verge and hazard drawn as baked atlas cards in one draw. */
export function addR3World(scene: Scene, look: LookRecipe, actorZ = ACTOR_Z, heroScale = HERO_SCALE): { hazard: Vector3; actor: Vector3 } {
  const hazardX = pathX(HAZARD_Z) - 0.6;
  const hazard: CardPlacement = { frame: 'thorns', x: hazardX, y: -0.1, z: HAZARD_Z, height: 3.6, brightness: HAZARD_GLOW };
  const cards = [...forestCards(look, scene), ...vergeCards(), hazard];
  const mesh = new Mesh(buildCardGeometry(atlas.frames, cards, CUTOUT), createCardMaterial(createAtlasTexture(atlasImage), true, CUTOUT));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { hazard: new Vector3(hazardX, 0.55, HAZARD_Z + 0.31), actor: addSpirit(scene, look, actorZ, heroScale) };
}
