import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import JSZip from 'jszip';
import { build, lineGeometry, lineLabelClashes } from '../scripts/pptx.js';
import { C, T, prepare, textWidth } from '../scripts/core.js';
import { render } from '../scripts/svg.js';

const CHART = (T.type.chart ?? T.type.label).px;
const page = (visual, extra = {}) => ({ type: 'evidence', claim: '判斷', visual, sources: { source: '測試' }, ...extra });
const growth = { kind: 'line', x: ['1 月', '2 月', '3 月', '4 月'], series: [{ name: '完成報名', values: [300, 380, 450, 510] }], focus: '完成報名' };
const tied = { kind: 'line', x: ['1 月', '2 月', '3 月', '4 月'],
  series: [{ name: '甲據點', values: [100, 200, 300, 410] }, { name: '乙據點', values: [150, 220, 330, 400] }] };
const crossed = { kind: 'line', x: ['1 月', '2 月', '3 月', '4 月', '5 月'], focus: '甲',
  series: [{ name: '甲', values: [100, 300, 520, 300, 200] }, { name: '乙', values: [500, 560, 548, 560, 100] }] };

async function deck(pages) {
  const { buffer, warnings } = await build({ title: '測試', pages });
  return { zip: await JSZip.loadAsync(buffer), warnings };
}

// The baseline deck's "完成報名 510" sat on its line: PowerPoint fitted the plot to the whole chart box, then pulled the
// right-hand end label back inside it. The plot must leave the label's width right of the last category.
test('native line chart reserves room right of the last point for its end label', async () => {
  const { zip, warnings } = await deck([page(growth)]);
  assert.deepEqual(warnings, []);
  const chart = await zip.file('ppt/charts/chart1.xml').async('string');
  const layout = chart.match(/<c:plotArea>\s*<c:layout>([\s\S]*?)<\/c:layout>/)?.[1];
  assert.ok(layout && /<c:layoutTarget val="inner"/.test(layout), 'plot area needs an inner manual layout');
  const frac = (k) => Number(layout.match(new RegExp(`<c:${k} val="([^"]+)"`))[1]);
  const slide = await zip.file('ppt/slides/slide1.xml').async('string');
  const frame = slide.match(/<p:graphicFrame>[\s\S]*?<a:ext cx="(\d+)"/);
  const areaW = Number(frame[1]) / 914400 * T.slide.pxPerIn;
  const lastX = frac('x') + frac('w') * (1 - 1 / (2 * growth.x.length));
  assert.ok((1 - lastX) * areaW >= textWidth('完成報名 510', CHART), `right of the last point: ${((1 - lastX) * areaW).toFixed(0)} px`);
});

// The real PowerPoint render put "獨處 8.0" on the end of its own line and printed "伴侶 3.8" in the line's light lilac.
test('原生折線圖的線尾標籤往右讓開線尾；類別線的標籤用墨色，焦點線的標籤仍用專色', async () => {
  const hex = (c) => c.replace('#', '');
  const ends = async (visual) => {
    const { zip } = await deck([page(visual)]);
    const chart = await zip.file(/^ppt\/charts\/chart\d+\.xml$/)[0].async('string');
    return [...chart.matchAll(/<c:dLbl>[\s\S]*?<\/c:dLbl>/g)].map((l) => l[0]).filter((l) => /<c:showSerName val="1"\/>/.test(l));
  };
  const byCategory = await ends(tied);
  assert.equal(byCategory.length, 2);
  for (const label of byCategory) {
    const dx = Number(label.match(/<c:manualLayout><c:x val="([^"]+)"\/><c:y val="0"\/>/)?.[1]);
    assert.ok(dx * T.chartArea.evidence.width >= CHART * 0.3, `線尾標籤沒有往右移：${dx}`);
    assert.ok(label.includes(`<a:srgbClr val="${hex(C.text)}"/>`), '類別線的標籤應為墨色');
    for (const hue of C.categorical) if (hue !== C.text) assert.ok(!label.includes(`val="${hex(hue)}"`), `標籤不該用類別色 ${hue}`);
  }
  const [focused] = await ends(growth);
  assert.ok(focused.includes(`<a:srgbClr val="${hex(C.focus)}"/>`), '焦點線的標籤仍用專色');
  assert.match(focused, /<c:manualLayout><c:x val="0\.\d+"\/>/);
  const [, secondary] = await ends({ ...tied, focus: '甲據點' });
  assert.ok(secondary.includes(`<a:srgbClr val="${hex(C.text)}"/>`), '退灰的副線仍須用墨色標籤');
});

// The real PowerPoint render of "獨處 8.0" drew a "10" tick the model's 0–8 axis did not have, moved the plot right to
// fit it, and so pulled the end labels back over their lines. PowerPoint's automatic maximum is the first major unit
// above the data maximum plus 5% of the data range.
test('折線頂到最高刻度時，版面預留 PowerPoint 會多畫的那一格刻度', () => {
  const line = (top) => prepare({ kind: 'line', x: ['15 歲', '40 歲', '80 歲'], series: [{ name: '獨處', values: [3.7, 5.2, top] }, { name: '同事', values: [0.2, 2.9, 0.1] }] });
  const area = { w: 1144, h: 616 };
  const reaches = line(8), below = line(7);
  assert.deepEqual([reaches.axis.hi, below.axis.hi], [8, 8]);
  assert.equal(lineGeometry(below, area).x, textWidth('8', CHART) + CHART);
  assert.equal(lineGeometry(reaches, area).x, textWidth('10', CHART) + CHART);
  const y = (m, v) => lineGeometry(m, area).at(2, v)[1];
  assert.ok(y(reaches, 8) > y(below, 8), '頂到最高刻度的線，線尾在多出的那一格之下');
});

test('native line chart warns when labels collide with each other or with a line, and not on a clean chart', async () => {
  const { warnings } = await deck([page(tied), page(crossed), page(growth)]);
  assert.equal(warnings.length, 2, warnings.join('\n'));
  assert.match(warnings[0], /^第 1 頁折線圖標籤「甲據點 410」和「乙據點 400」重疊/);
  assert.match(warnings[1], /^第 2 頁折線圖標籤「520」壓到「乙」的線/);
  const area = { w: T.chartArea.evidence.width, h: T.chartArea.evidence.height };
  assert.deepEqual(lineLabelClashes(prepare(growth), area), []);
  assert.ok(lineGeometry(prepare(growth), area).fits);
});

test('native line chart warns instead of laying out when the end label leaves too little plot', async () => {
  const long = { ...growth, series: [{ name: '完成報名的課程與活動件數合計（含線上與現場）'.repeat(2), values: growth.series[0].values }], focus: undefined };
  const { warnings } = await deck([page(long)]);
  assert.ok(warnings.some((w) => /線尾標籤太長，繪圖區放不下/.test(w)), warnings.join('\n'));
});

test('SVG charts warn when two texts overlap, and the examples stay clean', () => {
  const grouped = { kind: 'grouped', x: ['實作課', '導覽課', '講座'], seriesRole: 'categorical',
    series: [{ name: '山側據點', values: [600, 240, 160] }, { name: '海側據點', values: [420, 330, 250] }] };
  assert.ok(render(grouped).model.warnings.some((w) => /「山側據點」和「600」重疊/.test(w)));
  for (const f of readdirSync('examples').filter((n) => n.endsWith('.json'))) {
    const spec = JSON.parse(readFileSync(`examples/${f}`, 'utf8'));
    if (typeof spec.kind !== 'string') continue;
    assert.deepEqual(render(spec).model.warnings.filter((w) => /重疊|壓到/.test(w)), [], f);
  }
});

test('notes given as an array become one paragraph each, not a comma-joined run', async () => {
  const { zip } = await deck([page(growth, { notes: ['先說結論。', '計算：510 − 300 = 210'] }), page(growth, { notes: '單段講稿。' })]);
  const paragraphs = async (n) => {
    const xml = await zip.file(`ppt/notesSlides/notesSlide${n}.xml`).async('string');
    const body = xml.match(/name="Notes Placeholder 2"[\s\S]*?<p:txBody>([\s\S]*?)<\/p:txBody>/)[1];
    return [...body.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map((m) => [...m[1].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((t) => t[1]).join(''));
  };
  assert.deepEqual(await paragraphs(1), ['先說結論。', '計算：510 − 300 = 210']);
  assert.deepEqual(await paragraphs(2), ['單段講稿。']);
});

// Round 2: PowerPoint wrapped the focus label "中心電子報 900" after the name, and the 1,000 gridline ran through both
// lines. A one-line label still crosses that gridline (the bar ends at 900), so bar-end labels also need a box in the
// chart background. The fill sits between numFmt and txPr, the order the schema requires.
test('native bar ends and offset line ends mask gridlines without covering other series', async () => {
  const rank = { kind: 'rank', unit: '份', focus: ['中心電子報', '社區公告'], rows: [
    { label: '中心電子報', value: 900 }, { label: '社區公告', value: 650 }, { label: '親友介紹', value: 450 }, { label: '電話語音服務', value: 0 }] };
  const grouped = { kind: 'grouped', x: ['實作課', '導覽課', '講座'],
    series: [{ name: '山側據點', values: [600, 240, 160] }, { name: '海側據點', values: [420, 330, 250] }] };
  const lineSpec = { ...growth, series: [{ name: '完成報名', values: [300, 550, 450, 500] }, { name: '出席', values: [200, 250, 280, null] }] };
  const { zip } = await deck([page(rank), page(grouped), page(lineSpec)]);
  // pptxgenjs numbers charts across builds in one process, so take this deck's charts in page order.
  const names = Object.keys(zip.files).filter((f) => /^ppt\/charts\/chart\d+\.xml$/.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
  assert.equal(names.length, 3);
  const bg = C.onDark[0].replace('#', '').toUpperCase();
  for (const n of [0, 1]) {
    const chart = await zip.file(names[n]).async('string');
    const dLbls = chart.match(/<c:dLbl>[\s\S]*?<\/c:dLbl>/g) ?? [];
    assert.ok(dLbls.length >= 4, `chart${n} labels`);
    for (const d of dLbls) {
      assert.match(d, /<c:txPr><a:bodyPr wrap="none"\/>/, `chart${n} label wraps`);
      assert.match(d, new RegExp(`sourceLinked="0"/><c:spPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr><c:txPr>`), `chart${n} label fill`);
    }
  }
  const line = await zip.file(names[2]).async('string');
  const labels = line.match(/<c:dLbl>[\s\S]*?<\/c:dLbl>/g);
  assert.equal(labels.length, 3);
  for (const d of labels) {
    if (d.includes('<c:idx val="3"/>')) assert.ok(d.includes(`<c:spPr><a:solidFill><a:srgbClr val="${bg}"/>`), 'mask gridlines behind the final label');
    else assert.doesNotMatch(d, /<c:spPr>/, 'peaks and early endings must not hide other lines');
  }
});
