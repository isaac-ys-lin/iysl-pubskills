// Concept diagrams: budgets are hard limits, a label that does not fit is an error, and every scene is on the grid
// with nothing cut and nothing overlapping — at the examples and at the budget limits, in every place a diagram is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { T, prepare } from '../scripts/core.js';
import { DIAGRAMS, diagramScene, diagramFit, diagramLabels, sceneDefects } from '../scripts/diagram.js';
import { render, reportHeight } from '../scripts/svg.js';
import { build } from '../scripts/pptx.js';
import { check } from '../evals/check.mjs';

const KINDS = ['swimlane', ...DIAGRAMS];
const example = (kind) => JSON.parse(readFileSync(new URL(`../examples/${kind}.json`, import.meta.url)));
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const B = T.budget.diagram;

// Where a diagram is drawn: evidence page with a note, without one, a read deck, and a report column (height follows content).
const CONTEXTS = { note: [1144, 669, 24], wide: [1720, 669, 24], read: [1000, 669, 20], report: [976, null, 24] };

// Each kind filled to its budget, every label the same text.
const LIMIT = {
  swimlane: (t) => ({ kind: 'swimlane', steps: rep(B.swimlane.steps, (i) => ({ owner: `角色${(i % B.swimlane.lanes) + 1}`, label: t })) }),
  tree: (t) => ({ kind: 'tree', root: { label: t, children: rep(B.tree.children, () => ({ label: t, children: rep(B.tree.leaves / B.tree.children, () => ({ label: t })) })) } }),
  stages: (t) => ({ kind: 'stages', stages: rep(5, () => t), rows: rep(B.stages.rows, () => ({ label: '面向', cells: rep(5, () => t) })) }),
  quadrant: (t) => ({ kind: 'quadrant', x: { label: '橫軸名稱', low: '低', high: '高' }, y: { label: '縱軸名稱', low: '低', high: '高' },
    cells: [['low', 'low'], ['low', 'high'], ['high', 'low'], ['high', 'high']].map(([x, y]) => ({ x, y, label: t, items: rep(B.quadrant.items, () => t) })) }),
  loop: (t) => ({ kind: 'loop', nodes: rep(B.loop.nodes[1], () => ({ label: t })), center: '循環' }),
  layers: (t) => ({ kind: 'layers', layers: rep(B.layers.layers[1], () => ({ label: '層名', items: rep(B.layers.items, () => t) })) }),
};
const zh = (n) => '核對場地與器材條件後記錄例外並回報值班管理員確認結案'.repeat(3).slice(0, n);
const latin = (n) => 'Review quarterly pipeline coverage against regional targets before the forecast call each Monday morning'.split(' ').slice(0, n).join(' ');

// Longest label (characters for Chinese, words for Latin) each kind holds at its budget limit. Zero means the layout
// refuses even the shortest label there: an eight-step swimlane has no room for a Latin word in a read deck or a report column.
const CAPACITY = {
  swimlane: { note: [6, 1], wide: [12, 2], read: [6, 0], report: [4, 0] },
  tree: { note: [13, 3], wide: [21, 5], read: [14, 3], report: [22, 4] },
  stages: { note: [14, 2], wide: [24, 6], read: [16, 3], report: [12, 2] },
  quadrant: { note: [19, 4], wide: [31, 7], read: [20, 4], report: [30, 6] },
  loop: { note: [24, 6], wide: [26, 6], read: [24, 6], report: [20, 4] },
  layers: { note: [26, 6], wide: [42, 12], read: [28, 6], report: [22, 4] },
};

test('六種概念圖的範例在簡報、閱讀版與報告欄寬都排得進去，沒有任何警告', () => {
  for (const kind of KINDS) {
    const spec = example(kind);
    for (const [name, [w, h, px]] of Object.entries(CONTEXTS)) {
      const model = prepare(spec);
      const height = h ?? reportHeight(model, w, px);
      const out = render(spec, { width: w, height, chartPx: px });
      assert.deepEqual(out.model.warnings, [], `${kind} @ ${name}`);
      assert.ok(diagramScene(model, w, h, px).H <= height, `${kind} @ ${name} 高度`);
    }
  }
});

test('預算上限加最長標籤：格線上、0 截斷、0 重疊；再長一個字就報錯，不縮字不截字', () => {
  for (const kind of KINDS) {
    for (const [name, [w, h, px]] of Object.entries(CONTEXTS)) {
      for (const [lang, gen, most] of [['中文', zh, CAPACITY[kind][name][0]], ['Latin', latin, CAPACITY[kind][name][1]]]) {
        const where = `${kind} @ ${name}（${lang}）`;
        if (most) {
          const scene = diagramScene(prepare(LIMIT[kind](gen(most))), w, h, px);
          assert.deepEqual(sceneDefects(scene), [], where);
          if (h !== null) assert.ok(scene.H <= h, `${where} 高度`);
          assert.ok(scene.items.filter((it) => it.t === 'text').every((it) => it.rows.length <= T.budget.labelLines), `${where} 行數`);
        }
        assert.throws(() => diagramScene(prepare(LIMIT[kind](gen(most + 1))), w, h, px), /放不進|放不下/, `${where} 再長一點`);
      }
    }
  }
});

test('超出預算一個就報錯，訊息說明怎麼拆', () => {
  const t = '項目';
  const over = {
    'swimlane 步數': () => ({ kind: 'swimlane', steps: rep(B.swimlane.steps + 1, (i) => ({ owner: `角色${(i % 2) + 1}`, label: t })) }),
    'swimlane 角色': () => ({ kind: 'swimlane', steps: rep(B.swimlane.lanes + 1, (i) => ({ owner: `角色${i + 1}`, label: t })) }),
    'tree 層數': () => ({ kind: 'tree', root: { label: t, children: rep(2, () => ({ label: t, children: rep(2, () => ({ label: t, children: rep(2, () => ({ label: t })) })) })) } }),
    'tree 子項': () => ({ kind: 'tree', root: { label: t, children: rep(B.tree.children + 1, () => ({ label: t })) } }),
    'tree 末端': () => ({ kind: 'tree', root: { label: t, children: rep(4, (i) => ({ label: t, children: rep(i ? 3 : 4, () => ({ label: t })) })) } }),
    'stages 階段': () => ({ kind: 'stages', stages: rep(B.stages.stages[1] + 1, () => t), rows: [{ label: t, cells: rep(B.stages.stages[1] + 1, () => t) }] }),
    'stages 列': () => ({ kind: 'stages', stages: rep(3, () => t), rows: rep(B.stages.rows + 1, () => ({ label: t, cells: rep(3, () => t) })) }),
    'stages 格': () => ({ kind: 'stages', stages: rep(6, () => t), rows: rep(4, () => ({ label: t, cells: rep(6, () => t) })) }),
    'quadrant 項目': () => ({ ...LIMIT.quadrant(t), cells: LIMIT.quadrant(t).cells.map((c, i) => (i ? c : { ...c, items: rep(B.quadrant.items + 1, () => t) })) }),
    'loop 節點': () => ({ kind: 'loop', nodes: rep(B.loop.nodes[1] + 1, () => ({ label: t })) }),
    'layers 層數': () => ({ kind: 'layers', layers: rep(B.layers.layers[1] + 1, () => ({ label: t, items: [t] })) }),
    'layers 項目': () => ({ kind: 'layers', layers: rep(3, () => ({ label: t, items: rep(B.layers.items + 1, () => t) })) }),
  };
  for (const [name, make] of Object.entries(over)) assert.throws(() => prepare(make()), /拆|合併|歸類|只留|下一頁/, name);
  // Too small to be a diagram: the message names the simpler layout.
  assert.throws(() => prepare({ kind: 'stages', stages: [t, t], rows: [{ label: t, cells: [t, t] }] }), /compare/);
  assert.throws(() => prepare({ kind: 'loop', nodes: rep(2, () => ({ label: t })) }), /一句話/);
  assert.throws(() => prepare({ kind: 'layers', layers: rep(2, () => ({ label: t, items: [t] })) }), /compare 或 list/);
  assert.throws(() => prepare({ kind: 'tree', root: { label: t, children: [{ label: t }] } }), /併回上一層/);
  assert.throws(() => prepare({ kind: 'quadrant', x: { label: t, low: t, high: t }, y: { label: t, low: t, high: t }, cells: rep(3, () => ({ x: 'low', y: 'low', label: t })) }), /4 格/);
  assert.match(prepare({ kind: 'tree', root: { label: t, children: [{ label: t }, { label: t }] } }).warnings.join(), /columns/);
  assert.match(prepare({ kind: 'stages', stages: [t, t, t], rows: [{ label: t, cells: [t, t, t] }] }).warnings.join(), /process/);
});

test('focus 最多兩處，超過就報錯；每種圖都只有被標的地方用專色', () => {
  const three = example('tree');
  three.root.children.forEach((c) => { c.focus = true; });
  assert.throws(() => prepare(three), /focus 標了 3 處/);
  for (const kind of KINDS) {
    const spec = example(kind);
    const plain = JSON.parse(JSON.stringify(spec, (k, v) => (k === 'focus' ? undefined : v)));
    assert.ok(!render(plain).body.includes(T.color.focus), `${kind} 未標 focus 卻出現專色`);
    const marked = kind === 'swimlane' ? { ...spec, focus: 1 } : spec;
    assert.equal(render(marked).body.split(T.color.focus).length - 1, 1, `${kind} 的專色應只出現一處`);
  }
});

test('版面檢查抓得到離格、斜線、重疊與截斷', () => {
  const scene = () => diagramScene(prepare(example('loop')), 1144, 669, 24);
  assert.deepEqual(sceneDefects(scene()), []);
  const plant = (change, pattern) => { const s = scene(); change(s); assert.match(sceneDefects(s).join('\n'), pattern); };
  const first = (s, t) => s.items.find((it) => it.t === t);
  plant((s) => { first(s, 'box').x += 1; }, /離格/);
  plant((s) => { first(s, 'link').points[1][1] += 8; }, /斜線/);
  plant((s) => { const boxes = s.items.filter((it) => it.t === 'box' && it.solid); boxes[1].x = boxes[0].x; boxes[1].y = boxes[0].y; }, /方塊重疊/);
  plant((s) => { first(s, 'text').w = 8; }, /截斷/);
  plant((s) => { const texts = s.items.filter((it) => it.t === 'text'); Object.assign(texts[1], { x: texts[0].x, y: texts[0].y }); }, /文字重疊/);
  plant((s) => { const box = first(s, 'box'); first(s, 'link').points = [[box.x - 8, box.y + 8], [box.x + box.w + 8, box.y + 8]]; }, /穿過方塊/);
});

test('簡報裡是可編輯的形狀：標籤不自動換行、每個標籤都在；native: false 才是圖片', async () => {
  for (const kind of KINDS) {
    const spec = example(kind);
    const story = (visual) => ({ title: '概念圖', pages: [{ type: 'evidence', claim: '這一頁只放一張概念圖', visual, sources: { source: spec.source } }] });
    const built = await build(story(spec));
    const slide = await (await JSZip.loadAsync(built.buffer)).file('ppt/slides/slide1.xml').async('string');
    assert.doesNotMatch(slide, /<p:pic>/, kind);
    assert.match(slide, /wrap="none"/, kind);
    for (const label of diagramLabels(prepare(spec))) assert.ok(slide.includes(label), `${kind} 少了「${label}」`);
    const image = await (await JSZip.loadAsync((await build(story({ ...spec, native: false }))).buffer)).file('ppt/slides/slide1.xml').async('string');
    assert.match(image, /<p:pic>/, kind);
  }
});

test('沒有圖解預算的設計層畫不了新圖種，泳道維持原樣', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const run = (spec) => execFileSync(process.execPath, ['--input-type=module', '-e',
    `import { prepare } from './scripts/core.js'; try { const m = prepare(${JSON.stringify(spec)}); console.log('ok ' + m.kind); } catch (e) { console.log(e.message); }`],
  { cwd: root, env: { ...process.env, BLUEPRINT_TOKENS: 'design/tokens.blue.json' }, encoding: 'utf8' });
  assert.match(run(example('tree')), /budget\.diagram\.tree/);
  assert.match(run(example('swimlane')), /^ok swimlane/);
});

test('驗收器：標籤要能對回原稿，概念圖超過三分之一會提醒，一頁超過兩處焦點不放行', async () => {
  const page = (visual) => ({ type: 'evidence', claim: '想借的人借不成', visual, sources: { source: '營運檢討' }, notes: '說明這張圖要讀出的關係。' });
  const script = KINDS.flatMap((kind) => diagramLabels(prepare(example(kind)))).join('，');
  const faithful = await check({ pages: [page(example('tree'))] }, script);
  assert.ok(!faithful.warnings.some((w) => w.includes('找不到對應')));
  const padded = example('tree');
  padded.root.children[0].children[0].label = '導入全新會員積分制度';
  assert.ok((await check({ pages: [page(padded)] }, script)).warnings.some((w) => w.includes('導入全新會員積分制度') && w.includes('找不到對應')));

  const text = { type: 'statement', claim: '先把借不成的原因排掉', sources: { source: '營運檢討' }, notes: '說明優先順序。' };
  const heavy = await check({ pages: [page(example('tree')), text, page(example('quadrant')), text, page(example('loop')), text] }, script);
  assert.ok(heavy.warnings.some((w) => w.includes('超過三分之一')));
  const light = await check({ pages: [page(example('tree')), text, text, text, text, text] }, script);
  assert.ok(!light.warnings.some((w) => w.includes('超過三分之一')));

  const story = JSON.parse(readFileSync(new URL('../examples/story.json', import.meta.url)));
  const compare = story.pages.find((p) => p.type === 'compare');
  compare.visual.options.forEach((o) => { o.recommended = true; });
  assert.ok(compare.visual.options.length > T.budget.focusPerPage);
  await assert.rejects(check({ ...story, pages: [compare] }, readFileSync(new URL('../evals/fixtures/example-script.md', import.meta.url), 'utf8')), /處焦點，上限/);
});

test('投影片上的圖解有空間就用內文字級，放不下才退回圖表標籤字級；折行時各行等長，不留孤字', () => {
  const sizes = [T.type.body.px, T.type.chart.px];
  assert.ok(sizes[0] > sizes[1]);
  // The loop example has room at body size; the limit-filled tree only fits at the chart label size.
  assert.equal(diagramFit(prepare(example('loop')), 1144, 669, sizes).px, sizes[0]);
  const full = prepare(LIMIT.tree('標籤文字六字'));
  assert.throws(() => diagramScene(full, 1144, 669, sizes[0]));
  assert.equal(diagramFit(full, 1144, 669, sizes).px, sizes[1]);
  // When nothing fits, the error is the one for the smallest size.
  const long = prepare({ kind: 'loop', nodes: rep(3, () => ({ label: '字'.repeat(80) })) });
  let small;
  try { diagramScene(long, 1144, 669, sizes[1]); } catch (e) { small = e.message; }
  assert.throws(() => diagramFit(long, 1144, 669, sizes), (e) => e.message === small);

  // A label one character over a row would leave that character alone; the rows are evened out instead.
  const one = diagramScene(prepare({ kind: 'layers', layers: rep(3, (i) => ({ label: `第${i}層`, items: ['短'] })) }), 1144, 669, 24);
  const cell = one.items.find((it) => it.t === 'text' && it.rows[0] === '短');
  const chars = Math.floor(cell.w / 24) + 1;
  const two = diagramScene(prepare({ kind: 'layers', layers: rep(3, (i) => ({ label: `第${i}層`, items: ['字'.repeat(chars)] })) }), 1144, 669, 24);
  const rows = two.items.find((it) => it.t === 'text' && it.rows[0].startsWith('字字')).rows;
  assert.equal(rows.length, 2);
  assert.ok(Math.abs([...rows[0]].length - [...rows[1]].length) <= 1, rows.join('／'));
  // A line break the author wrote is kept.
  const kept = diagramScene(prepare({ kind: 'layers', layers: rep(3, (i) => ({ label: `第${i}層`, items: ['安排調撥\n或下單'] })) }), 1144, 669, 24);
  assert.deepEqual(kept.items.find((it) => it.t === 'text' && it.rows[0] === '安排調撥').rows, ['安排調撥', '或下單']);
});
