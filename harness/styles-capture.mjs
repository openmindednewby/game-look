import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] ?? resolve(here, 'styles-out'));
const ids = (process.argv[3] ?? 'toybox,glow,ink,neon,paper').split(',');
const STEP = process.env.STYLES_STEP ?? 'frames,perf';
const FRAMES = 90;
const READY_MS = 180000;
const sha = execSync('git rev-parse --short HEAD', { cwd: here }).toString().trim();
const SHOTS = [['chase', 'mobile'], ['chase', 'desktop'], ['fp', 'mobile'], ['fp', 'desktop'], ['hero', 'desktop'], ['hazards', 'desktop'], ['fx', 'desktop'], ['board', 'desktop']];
const DEVICES = {
  mobile: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
};
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const TIERS = [{ tier: '144hz', cpu: 1, budgetMs: 6.9 }, { tier: '60hz', cpu: 4, budgetMs: 16.7 }];
const url = (qs) => `${pathToFileURL(resolve(here, 'styles.html')).href}?${qs}`;

mkdirSync(resolve(outDir, 'frames'), { recursive: true });
const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });

async function load(page, qs) {
  await page.goto(url(qs));
  await page.waitForFunction(() => window.__ready === true, null, { timeout: READY_MS });
  const err = await page.evaluate(() => window.__error);
  if (err) {throw new Error(`${qs}: ${err}`);}
}

const frames = [];
if (STEP.includes('frames')) {
  for (const [kind, dev] of Object.entries(DEVICES)) {
    const ctx = await browser.newContext(dev);
    const page = await ctx.newPage();
    for (const id of ids) {
      for (const [shot, vp] of SHOTS.filter((s) => s[1] === kind)) {
        await load(page, `style=${id}&shot=${shot}`);
        const image = `frames/${shot}-${vp}-${id}.png`;
        await page.screenshot({ path: resolve(outDir, image) });
        const cost = await page.evaluate(() => window.__cost);
        frames.push({ style: id, shot, viewport: vp, image, ...cost });
        process.stdout.write(`${id} ${shot} ${vp} ${cost.calls} calls ${cost.triangles} tris\n`);
      }
    }
    await ctx.close();
  }
}

const perf = [];
if (STEP.includes('perf')) {
  for (const t of TIERS) {
    const ctx = await browser.newContext(PHONE);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: t.cpu });
    for (const id of ids) {
      for (const cam of ['chase', 'fp']) {
        await load(page, `style=${id}&shot=${cam}&dpr=1.75&perf=${FRAMES}${process.env.STYLES_QS ?? ""}`);
        const p = await page.evaluate(() => ({ ...window.__perf, ...window.__cost }));
        perf.push({ style: id, cam, ...t, ...p, pass: p.p95Ms <= t.budgetMs });
        process.stdout.write(`${id} ${cam} ${t.tier} p50 ${p.medianMs.toFixed(1)} p95 ${p.p95Ms.toFixed(1)} ms ${p.calls} calls\n`);
      }
    }
    await ctx.close();
  }
}
await browser.close();
writeFileSync(resolve(outDir, 'costs.json'), JSON.stringify({ gameLookSha: sha, note: 'emulated: headless Chromium, ANGLE d3d11 on this PC, phone 390x844 at dpr 1.75, CPU throttle via CDP (144hz tier 1x, 60hz tier 4x), MSAA on, each frame = render + 1px readPixels sync; not a device reading', frames, perf }, null, 1));
