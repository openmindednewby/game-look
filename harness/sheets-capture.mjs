import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] ?? resolve(here, 'sheets-out'));
const sheets = JSON.parse(process.argv[3] ?? '[]');
const READY_MS = 120000;
const sha = execSync('git rev-parse --short HEAD', { cwd: here }).toString().trim();
mkdirSync(resolve(outDir, 'frames'), { recursive: true });

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const results = [];
for (const s of sheets) {
  for (let i = 0; i < s.options; i++) {
    const url = `${pathToFileURL(resolve(here, 'sheets.html')).href}?sheet=${s.id}&opt=${i}`;
    await page.goto(url);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: READY_MS });
    const err = await page.evaluate(() => window.__error);
    if (err) {throw new Error(`${s.id} ${i}: ${err}`);}
    const cost = await page.evaluate(() => window.__cost);
    const image = `frames/${s.id}-${String.fromCharCode(97 + i)}.png`;
    await page.screenshot({ path: resolve(outDir, image) });
    results.push({ sheet: s.id, option: i, image, ...cost });
    process.stdout.write(`${s.id} ${i} ${JSON.stringify(cost)}\n`);
  }
}
await browser.close();
writeFileSync(resolve(outDir, 'costs.json'), JSON.stringify({ gameLookSha: sha, results }, null, 1));
