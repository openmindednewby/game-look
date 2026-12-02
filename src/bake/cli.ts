#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { bakeAtlas } from './atlas';
import { encodePng } from './png';
import type { AssetRecipe } from './types';

interface RecipeFile {
  readonly width: number;
  readonly padding?: number;
  readonly seed?: number;
  readonly assets: readonly AssetRecipe[];
}

const [file, outDir] = process.argv.slice(2);
if (!file || !outDir) {
  process.stderr.write('usage: game-look-bake <name.recipes.json> <out-dir>\n');
  process.exit(2);
}
const recipe = JSON.parse(readFileSync(file, 'utf8')) as RecipeFile;
const started = Date.now();
const atlas = bakeAtlas(recipe.assets, recipe);
const name = basename(file).replace(/(\.recipes)?\.json$/, '');
mkdirSync(outDir, { recursive: true });
const png = encodePng(atlas.width, atlas.height, atlas.data, (raw) => deflateSync(raw, { level: 9 }));
writeFileSync(resolve(outDir, `${name}.png`), png);
writeFileSync(resolve(outDir, `${name}.frames.json`), JSON.stringify({ width: atlas.width, height: atlas.height, frames: atlas.frames }, null, 1));
process.stdout.write(`${name}: ${recipe.assets.length} assets, ${atlas.width}x${atlas.height}, ${(png.length / 1024).toFixed(0)} KB png, ${Date.now() - started} ms\n`);
