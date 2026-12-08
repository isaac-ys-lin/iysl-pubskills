import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { T, prepare } from '../scripts/core.js';
import { render, reportHeight } from '../scripts/svg.js';
import { build } from '../scripts/pptx.js';
import { buildReport } from '../scripts/report.js';
import { figurePaletteWarnings } from '../scripts/figure.js';
import { check } from '../evals/check.mjs';

const spec = JSON.parse(readFileSync(new URL('../examples/swimlane.json', import.meta.url)));
const story = visual => ({ title: '場地交接', pages: [{
  type: 'evidence', claim: '帶領人回報後由管理員確認', visual,
  sources: { source: spec.source }, notes: '依角色說明現場作業順序。',
}] });
const source = '由值班管理員確認交付場地，活動帶領人於活動結束後回報復原狀況，值班管理員確認後結案。';

test('泳道依首次出現列角色，按原稿從左向右，只有明選的步驟上色', () => {
  assert.deepEqual(prepare(spec).owners, ['值班管理員', '活動帶領人']);
  assert.ok(!render(spec).body.includes(T.color.focus));
  assert.ok(render({ ...spec, focus: 0 }).body.includes(T.color.focus));
  assert.throws(() => prepare({ ...spec, focus: -1 }), /focus/);
  assert.throws(() => prepare({ ...spec, steps: Array(2).fill(spec.steps[0]) }), /同一角色/);
  assert.throws(() => prepare({ ...spec, steps: [{ owner: '甲' }, spec.steps[0]] }), /owner/);
});

test('無數字稿可用可編輯泳道；指定 SVG 時保留圖像後備', async () => {
  assert.equal((await check(story(spec), source)).pages, 1);
  const repeated = Array(3).fill(story(spec).pages[0]);
  assert.ok((await check({ pages: repeated }, source)).warnings.some(w => w.includes('連用概念圖')));
  const pptx = await JSZip.loadAsync((await build(story(spec))).buffer);
  const slide = await pptx.file('ppt/slides/slide1.xml').async('string');
  assert.doesNotMatch(slide, /<p:pic>/);
  for (const label of ['值班管理員', '活動帶領人', '確認後結案']) assert.ok(slide.includes(label));
  assert.match(slide, /prst="line"/);
  const imageDeck = await JSZip.loadAsync((await build(story({ ...spec, native: false }))).buffer);
  assert.match(await imageDeck.file('ppt/slides/slide1.xml').async('string'), /<p:pic>/);
  assert.ok(Object.keys(imageDeck.files).some(name => name.endsWith('.svg')));
});

test('責任與步驟在報告附表都靠左；長標籤換成兩行時高度跟著增加，放不進兩行就報錯', () => {
  const long = '依 SOP-A3 核對場地與器材條件後記錄例外';
  const steps = (n, label) => Array.from({ length: n }, (_, i) => ({ owner: '甲乙丙丁'[i % 4], label }));
  const chart = { ...spec, steps: steps(3, long) };
  const height = reportHeight(prepare(chart), 980, 24);
  assert.ok(height > reportHeight(prepare({ ...spec, steps: steps(3, '核對場地') }), 980, 24));
  assert.deepEqual(render(chart, { width: 980, height, chartPx: 24 }).model.warnings, []);
  assert.throws(() => render(chart, { width: 980, height: 120, chartPx: 24 }), /放不下/);
  // Six steps leave each label four characters a row: the layout refuses instead of adding rows or shrinking type.
  assert.throws(() => render({ ...spec, steps: steps(6, long) }, { width: 980, height: 600, chartPx: 24 }), /放不進 2 行/);
  const { html } = buildReport({ title: '交接', message: '確認責任', sections: [{
    claim: '各角色的動作', blocks: [{ type: 'chart', title: '交接程序', chart }],
  }] });
  const table = html.match(/<details class="chart-data">[\s\S]*?<\/details>/)[0];
  assert.doesNotMatch(table, /class="num"/);
  assert.match(table, /依序執行的動作/);
});

test('自畫圖提醒色票外的十六進位顏色，接受設計層既有顏色', () => {
  const svg = `<svg><path fill="#f0a" style="stroke:${T.color.focus}"/></svg>`;
  assert.match(figurePaletteWarnings(svg, T).join(' '), /#ff00aa/);
  assert.deepEqual(figurePaletteWarnings(svg.replace('#f0a', '#fff'), T), []);
});
