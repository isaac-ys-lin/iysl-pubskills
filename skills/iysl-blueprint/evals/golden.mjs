// Digest of what each design layer draws, to prove a change left the other layers alone.
// node evals/golden.mjs out.json [--root <skill dir>] [--skip kind,kind] [--layers blue,clay,work]
// node evals/golden.mjs --compare before.json after.json [--layers blue,clay]
// Builds the coverage story and the example stories under each layer and mode with <root>/scripts/pptx.js, then hashes every
// slide, chart and picture inside the decks. Embedded workbooks and document properties carry timestamps and are left out.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { coverageStory } from './coverage.mjs';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const layers = (flag('--layers') ?? 'blue,clay,work').split(',');

if (args[0] === '--compare') {
  const [before, after] = [args[1], args[2]].map((f) => JSON.parse(readFileSync(f, 'utf8')));
  let differ = 0, same = 0, missing = 0;
  for (const [key, hash] of Object.entries(before.parts)) {
    if (!layers.includes(key.split('/')[0])) continue;
    if (!(key in after.parts)) { missing++; console.log(`缺少：${key}`); }
    else if (after.parts[key] !== hash) { differ++; console.log(`不同：${key}`); }
    else same++;
  }
  for (const key of Object.keys(before.warnings)) {
    if (!layers.includes(key.split('/')[0])) continue;
    if (JSON.stringify(before.warnings[key]) !== JSON.stringify(after.warnings[key])) { differ++; console.log(`警告不同：${key}`); }
  }
  console.log(`${layers.join('、')}：相同 ${same} 個、不同 ${differ} 個、缺少 ${missing} 個`);
  process.exit(differ || missing ? 1 : 0);
}

const out = args.find((a) => !a.startsWith('--'));
if (!out) { console.error('用法：node evals/golden.mjs out.json [--root dir] [--skip kinds] [--layers blue,clay,work]'); process.exit(1); }
const root = resolve(flag('--root') ?? fileURLToPath(new URL('..', import.meta.url)));
const skip = new Set((flag('--skip') ?? '').split(',').filter(Boolean));
const brand = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).brand.toUpperCase();
const work = mkdtempSync(join(tmpdir(), 'golden-'));
const parts = {}, warnings = {};

try {
  for (const mode of ['present', 'read']) {
    const { story } = coverageStory({ mode, skip });
    const coverage = join(work, `coverage-${mode}.json`);
    writeFileSync(coverage, JSON.stringify(story));
    const stories = { coverage, ...(mode === 'present'
      ? { story: join(root, 'examples/story.json'), explain: join(root, 'examples/story-explain.json'), charts: join(root, 'examples/story-charts.json') }
      : { read: join(root, 'examples/story-read.json') }) };
    for (const layer of layers) {
      const tokens = join(root, 'design', layer === 'work' ? 'tokens.json' : `tokens.${layer}.json`);
      if (!existsSync(tokens)) continue;
      for (const [name, file] of Object.entries(stories)) {
        const deck = join(work, `${layer}-${mode}-${name}.pptx`), key = `${layer}/${mode}/${name}`;
        const run = spawnSync(process.execPath, [join(root, 'scripts/pptx.js'), file, deck], { encoding: 'utf8', env: { ...process.env, [`${brand}_TOKENS`]: tokens, [`${brand}_MODE`]: mode } });
        if (run.status !== 0) { warnings[key] = [`建置失敗：${(run.stderr || run.stdout).trim().split('\n').at(-1)}`]; continue; }
        warnings[key] = `${run.stdout}\n${run.stderr}`.split('\n').filter((l) => l.startsWith('警告'));
        const zip = await JSZip.loadAsync(readFileSync(deck));
        for (const path of Object.keys(zip.files).sort()) {
          if (!/^ppt\/(slides\/slide\d+\.xml|charts\/chart\d+\.xml|media\/)/.test(path) || zip.files[path].dir) continue;
          parts[`${key}/${path}`] = createHash('sha256').update(await zip.file(path).async('nodebuffer')).digest('hex').slice(0, 16);
        }
      }
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
writeFileSync(out, `${JSON.stringify({ root, parts, warnings }, null, 1)}\n`);
const count = Object.values(warnings).reduce((n, w) => n + w.length, 0);
console.log(`${Object.keys(parts).length} 個元件、${count} 則警告：${out}`);
