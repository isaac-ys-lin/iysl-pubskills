// The key-plate layer's acceptance rules, kept as tests: the design tokens prove themselves, every setting has a reader,
// no color lives outside the tokens, and every page of the coverage deck passes the per-page audit in both modes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { calcAPCA } from 'apca-w3';
import { checkDesign, apca } from '../scripts/check-design.js';
import { documentCategories, categoryColors } from '../scripts/core.js';
import { build } from '../scripts/pptx.js';
import { auditDeck } from '../evals/page-audit.mjs';
import { loadTokens } from '../scripts/tokens.js';
import { coverageStory } from '../evals/coverage.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const work = () => JSON.parse(readFileSync(join(root, 'design/tokens.json'), 'utf8'));
const node = (args, env = {}) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } });
const temp = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'keyplate-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('設計層自證：灰階具名、無彩、OKLab 明度等距、每階可放字；結構色都在灰階上；字級都在 √2 階梯上', () => {
  const design = work();
  assert.deepEqual(checkDesign(design).failures, []);
  assert.ok(Object.keys(design.color.ladder).length <= 7);
  const broken = (change, pattern) => {
    const d = work();
    change(d);
    assert.match(checkDesign(d).failures.join('\n'), pattern);
  };
  broken((d) => { d.color.ladder.graphite = '#606060'; d.color.textSecondary = d.color.mark = d.color.unchanged = '#606060'; d.color.ordered[2] = d.color.series[2] = '#606060'; d.fill.estimate.svg.stroke = '#606060'; }, /偏離平均/);
  broken((d) => { d.color.grid = '#E5E5E5'; }, /color\.grid #E5E5E5 不在灰階上/);
  broken((d) => { d.color.text = d.color.focus; }, /color\.text .* 不在灰階上/);
  broken((d) => { d.color.ladder.charcoal = '#3F3F4F'; }, /彩度/);
  broken((d) => { d.color.focus = d.color.ladder.graphite; }, /幾乎沒有彩度/);
  broken((d) => { d.colorChecks.apca.textSecondary = 80; }, /APCA Lc/);
  broken((d) => { d.type.sub.px = 36; }, /type\.sub 36px 不在字級階梯上/);
  broken((d) => { d.read.type.source = 16; }, /read\.type\.source 16px/);
  broken((d) => { d.type.source.px = 17; d.type.scale.base = 17; }, /小於最小字級/);
});

test('APCA 的算式和 apca-w3 一致', () => {
  for (const ink of ['#1A1A1A', '#696969', '#1E3A7A', '#FFFFFF', '#C4C4C4']) {
    for (const paper of ['#FFFFFF', '#F5F5F5', '#1A1A1A']) assert.ok(Math.abs(apca(ink, paper) - Number(calcAPCA(ink, paper))) < 0.01, `${ink} on ${paper}`);
  }
});

test('設計層的每個設定都有程式在讀；scripts、assets 與設計文件裡沒有代幣以外的色碼', (t) => {
  const dir = temp(t), trace = join(dir, 'trace.txt'), env = { BLUEPRINT_TOKENS_TRACE: trace };
  // A deck that reaches the conditional settings: a missing value, an unchanged delta and a percentage-point delta.
  const extra = { title: '設定', pages: [
    { type: 'numbers', claim: '三個數字', sources: { source: '虛構示意' }, visual: { items: [
      { label: '持平', value: 10, prev: 10 }, { label: '佔比', value: 12, prev: 10, suffix: '%', deltaMode: 'pp' }, { label: '缺值', value: null }] } },
  ] };
  for (const [name, story] of [['present', coverageStory().story], ['read', coverageStory({ mode: 'read' }).story], ['svg', coverageStory({ svg: true }).story], ['extra', extra]]) {
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(story));
    const made = node(['scripts/pptx.js', join(dir, `${name}.json`), join(dir, `${name}.pptx`)], env);
    assert.equal(made.status, 0, made.stderr);
  }
  assert.equal(node(['scripts/report.js', 'examples/report.json', join(dir, 'report.html')], env).status, 0);
  assert.equal(node(['scripts/check-design.js'], env).status, 0);
  assert.equal(node(['scripts/svg.js', 'examples/bridge.json', join(dir, 'chart.svg')], env).status, 0);
  assert.equal(node(['evals/page-audit.mjs', join(dir, 'present.pptx'), '--check'], env).status, 0);
  const read = new Set(readFileSync(trace, 'utf8').split('\n'));
  const leaves = [];
  const walk = (v, path) => {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) leaves.push(path);
    else for (const [k, child] of Object.entries(v)) walk(child, path ? `${path}.${k}` : k);
  };
  walk(work(), '');
  assert.deepEqual(leaves.filter((leaf) => !read.has(leaf)), []);

  const hexes = (text) => [...text.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)].map((m) => (m[0].length === 4 ? '#' + [...m[0].slice(1)].map((c) => c + c).join('') : m[0]).toLowerCase());
  const bound = new Set(hexes(JSON.stringify(work())));
  const files = [...readdirSync(join(root, 'scripts')).map((f) => `scripts/${f}`), ...readdirSync(join(root, 'assets')).map((f) => `assets/${f}`), 'design/spec.md', 'design/README.md', 'design/brief.md'];
  const stray = files.flatMap((file) => [...new Set(hexes(readFileSync(join(root, file), 'utf8')).filter((h) => !bound.has(h)))].map((h) => `${file} ${h}`));
  assert.deepEqual(stray, []);
});

test('涵蓋簡報每一頁都過關：簡報與閱讀版，0 離格、每頁至多 4 種字級、線寬 3 種、0 圓角陰影漸層、結構 0 彩色、去色後層級成立', (t) => {
  const dir = temp(t);
  for (const mode of ['present', 'read']) {
    const { story, manifest } = coverageStory({ mode });
    writeFileSync(join(dir, `${mode}.json`), JSON.stringify(story));
    writeFileSync(join(dir, `${mode}.manifest.json`), JSON.stringify(manifest));
    const made = node(['scripts/pptx.js', join(dir, `${mode}.json`), join(dir, `${mode}.pptx`)]);
    assert.equal(made.status, 0, made.stderr);
    const audit = node(['evals/page-audit.mjs', join(dir, `${mode}.pptx`), '--story', join(dir, `${mode}.json`), '--manifest', join(dir, `${mode}.manifest.json`), '--check'], { BLUEPRINT_MODE: mode });
    assert.equal(audit.status, 0, `${mode}\n${audit.stderr}`);
    assert.match(audit.stdout, new RegExp(`通過：${story.pages.length} 頁`));
    assert.ok(story.pages.length >= 73);
  }
});

test('字級與焦點在建檔當下就數：每頁記下的字級和事後稽核讀到的一樣；超過額度建檔警告、check.mjs 不通過', async (t) => {
  const dir = temp(t);
  const { story } = coverageStory();
  const { buffer, measured, warnings } = await build(story, { baseDir: root });
  writeFileSync(join(dir, 'deck.pptx'), buffer);
  const audit = await auditDeck(join(dir, 'deck.pptx'), loadTokens(), { story });
  assert.equal(measured.length, story.pages.length);
  assert.deepEqual(measured.map((p) => p.sizes), audit.map((p) => p.sizes));
  const layer = work();
  assert.ok(measured.every((p) => p.sizes.length <= layer.budget.sizesPerPage && p.focus <= layer.budget.focusPerPage));
  assert.ok(measured.some((p) => p.focus >= 1), '涵蓋簡報至少有一頁用到焦點');
  assert.deepEqual(warnings.filter((w) => /種字級|處焦點/.test(w)), []);
  // 把額度調到 1 種：建檔照樣完成但逐頁警告，驗收器把它當成不通過。
  layer.budget.sizesPerPage = 1;
  writeFileSync(join(dir, 'tight.json'), JSON.stringify(layer));
  const env = { BLUEPRINT_TOKENS: join(dir, 'tight.json') };
  const made = node(['scripts/pptx.js', 'examples/story.json', join(dir, 'tight.pptx')], env);
  assert.equal(made.status, 0, made.stderr);
  assert.match(made.stdout + made.stderr, /第 \d+ 頁用了 \d+ 種字級（[\d.、]+ px），上限 1 種/);
  const checked = node(['evals/check.mjs', 'examples/story.json', 'evals/fixtures/example-script.md'], env);
  assert.notEqual(checked.status, 0);
  assert.match(checked.stdout + checked.stderr, /種字級/);
});

test('灰階圖不佔類別色位：之後的類別圖從第一個類別色取起，灰階圖的灰依自己的順序', () => {
  const layer = work();
  const share = (categories, extra = {}) => ({ kind: 'share', categories, rows: [{ label: '甲', values: categories.map(() => 1) }], ...extra });
  const visuals = [share(['睡眠', '工作', '家務'], { palette: 'ink' }), share(['獨處', '伴侶'])];
  const order = documentCategories(visuals);
  assert.deepEqual(order, ['獨處', '伴侶']);
  assert.deepEqual([...categoryColors(['獨處', '伴侶'], { order }).colors.values()], layer.color.categorical.slice(0, 2));
  assert.deepEqual([...categoryColors(['睡眠', '工作', '家務'], { order, ink: true }).colors.values()], layer.color.series.slice(0, 3));
  // 沒寫 palette 或寫 hue 的圖照舊佔位。
  assert.deepEqual(documentCategories([share(['睡眠'], { palette: 'hue' }), share(['獨處'])]), ['睡眠', '獨處']);
});

test('涵蓋簡報分色：結構沒有專色與增減訊號以外的彩色，類別色只出現在分辨類別的圖，每頁焦點不超過額度', (t) => {
  const dir = temp(t);
  const { story, manifest } = coverageStory({ svg: true });
  writeFileSync(join(dir, 'svg.json'), JSON.stringify(story));
  writeFileSync(join(dir, 'svg.manifest.json'), JSON.stringify(manifest));
  // 最後一個類別色與專色同色，像素分不出來；量的時候把專色換成不和任何角色撞色相的替身，類別藍就不會被數成焦點。
  const layer = work();
  assert.equal(layer.color.categorical.at(-1), layer.color.focus);
  layer.color.focus = '#9A7B00';
  writeFileSync(join(dir, 'stand-in.json'), JSON.stringify(layer));
  const made = node(['scripts/pptx.js', join(dir, 'svg.json'), join(dir, 'svg.pptx')], { BLUEPRINT_TOKENS: join(dir, 'stand-in.json') });
  assert.equal(made.status, 0, made.stderr);
  const plates = node(['evals/ink-plates.mjs', join(dir, 'svg.pptx'), '--tokens', join(dir, 'stand-in.json'), '--manifest', join(dir, 'svg.manifest.json'), '--csv', join(dir, 'ink.csv'), '--check']);
  assert.equal(plates.status, 0, plates.stderr);
  assert.doesNotMatch(plates.stderr, /色相相同/);
  // 用原本的設計層量，稽核要說明類別色與專色同色，不能默默把類別算成焦點。
  const plain = node(['scripts/pptx.js', join(dir, 'svg.json'), join(dir, 'plain.pptx')]);
  assert.equal(plain.status, 0, plain.stderr);
  assert.match(node(['evals/ink-plates.mjs', join(dir, 'plain.pptx')]).stderr, /類別色 #1E3A7A 與專色 #1E3A7A 色相相同/);
  const rows = readFileSync(join(dir, 'ink.csv'), 'utf8').trim().split('\n').slice(1).map((line) => line.split(','));
  assert.equal(rows.length, story.pages.length);
  assert.ok(rows.every((r) => Number(r[4]) === 0 && Number(r[8]) === 0), '結構裝飾色、圖表裡色票以外的彩色都應為 0');
  // 類別色只落在用類別分色的圖上：share、sharetrend、waffle、mekko、contrib、categorical 的 grouped、沒有 focus 的多系列 line。
  const byCategory = story.pages.flatMap((page, i) => (documentCategories([page.visual]).length ? [i + 1] : []));
  assert.ok(byCategory.length >= 5);
  assert.deepEqual(rows.filter((r) => Number(r[7]) > 0).map((r) => Number(r[0])), byCategory);
  assert.ok(rows.some((r) => Number(r[9]) >= 1) && rows.every((r) => Number(r[9]) <= 2), '焦點處數應在 1 到 2 之間');
});
