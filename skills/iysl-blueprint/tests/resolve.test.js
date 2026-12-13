// The layout resolver fills what a story leaves unsaid and never overrides what the author wrote.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import JSZip from 'jszip';
import { resolveDefaults, layoutTable } from '../scripts/resolve.js';
import { build, resolveStory } from '../scripts/pptx.js';
import { C, T } from '../scripts/core.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const sources = { source: '虛構示意資料' };
const line = { kind: 'line', x: ['20 歲', '40 歲', '60 歲', '80 歲'], series: [{ name: '獨處', values: [5, 5, 7, 8] }, { name: '伴侶', values: [2, 3, 3, 4] }, { name: '同事', values: [3, 3, 2, 0] }] };
const share = { kind: 'share', categories: ['工作', '家務', '照護', '休閒'], rows: [{ label: '甲國', values: [4, 3, 11, 6] }, { label: '乙國', values: [6, 2, 11, 5] }] };
const evidence = (extra) => ({ type: 'evidence', claim: '40 歲後獨處的時間一路增加', visual: line, note: '60 歲後和同事相處的時間大幅下降。', sources, ...extra });
const story = (...pages) => ({ title: '測試', pages });
const one = (page) => resolveDefaults(story(page));

test('標題含地名、例外或系列名都不替作者選焦點', async () => {
  const rank = { kind: 'rank', rows: [{ label: '南亞', value: 5 }, { label: '東協', value: 17 }] };
  const slope = { kind: 'slope', periods: ['前', '後'], rows: [{ label: '日本', values: [2, 2] }, { label: '韓國', values: [3, 2] }] };
  const input = story(evidence({ claim: '東南亞成長最快', visual: rank }),
    evidence({ claim: '除了日本，各地都下降', visual: slope }), evidence());
  const { story: out, rows } = resolveDefaults(input);
  assert.deepEqual(out.pages.map((p) => p.visual.focus), [undefined, undefined, undefined]);
  assert.deepEqual(rows.map((r) => r.focus), ['—', '—', '—']);
  assert.deepEqual((await build(input)).measured.map((p) => p.focus), [0, 0, 0]);
});

test('作者寫了的欄位照用：focus、side、palette 都不覆寫，resolve: false 整頁或整份不動', () => {
  const written = evidence({ visual: { ...line, focus: '伴侶' }, side: 'right' });
  assert.deepEqual(one(written).story.pages[0], written);
  assert.deepEqual(one(evidence({ resolve: false })).story.pages[0], evidence({ resolve: false }));
  const off = { ...story(evidence()), resolve: false };
  assert.deepEqual(resolveDefaults(off), { story: off, rows: [] });
  const hue = evidence({ claim: '休閒占比', visual: { ...share, palette: 'hue' }, metric: { label: '休閒', value: 25, unit: '%' } });
  assert.equal(one(hue).story.pages[0].visual.palette, 'hue');
});

test('右欄只有兩三行又沒有 metric、points 時改放圖下；內容夠多或有結論數字就留在右欄', () => {
  assert.equal(one(evidence()).story.pages[0].side, 'below');
  assert.equal(one(evidence({ takeaway: '獨處變多', note: '同事變少。' })).story.pages[0].side, 'below');
  assert.equal(one(evidence({ metric: { label: '80 歲獨處', value: 8, unit: '小時' } })).story.pages[0].side, undefined);
  assert.equal(one(evidence({ points: ['獨處增加', '同事減少'] })).story.pages[0].side, undefined);
  assert.equal(one(evidence({ note: '這一段說明寫得很長，'.repeat(8) })).story.pages[0].side, undefined);
  assert.equal(one(evidence({ note: undefined })).story.pages[0].side, undefined, '沒有右欄就沒有東西要搬');
  assert.equal(one(evidence({ build: true })).story.pages[0].side, undefined, '逐項進場的頁保留右欄');
});

test('右欄手動換行或超過圖下一行可用寬度時保留原欄，避免自動製造溢出', async () => {
  const pages = ['\n', '\r\n', '\r'].flatMap((sep) => ['note', 'takeaway'].map((field) =>
    evidence({ [field]: '上期' + sep + '本期' })));
  const input = story(...pages);
  assert.deepEqual(resolveStory(input).pages, pages);
  assert.deepEqual((await build(input)).warnings, []);
  const width = T.chartArea.evidenceNoNote.width;
  const nearEdge = '文'.repeat(Math.floor(width / T.type.body.px));
  assert.equal(one(evidence({ note: nearEdge })).story.pages[0].side, undefined);
  const explicit = evidence({ side: 'below', note: '上期\n本期' });
  assert.equal(resolveStory(story(explicit)).pages[0].side, 'below');
  assert.match((await build(story(explicit))).warnings.join(), /note.*上限 1 行/);
});

// The real render of the time-use deck: four category colors stretched across the page outweighed the claim.
test('彩色比例圖不搬右欄：色塊拉成全寬會搶過結論；灰階或作者寫明 side 時照辦', () => {
  const thin = (visual, extra) => ({ type: 'evidence', claim: '兩國的一天結構相似', visual, note: '差異在工作。', sources, ...extra });
  const mekko = { kind: 'mekko', categories: ['工作', '家務'], columns: [{ label: '甲國', values: [4, 3] }, { label: '乙國', values: [6, 2] }] };
  for (const visual of [share, { ...share, kind: 'sharetrend' }, mekko,
    { kind: 'waffle', categories: ['工作', '家務'], values: [62, 38] }]) {
    const { story: out, rows } = one(thin(visual));
    assert.equal(out.pages[0].side, undefined, `${visual.kind} 保留右欄`);
    assert.deepEqual(rows[0].rules, []);
  }
  assert.equal(one(thin({ ...share, palette: 'ink' })).story.pages[0].side, 'below', '灰階比例圖沒有色塊，可以全寬');
  assert.equal(one(thin(share, { side: 'below' })).story.pages[0].side, 'below', '作者寫了就照用');
  assert.equal(one(thin(line)).story.pages[0].side, 'below');
});

test('結論數字旁的圖若類別用到深藍，改成灰階；沒有結論數字就維持類別色', () => {
  assert.equal(T.color.categorical.at(-1), C.focus);
  const withMetric = one(evidence({ claim: '休閒占四分之一', visual: share, metric: { label: '休閒', value: 25, unit: '%' } }));
  assert.equal(withMetric.story.pages[0].visual.palette, 'ink');
  assert.match(withMetric.rows[0].rules.join(), /深藍和結論數字同色/);
  assert.equal(one(evidence({ claim: '休閒占四分之一', visual: share })).story.pages[0].visual.palette, undefined);
  // 只用到前三個類別色的圖不受影響。
  const three = { ...share, categories: share.categories.slice(0, 3), rows: share.rows.map((r) => ({ ...r, values: r.values.slice(0, 3) })) };
  assert.equal(one(evidence({ claim: '三類', visual: three, metric: { label: '工作', value: 4 } })).story.pages[0].visual.palette, undefined);
});

test('跨頁累積的第四個類別也會撞到結論藍，明填 hue 時保留作者選色', () => {
  const panel = (categories, values) => evidence({ visual: { kind: 'share', categories, rows: [{ label: '本年', values }] } });
  const first = panel(['門市', '官網', '經銷'], [20, 50, 30]);
  const next = { ...panel(['門市', '海外'], [60, 40]), metric: { label: '門市', value: 60, unit: '%' } };
  assert.equal(one(next).story.pages[0].visual.palette, undefined);
  assert.equal(resolveStory(story(first, next)).pages[1].visual.palette, 'ink');
  next.visual.palette = 'hue';
  assert.equal(resolveStory(story(first, next)).pages[1].visual.palette, 'hue');
});

test('解析兩次結果相同；resolveStory 會套用同一組預設', () => {
  const input = story(evidence(), evidence({ claim: '休閒占四分之一', visual: share, metric: { label: '休閒', value: 25 } }));
  const once = resolveDefaults(input).story;
  assert.deepEqual(resolveDefaults(once).story, once);
  assert.deepEqual(resolveStory(input), once);
});

test('落版表列出每頁版型、焦點落點與套用的規則；同版型可連續比較', () => {
  const list = (claim) => ({ type: 'list', claim, visual: { items: ['一', '二'] }, sources });
  const plan = resolveDefaults(story({ type: 'cover', claim: '封面' }, evidence({ visual: { ...line, focus: '獨處' } }), list('甲'), list('乙'), list('丙')));
  const table = layoutTable(plan);
  assert.match(table, /^落版表/);
  assert.match(table, /\n2｜evidence／line｜圖上「獨處」｜右欄只有兩三行，改放圖下、圖表全寬/);
  assert.match(table, /\n1｜cover｜—｜—/);
  assert.doesNotMatch(table, /同構/);
  assert.equal(layoutTable(resolveDefaults({ ...story(evidence()), resolve: false })), '');
  const slope = { kind: 'slope', periods: ['前', '後'], rows: [{ label: '甲', values: [1, 2] }, { label: '乙', values: [2, 1] }] };
  assert.match(one(evidence({ claim: '兩組都變了', visual: slope })).rows[0].rules.join(), /沒寫 better，差額用墨色/);
});

test('建檔：圖下文字頁的圖表用全寬，文字仍在頁面上；寫 side: "right" 維持右欄寬度', async () => {
  const width = async (page) => {
    const { buffer } = await build(story(page));
    const xml = await (await JSZip.loadAsync(buffer)).file('ppt/slides/slide1.xml').async('string');
    return { px: Number(xml.match(/<p:graphicFrame>[\s\S]*?<a:ext cx="(\d+)"/)[1]) / 914400 * T.slide.pxPerIn, xml };
  };
  const below = await width(evidence());
  assert.ok(Math.abs(below.px - T.chartArea.evidenceNoNote.width) <= 4, `全寬 ${below.px}`);
  assert.ok(below.xml.includes('60 歲後和同事相處的時間大幅下降。'));
  const right = await width(evidence({ side: 'right' }));
  assert.ok(Math.abs(right.px - T.chartArea.evidence.width) <= 4, `右欄 ${right.px}`);
  assert.ok(right.xml.includes('60 歲後和同事相處的時間大幅下降。'));
});

test('只在預設層生效：blue、clay 不改故事、不印落版表；閱讀版不搬右欄', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'resolve-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'story.json'), JSON.stringify(story(evidence())));
  const code = `
    import { readFileSync } from 'node:fs';
    import { resolveDefaults } from ${JSON.stringify(new URL('../scripts/resolve.js', import.meta.url).href)};
    const story = JSON.parse(readFileSync(${JSON.stringify(join(dir, 'story.json'))}, 'utf8'));
    const out = resolveDefaults(story);
    console.log(JSON.stringify({ same: JSON.stringify(out.story) === JSON.stringify(story), rows: out.rows.length, side: out.story.pages[0].side ?? null, focus: out.story.pages[0].visual.focus ?? null }));`;
  const run = (env) => {
    const base = { ...process.env };
    delete base.BLUEPRINT_TOKENS;
    delete base.BLUEPRINT_MODE;
    return spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, encoding: 'utf8', env: { ...base, ...env } });
  };
  for (const layer of ['tokens.blue.json', 'tokens.clay.json']) {
    assert.deepEqual(JSON.parse(run({ BLUEPRINT_TOKENS: `design/${layer}` }).stdout), { same: true, rows: 0, side: null, focus: null }, layer);
    const made = spawnSync(process.execPath, ['scripts/pptx.js', join(dir, 'story.json'), join(dir, `${layer}.pptx`)], { cwd: root, encoding: 'utf8', env: { ...process.env, BLUEPRINT_TOKENS: `design/${layer}` } });
    assert.equal(made.status, 0, made.stderr);
    assert.doesNotMatch(made.stdout, /落版表/);
  }
  assert.deepEqual(JSON.parse(run({ BLUEPRINT_MODE: 'read' }).stdout), { same: true, rows: 1, side: null, focus: null });
  // 格式不對的稿子仍先得到修正說明，不印落版表、也不丟出程式錯誤。
  for (const [name, bad, message] of [['empty', {}, /pages 格式不正確/], ['no-claim', story({ ...evidence(), claim: undefined }), /claim/]]) {
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(bad));
    const failed = spawnSync(process.execPath, ['scripts/pptx.js', join(dir, `${name}.json`), join(dir, `${name}.pptx`)], { cwd: root, encoding: 'utf8' });
    assert.equal(failed.status, 1, name);
    assert.match(failed.stderr, message, name);
    assert.doesNotMatch(failed.stderr, /Cannot read|TypeError/, name);
    assert.doesNotMatch(failed.stdout, /落版表/, name);
  }
  const work = spawnSync(process.execPath, ['scripts/pptx.js', join(dir, 'story.json'), join(dir, 'work.pptx')], { cwd: root, encoding: 'utf8' });
  assert.equal(work.status, 0, work.stderr);
  assert.match(work.stdout, /^落版表[\s\S]*\n1｜evidence／line｜—｜右欄[\s\S]*已輸出/);
});
