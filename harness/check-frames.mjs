import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(process.argv[2] ?? resolve(here, 'frames'));
const only = process.argv[3];
const SCRIPTS = resolve(here, '../../../../.claude/skills/visual-foundation/scripts');
const VF = resolve(SCRIPTS, 'vf_measure.py');
const CRAFT = resolve(SCRIPTS, 'craft_gate.py');
const MIN_GAP = 15;
const LOOKS = ['dusk-ribbon', 'toy-diorama', 'painted-glow'];
const VIEWPORTS = ['mobile', 'desktop'];
const PAIRS = [['ground', 'road'], ['hazard', 'hazardSurround'], ['actor', 'actorSurround']];
const CVD = ['deutan', 'protan', 'tritan'];

const py = (args) => {
  const r = spawnSync('python', args, { encoding: 'utf8' });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const box = (s) => `${s.x},${s.y},${s.w},${s.h}`;

function gaps(img, samples) {
  return PAIRS.map(([a, b]) => {
    if (!samples[a]?.onScreen || !samples[b]?.onScreen) return { pair: `${a}-${b}`, gap: null, ok: false, note: 'sample off screen' };
    const { out } = py([VF, 'layers', img, '--sample', `${a}=${box(samples[a])}`, '--sample', `${b}=${box(samples[b])}`]);
    const m = /->\s*\S+:\s*([\d.]+)/.exec(out);
    const gap = m ? Number(m[1]) : null;
    return { pair: `${a}-${b}`, gap, ok: gap !== null && gap >= MIN_GAP };
  });
}

const result = { measuredWith: 'vf_measure.py layers/stats/views + craft_gate.py check', minGap: MIN_GAP, looks: {} };
for (const look of LOOKS) {
  const frames = [];
  for (const vp of VIEWPORTS) {
    const name = `${look}-${vp}`;
    const img = resolve(dir, `${name}.png`);
    if (!existsSync(img)) continue;
    const prevFile = resolve(dir, `checks-${look}.json`);
    if (only && only !== name && existsSync(prevFile)) {
      const prev = JSON.parse(readFileSync(prevFile, 'utf8')).frames.find((f) => f.viewport === vp);
      if (prev) { frames.push(prev); continue; }
    }
    const samples = JSON.parse(readFileSync(resolve(dir, `${name}.samples.json`), 'utf8'));
    const viewsDir = resolve(dir, 'views', name);
    mkdirSync(viewsDir, { recursive: true });
    py([VF, 'views', img, '--out', viewsDir]);
    const cvd = Object.fromEntries(CVD.map((k) => {
      const f = readdirSync(viewsDir).find((n) => n.includes(k));
      return [k, f ? gaps(resolve(viewsDir, f), samples) : [{ pair: 'all', gap: null, ok: false, note: 'view missing' }]];
    }));
    const craft = py([CRAFT, 'check', img, '--manifest', resolve(dir, `${name}.manifest.json`)]);
    frames.push({
      viewport: vp, image: `frames/${name}.png`,
      stats: py([VF, 'stats', img]).out.split('\n'),
      gaps: gaps(img, samples), cvd,
      craftGate: { status: craft.status === 0 ? 'pass' : 'fail', output: craft.out.split('\n') },
    });
  }
  const contrast = frames.length === 2 && frames.every((f) => f.gaps.every((g) => g.ok));
  const cvdOk = frames.length === 2 && frames.every((f) => CVD.every((k) => f.cvd[k].every((g) => g.ok)));
  const entry = {
    look, frames,
    checks: {
      contrast: contrast ? 'pass' : 'fail', cvd: cvdOk ? 'pass' : 'fail',
      textFit: 'n/a -- a target frame has no text', tapSize: 'n/a -- a target frame has no controls',
      formAlignment: 'n/a -- no form', smallSize: 'n/a -- no logo or icon',
    },
    craftGate: frames.every((f) => f.craftGate.status === 'pass') ? 'pass' : 'fail',
  };
  writeFileSync(resolve(dir, `checks-${look}.json`), JSON.stringify(entry, null, 1));
  result.looks[look] = { checks: entry.checks, craftGate: entry.craftGate, gaps: Object.fromEntries(frames.map((f) => [f.viewport, f.gaps.map((g) => `${g.pair} ${g.gap}`)])) };
  console.log(look, JSON.stringify(result.looks[look]));
}
const all = Object.values(result.looks);
result.checks = {
  contrast: all.every((l) => l.checks.contrast === 'pass') ? 'pass' : 'fail',
  cvd: all.every((l) => l.checks.cvd === 'pass') ? 'pass' : 'fail',
  textFit: 'n/a -- target frames have no text', tapSize: 'n/a -- target frames have no controls',
  formAlignment: 'n/a -- no form', smallSize: 'n/a -- no logo or icon',
};
writeFileSync(resolve(dir, '..', 'checks-1.json'), JSON.stringify(result, null, 1));
