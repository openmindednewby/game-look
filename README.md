# @dloizides/game-look

Engine-level look rig for three.js games: look recipes (sky, fog, light, road ribbon, post), an HDR post stack with
quality tiers, organic geometry, and an offline asset baker that turns shape + paint recipes (plain JSON) into one PNG
atlas drawn at runtime as card layers in one draw call.

## Parts

| Part | Entry | What it is |
| --- | --- | --- |
| Look recipe, value-gap checks, `POST_QUALITY` tiers (`high`, `low`, `fast`) | `@dloizides/game-look` | data + pure functions |
| Asset baker: `bakeAtlas`, `bakeSprite`, `shapeSilhouette`, `encodePng` | `@dloizides/game-look` | pure TS, no DOM, no three |
| Bake CLI: `game-look-bake <name.recipes.json> <out-dir>` | `bin` | writes `<name>.png` + `<name>.frames.json` |
| Card layers: `buildCardGeometry`, `createAtlasTexture`, `createCardMaterial` | `@dloizides/game-look/three` | one mesh, one draw per atlas |
| Sky, fog/light rig, ribbon road, post stack, painterly pass, organic meshes, foreground frame | `@dloizides/game-look/three` | three.js parts |

Shape kinds: `trunk`, `canopy`, `tuft`, `fan`, `custom` (raw strokes and blobs). Paint: light/shadow body with grain,
a rim on the side facing `rimDir`, an optional ink outline, a noisy edge. Every colour, size and seed comes from the
recipe; the package holds no game's palette or assets.

## Painted layers

- `createPainter` (bake): offline brush painter on one RGBA sheet: tapered strokes, spline fills, paint inside the shape (`atop`), erase, edge light, blur. The game writes its own figures and scenery as strokes.
- `createLitCardMaterial` + `createCardLight` (three): painted cards sharing one moving light that brings out their painted detail; optional grass parting (`bend`) and sideways motion blur (`smear`).
- `createVeil` (three): a light trail as one ribbon pinned at its first point.

## Using game-look in another game

1. Write the game's recipes as data, for example `assets/props.recipes.json`:

```json
{
  "width": 512,
  "assets": [
    {
      "id": "rock-spire",
      "width": 96,
      "height": 256,
      "shape": { "kind": "trunk", "seed": 4, "lean": 0.05, "bend": 0.1, "base": 0.2, "tip": 0.05, "branches": 0, "roots": 2 },
      "paint": {
        "light": "#7a6a8c", "shadow": "#1d1726", "rim": "#ffe2b0", "rimDir": [0.4, 0.9], "rimWidth": 5, "rimStrength": 1.2,
        "outline": "#0b0810", "outlineWidth": 2, "edgeNoise": 3, "grain": { "scale": [4, 14], "amount": 0.6 },
        "topLight": 0.3, "smooth": 6
      }
    }
  ]
}
```

2. Bake once, offline (commit the output or bake in CI): `npx game-look-bake assets/props.recipes.json public/atlas`.

3. Draw the cards at runtime:

```ts
import { buildCardGeometry, createAtlasTexture, createCardMaterial } from '@dloizides/game-look/three';
import frames from './atlas/props.frames.json';

const image = new Image();
image.src = '/atlas/props.png';
await image.decode();
const cards = [{ frame: 'rock-spire', x: 4, y: 0, z: -30, height: 9 }, { frame: 'rock-spire', x: -6, y: 0, z: -48, height: 12, flipX: true }];
scene.add(new Mesh(buildCardGeometry(frames.frames, cards, true), createCardMaterial(createAtlasTexture(image), true, true)));
```

Pick the post tier per device: `low` keeps the live painterly pass at reduced resolution; `fast` drops it, for art
whose paint is already baked into the atlas.
