import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] ?? resolve(here, 'frames', 'perf.json'));
const FRAMES = 60;
const ONLY_PROFILE = process.env.PERF_PROFILE;
const ONLY_TIER = process.env.PERF_TIER;
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const PROFILES = [
  { name: 'phone-144-cpu1x', device: PHONE, cpu: 1, dpr: 1.75 },
  { name: 'phone-cpu4x', device: PHONE, cpu: 4, dpr: 1.75 },
  { name: 'desktop', device: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }, cpu: 1, dpr: 1 },
];
const RUNS = [];
const TIERS = (process.env.PERF_TIERS ?? 'high,low').split(',');
for (const cam of ['chase', 'fp']) for (const tier of TIERS) RUNS.push({ cam, tier });

const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=d3d11', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const results = [];
for (const prof of PROFILES) {
  if (ONLY_PROFILE && prof.name !== ONLY_PROFILE) continue;
  for (const run of RUNS) {
    if (ONLY_TIER && run.tier !== ONLY_TIER) continue;
    const context = await browser.newContext(prof.device);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpu });
    await page.goto(`${pathToFileURL(resolve(here, 'index.html')).href}?look=${process.env.PERF_LOOK ?? 'painted-glow-p1'}&cam=${run.cam}&tier=${run.tier}&dpr=${prof.dpr}&perf=${FRAMES}${process.env.PERF_QS ?? ''}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000 });
    const perf = await page.evaluate(() => window.__perf);
    const gpu = await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    });
    results.push({ profile: prof.name, cpuThrottle: prof.cpu, ...run, gpu, ...perf });
    console.log(prof.name, run.cam, run.tier, `p50 ${perf.medianMs.toFixed(1)} p95 ${perf.p95Ms.toFixed(1)} ms, ${perf.calls} calls, targets ${perf.postTargetMB.toFixed(1)} MB, tex ${perf.sceneTexMB.toFixed(2)} MB`);
    await context.close();
  }
}
await browser.close();
writeFileSync(out, JSON.stringify({ note: 'emulated: headless Chromium, ANGLE d3d11 on this PC, CPU throttle via CDP; each frame = post.render + 1px readPixels sync; not a device reading', frames: FRAMES, results }, null, 1));
