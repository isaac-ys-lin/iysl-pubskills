import { test } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { build } from '../scripts/pptx.js';
import { buildReport } from '../scripts/report.js';
import { render } from '../scripts/svg.js';
import { loadTokens } from '../scripts/tokens.js';
import { themeCss } from '../scripts/theme-css.js';

test('全球藍封面與章節用深藍，內容大標用標題藍', async () => {
  const t = loadTokens();
  // 字級不再各自帶色：結論數字與標題的顏色都由 color 的角色決定。
  assert.equal(t.type.conclusionNumber.color, undefined);
  assert.equal(t.color.focus, '#28317B');
  assert.equal(t.type.title.color, undefined);
  assert.equal(t.color.title, '#000099');
  assert.equal(t.color.cover, '#000066');
  const { buffer } = await build({ title: '工作藍驗收', pages: [
    { type: 'cover', claim: '工作藍 Blueprint' },
    { type: 'section', kicker: '設計', claim: '設計 Design' },
    { type: 'statement', claim: '內文 Body' },
    { type: 'evidence', claim: '證據頁', visual: { kind: 'rank', rows: [{ label: '甲', value: 2 }] } },
  ] });
  const zip = await JSZip.loadAsync(buffer);
  const slides = await Promise.all([1, 2, 3, 4].map(n => zip.file(`ppt/slides/slide${n}.xml`).async('string')));
  assert.match(slides[0], /<p:bg>[\s\S]*?val="FFFFFF"/);
  assert.match(slides[0], /val="000066"/);
  assert.match(slides[1], /<p:bg>[\s\S]*?val="FFFFFF"/);
  assert.match(slides[1], /val="000066"/);
  assert.doesNotMatch(slides[1], /val="28317B"/);
  for (const s of slides.slice(0, 2)) {
    assert.match(s, /<a:latin typeface="Cambria"/);
    assert.match(s, /<a:ea typeface="PMingLiU"/);
  }
  assert.match(slides[2], /<a:ea typeface="Microsoft JhengHei"/);
  assert.match(slides[2], /val="000099"/);
  assert.doesNotMatch(slides[2], /typeface="PMingLiU"/);
  const shapes = (slide) => [...slide.matchAll(/<p:sp>[^]*?<\/p:sp>/g)].map(([shape]) => shape);
  const lines = (slide) => shapes(slide).filter((shape) => /<a:prstGeom prst="line"/.test(shape));
  const evidence = shapes(slides[3]);
  assert.match(evidence.find((shape) => shape.includes('<a:t>證據頁</a:t>')), /val="000099"/);
  assert.match(evidence.find((shape) => shape.includes('<a:t>4 \/ 4</a:t>')), /val="696969"/);
  // No source-row rule: the evidence page draws no C4C4C4 divider line.
  assert.ok(lines(slides[3]).every((shape) => /val="959595"/.test(shape)));
  assert.match(shapes(slides[1]).find((shape) => /<a:t>2 \/ 4<\/a:t>/.test(shape)), /val="696969"/);

  const css = themeCss();
  assert.match(css, /--cp-cover: #000066/);
  assert.match(css, /--cp-title: #000099/);
  assert.match(css, /h3 \{ color: var\(--cp-ink\)/);
  // 暖底與暖色強調已從工作層移除，主題不再輸出這兩個變數。
  assert.equal(t.color.surfaceWarm, undefined);
  assert.doesNotMatch(css, /--cp-surface-warm|--cp-accent-warm/);
  assert.match(css, /--cp-display-font: "Cambria", "PMingLiU", "Songti TC"/);
});

test('工作藍延伸色經過圖表、HTML 數表與 PowerPoint 原生輸出', async () => {
  const { color } = loadTokens();
  assert.deepEqual(color.categorical, ['#04696C', '#D09FE2', '#4B905B', '#28317B']);
  assert.deepEqual(color.ordered, ['#C4C4C4', '#959595', '#696969', '#3F3F3F', '#1A1A1A']);
  assert.deepEqual(color.series, ['#1A1A1A', '#3F3F3F', '#696969', '#959595']);
  // 「其他」 takes the next step down, so a folded series still shows on white paper.
  assert.equal(color.other, '#C4C4C4');
  const { tableRule, ...legacy } = color;
  assert.match(themeCss({ ...loadTokens(), color: legacy }), /--cp-table-rule: #28317B;/);

  // 類別預設用延伸色相（寫 palette: hue 結果相同）；要黑白印刷的圖自己寫 palette: ink，改用灰階 series。
  const share = { kind: 'share', categories: ['甲', '乙', '丙', '丁'], rows: [{ label: '本期', values: [35, 25, 25, 15] }], source: '虛構資料' };
  assert.equal(render({ ...share, palette: 'hue' }).svg, render(share).svg);
  const inkSvg = render({ ...share, palette: 'ink' }).svg;
  for (const gray of color.series) assert.match(inkSvg, new RegExp(`fill="${gray}"`));
  for (const hue of color.categorical) assert.doesNotMatch(inkSvg, new RegExp(hue));
  const table = {
    kind: 'table', columns: [{ name: '項目' }, { name: '變化', type: 'delta', better: 'lower' }],
    rows: [['甲', -2], ['乙', 3], ['丙', 0], ['丁', null]], emphasis: '甲', total: ['合計', 1],
  };
  const { html } = buildReport({ title: '配色', message: '比較', sections: [{ claim: '本期結果', blocks: [
    { type: 'chart', title: '四類比較', chart: share }, { ...table, type: 'table' },
  ] }] });
  assert.match(html, /fill="#4B905B"/);
  assert.match(html, /fill="#D09FE2"/);
  assert.match(html, /style="color:#015224">−2<\/td>/);
  assert.match(html, /style="color:#9D2324">＋3<\/td>/);
  assert.match(html, /style="color:#696969">±0<\/td>/);
  assert.match(html, /<td class="num"><span class="missing">未提供<\/span><\/td>/);
  assert.match(html, /tr\.total > \* \{ border-top: 1px solid var\(--cp-ink\); \}/);

  const svg = render(table).svg;
  assert.match(svg, /fill="#28317B"[^>]*>甲<\/text>/);
  assert.match(svg, /fill="#015224"[^>]*>−2<\/text>/);
  const { buffer } = await build({ title: '配色', pages: [share, table].map((visual) => ({
    type: 'evidence', claim: '本期結果', visual, sources: { source: '虛構資料' },
  })) });
  const zip = await JSZip.loadAsync(buffer);
  const [nativeChart] = zip.file(/^ppt\/charts\/chart\d+\.xml$/);
  assert.ok(nativeChart);
  const chart = await nativeChart.async('string');
  const slide = await zip.file('ppt/slides/slide2.xml').async('string');
  for (const hex of ['4B905B', 'D09FE2']) assert.match(chart, new RegExp(`val="${hex}"`));
  for (const hex of ['28317B', '015224', '9D2324', 'F5F5F5']) assert.match(slide, new RegExp(`val="${hex}"`));
});
