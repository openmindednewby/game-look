import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] ?? resolve(here, 'frames'));
const only = process.argv[3];
const LOOKS = [['dusk-ribbon', 'dusk-ribbon'], ['toy-diorama', 'toy-diorama'], ['painted-glow', 'painted-glow'], ['painted-glow-p1', 'painted-glow-p1'],
  ['p1-chase', 'painted-glow-p1&cam=chase&tier=low'], ['p1-fp', 'painted-glow-p1&cam=fp&tier=low'],
  ['p1hi-chase', 'painted-glow-p1&cam=chase&tier=high'], ['p1hi-fp', 'painted-glow-p1&cam=fp&tier=high'],
  ['r3-chase', 'painted-glow-r3&cam=chase&tier=low'], ['r3-fp', 'painted-glow-r3&cam=fp&tier=low'],
  ['r3fast-chase', 'painted-glow-r3&cam=chase&tier=fast'], ['r3fast-fp', 'painted-glow-r3&cam=fp&tier=fast']];
const DEVICES = {
  mobile: { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
};
const READY_TIMEOUT_MS = 240000;

const pkg = JSON.parse(readFileSync(resolve(here, '../package.json'), 'utf8'));
const three = JSON.parse(readFileSync(resolve(here, '../node_modules/three/package.json'), 'utf8'));
const sha = execSync('git rev-parse --short HEAD', { cwd: here }).toString().trim();
const dirty = execSync('git status --porcelain -- src harness', { cwd: here }).toString().trim() !== '';
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [lookName, look] of LOOKS) {
  for (const [vp, device] of Object.entries(DEVICES)) {
    const name = `${lookName}-${vp}`;
    if (only && !name.startsWith(only)) continue;
    const context = await browser.newContext(device);
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${pathToFileURL(resolve(here, 'index.html')).href}?look=${look}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: READY_TIMEOUT_MS });
    const file = resolve(outDir, `${name}.png`);
    await page.screenshot({ path: file });
    const samples = await page.evaluate(() => window.__samples);
    const warnings = await page.evaluate(() => window.__warnings);
    const perf = await page.evaluate(() => window.__perf);
    writeFileSync(resolve(outDir, `${name}.samples.json`), JSON.stringify(samples, null, 1));
    writeFileSync(resolve(outDir, `${name}.manifest.json`), JSON.stringify({
      source: 'engine', engine: `three ${three.version} + ${pkg.name} ${pkg.version}`, build: dirty ? `${sha}-dirty` : sha,
      capture: 'playwright chromium device descriptor (swiftshader WebGL2)', viewport: `${device.viewport.width}x${device.viewport.height}`,
      captured_at: new Date().toISOString(), look, perf: { ...perf, note: 'headless swiftshader (CPU WebGL), not a device reading' }, recipeWarnings: warnings, pageErrors: errors,
    }, null, 1));
    console.log(name, errors.length ? `ERRORS ${errors.join(' | ')}` : 'ok', warnings.length ? `warnings: ${warnings.join('; ')}` : '');
    if (errors.length) process.exitCode = 1;
    await context.close();
  }
}
await browser.close();
