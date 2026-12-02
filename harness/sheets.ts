import { bakeBand, bakeGlow, bakeSprite, smearSprite } from '../src/bake';
import type { BakedSprite } from '../src/bake';
import { SHEETS } from './sheets/painted-forest.sheets';
import type { Item, Panel, Src } from './sheets/sheet-types';

const REF_W = 300;
const HEAD_H = 44;
const SMEAR_SHARE = 0.7;
const cache = new Map<string, BakedSprite>();

function bake(src: Src): BakedSprite {
  const key = JSON.stringify(src);
  const hit = cache.get(key);
  if (hit) {return hit;}
  let s: BakedSprite;
  if ('sprite' in src) {s = bakeSprite(src.sprite, src.seed ?? 1);}
  else if ('glow' in src) {s = bakeGlow(src.glow);}
  else if ('band' in src) {s = bakeBand(src.band);}
  else {s = { width: src.w, height: src.h, data: fillData(src.fill, src.w, src.h) };}
  cache.set(key, s);
  return s;
}

function fillData(hex: string, w: number, h: number): Uint8ClampedArray {
  const n = parseInt(hex.replace('#', ''), 16);
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = (n >> 16) & 255; d[i + 1] = (n >> 8) & 255; d[i + 2] = n & 255; d[i + 3] = 255;
  }
  return d;
}

function toCanvas(s: BakedSprite): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = s.width;
  c.height = s.height;
  c.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(s.data), s.width, s.height), 0, 0);
  return c;
}

function drawItem(ctx: CanvasRenderingContext2D, it: Item): void {
  let s = bake(it.src);
  const crop = it.crop ?? [0, 0, 1, 1];
  const sw = s.width * crop[2];
  const sh = s.height * crop[3];
  const w = it.w ?? (it.h ? (it.h * sw) / sh : sw);
  const h = it.h ?? (w * sh) / sw;
  if (it.filter === 'smear') {s = smearSprite(s, s.width * SMEAR_SHARE, 10);}
  ctx.save();
  ctx.globalAlpha = it.alpha ?? 1;
  ctx.globalCompositeOperation = it.add ? 'lighter' : 'source-over';
  ctx.filter = it.filter === 'silhouette' ? 'brightness(0)' : it.filter === 'grey' || it.filter === 'smear' ? 'grayscale(1)' : 'none';
  ctx.translate(it.x + (it.flipX ? w : 0), it.y + (it.flipY ? h : 0));
  ctx.scale(it.flipX ? -1 : 1, it.flipY ? -1 : 1);
  ctx.drawImage(toCanvas(s), s.width * crop[0], s.height * crop[1], sw, sh, 0, 0, w, h);
  ctx.restore();
}

function panelEl(p: Panel): HTMLElement {
  const el = document.createElement('div');
  el.className = 'panel';
  Object.assign(el.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px`, background: p.bg });
  const c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  const ctx = c.getContext('2d');
  if (ctx) {p.items.forEach((it) => drawItem(ctx, it));}
  el.appendChild(c);
  const lab = document.createElement('span');
  lab.className = 'lab';
  lab.textContent = p.label;
  el.appendChild(lab);
  p.items.filter((it) => it.text).forEach((it) => {
    const t = document.createElement('span');
    t.className = 'tag';
    t.textContent = it.text ?? '';
    Object.assign(t.style, { left: `${it.x}px`, top: `${it.y + (it.h ?? 0) + 4}px` });
    el.appendChild(t);
  });
  return el;
}

function gameCost(srcs: readonly Src[]): { texKB: number; bakeMs: number } {
  const t0 = performance.now();
  let bytes = 0;
  srcs.forEach((src) => {
    cache.delete(JSON.stringify(src));
    const s = bake(src);
    bytes += s.width * s.height * 4;
  });
  return { texKB: Math.round(bytes / 1024), bakeMs: Math.round(performance.now() - t0) };
}

function main(): void {
  const q = new URLSearchParams(location.search);
  const sheet = SHEETS.find((s) => s.id === q.get('sheet')) ?? SHEETS[0];
  const opt = sheet?.options[Number(q.get('opt') ?? 0)];
  if (!sheet || !opt) {throw new Error('unknown sheet or option');}
  const letter = String.fromCharCode(65 + sheet.options.indexOf(opt));
  const refs = document.getElementById('refs');
  if (refs) {
    refs.innerHTML = `<h2>Reference: quality only</h2>${sheet.refs.map((r) => `<figure><img src="${r.file}"><figcaption>${r.note}</figcaption></figure>`).join('')}<p class="q">${sheet.quality}</p>`;
  }
  const head = document.getElementById('head');
  if (head) {head.innerHTML = `<b>${sheet.element}</b> <span>Option ${letter}: ${opt.name}</span><i>made by code, game-look recipes</i>`;}
  const area = document.getElementById('sheet');
  opt.panels.forEach((p) => area?.appendChild(panelEl(p)));
  const cost = { layers: opt.layers, assets: opt.game.length, ...gameCost(opt.game) };
  const foot = document.getElementById('cost');
  if (foot) {foot.textContent = `In game: ${cost.layers} draw call(s), ${cost.assets} baked asset(s), ${cost.texKB} KB texture (RGBA, before compression), bake ${cost.bakeMs} ms`;}
  Object.assign(window, { __cost: cost, __ready: true, __layout: { refW: REF_W, headH: HEAD_H } });
}

window.addEventListener('load', () => {
  try {main();} catch (e) {Object.assign(window, { __error: String(e), __ready: true });}
});
