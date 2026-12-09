// Coverage story: every layout with its focus on and off, then every chart kind with its focus on and off.
// The example stories only reach some layouts and half the chart kinds, so audits that read them alone miss the rest.
// node evals/coverage.mjs out.json [--mode read] [--skip swimlane,tree] [--svg]
// --svg sets "native": false on every chart, so the embedded-SVG drawing path is covered as well as the native one.
// Writes out.json and out.manifest.json ([{ n, id }]); ids stay stable across versions so audits can line pages up.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const examples = fileURLToPath(new URL('../examples/', import.meta.url));
const load = (name) => JSON.parse(readFileSync(`${examples}${name}.json`, 'utf8'));
const clone = (v) => structuredClone(v);
const SOURCES = { source: '涵蓋樣本（虛構示意資料）' };

// Chart kinds in the order they were added, so pages keep their place when a later version adds kinds at the end.
const KIND_ORDER = ['rank', 'line', 'slope', 'share', 'scatter', 'table', 'multiples', 'bridge', 'histogram', 'strip', 'matrix', 'dumbbell', 'funnel', 'heat',
  'grouped', 'sharetrend', 'combo', 'bullet', 'waffle', 'mekko', 'pareto', 'tornado', 'box', 'ordered', 'contrib', 'swimlane',
  'tree', 'stages', 'quadrant', 'loop', 'layers'];
// A focus to add where the example has none, so the focus-on variant exists.
const ADD_FOCUS = {
  slope: (s) => s.rows[0].label, dumbbell: (s) => s.rows[0].label, box: (s) => s.groups[0].label, strip: (s) => s.groups[0].label,
  swimlane: () => 1, stages: () => 1,
};
// Diagrams that mark focus on their own nodes: the example carries the focus-on variant, and stripping the flags gives the other.
const FLAGGED = new Set(['tree', 'quadrant', 'loop', 'layers']);
const unflag = (v) => {
  if (v && typeof v === 'object') { delete v.focus; Object.values(v).forEach(unflag); }
  return v;
};

function layoutPages() {
  const story = load('story'), explain = load('story-explain'), read = load('story-read');
  const by = (s, type) => clone(s.pages.find((p) => p.type === type));
  const pages = [];
  const add = (id, page) => pages.push({ id, page });
  const visualFocus = (id, page, on) => {
    const withFocus = clone(page), without = clone(page);
    withFocus.visual.focus = withFocus.visual.focus ?? on;
    delete without.visual.focus;
    add(`${id}:focus`, withFocus);
    add(`${id}:plain`, without);
  };

  add('cover', by(story, 'cover'));
  add('summary', by(story, 'summary'));
  add('section', by(story, 'section'));
  const statement = by(story, 'statement'), plainStatement = clone(statement);
  delete plainStatement.focus;
  add('statement:focus', statement);
  add('statement:plain', plainStatement);
  const evidence = by(story, 'evidence'), focusEvidence = clone(evidence), bareEvidence = clone(evidence);
  focusEvidence.visual.focus = focusEvidence.visual.rows[0].label;
  delete bareEvidence.metric;
  add('evidence:metric', evidence);
  add('evidence:focus', focusEvidence);
  add('evidence:plain', bareEvidence);
  add('numbers', by(story, 'numbers'));
  const compare = by(story, 'compare'), plainCompare = clone(compare);
  for (const o of plainCompare.visual.options) delete o.recommended;
  add('compare:focus', compare);
  add('compare:plain', plainCompare);
  add('steps', by(story, 'steps'));
  add('kpi', by(explain, 'kpi'));
  visualFocus('list', by(explain, 'list'), 0);
  visualFocus('process', by(explain, 'process'), 1);
  visualFocus('flow', by(explain, 'flow'), 1);
  visualFocus('flow-pairs', { type: 'flow', kicker: '延伸方向', claim: '從現有基礎往明年方向延伸', sources: SOURCES, visual: {
    fromLabel: '現有基礎', toLabel: '2027 延伸', pairs: [
      { label: '醫療', from: '既有實支與日額組合', to: '銜接自費醫材與長照缺口' },
      { label: '資產', from: '美元利變累積基礎', to: '台幣補位與穩健配息並行' },
      { label: '通路', from: '單一商品銷售話術', to: '生命週期保障藍圖配置' },
    ] } }, 1);
  visualFocus('columns', by(explain, 'columns'), 0);
  add('panels', by(read, 'panels'));
  visualFocus('scorecard', { type: 'scorecard', kicker: '市場座標', claim: '核心規模達 600 億，三條商品線分工明確', sources: SOURCES, visual: {
    metrics: [
      { label: '總保費', value: 600, unit: '億', prev: 500, mode: 'pct', better: 'higher' },
      { label: '新契約件數', value: 120, unit: '萬件', note: '較前期成長' },
      { label: '續保率', value: 92, unit: '%' },
    ],
    cards: [
      { kicker: '基石', heading: '既有客群深耕', body: '穩定續保動能。' },
      { kicker: '主力', heading: '核心保障升級', body: '補齊缺口擴大價值。' },
      { kicker: '布局', heading: '退休現金流', body: '提前銜接長尾需求。' },
    ] } }, 1);
  add('close', by(story, 'close'));
  return pages;
}

function chartPages(skip) {
  const have = new Set(readdirSync(examples).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)));
  const pages = [];
  for (const kind of KIND_ORDER) {
    if (skip.has(kind) || !have.has(kind)) continue;
    const spec = load(kind);
    const page = (visual) => ({ type: 'evidence', kicker: '圖種', claim: `${kind}：涵蓋樣本`, visual,
      takeaway: '這一頁只用來檢查這種圖在版面裡的顏色、字級與格線。',
      sources: { source: spec.source ?? SOURCES.source, ...(spec.unit ? { unit: spec.unit } : {}), ...(spec.period ? { period: spec.period } : {}) } });
    if (FLAGGED.has(kind)) {
      pages.push({ id: `chart-${kind}:focus`, page: page(clone(spec)) }, { id: `chart-${kind}:plain`, page: page(unflag(clone(spec))) });
      continue;
    }
    const focus = spec.focus ?? ADD_FOCUS[kind]?.(spec);
    if (focus !== undefined) pages.push({ id: `chart-${kind}:focus`, page: page({ ...clone(spec), focus }) });
    const plain = clone(spec);
    delete plain.focus;
    pages.push({ id: `chart-${kind}:plain`, page: page(plain) });
  }
  return pages;
}

// Every chart on the page, wherever the layout keeps it.
export function forceSvg(story) {
  const visit = (v) => {
    if (!v || typeof v !== 'object') return;
    if (typeof v.kind === 'string') v.native = false;
    for (const child of Object.values(v)) if (child && typeof child === 'object') (Array.isArray(child) ? child : [child]).forEach(visit);
  };
  for (const page of story.pages) visit(page.visual);
  return story;
}

export function coverageStory({ mode, skip = new Set(), svg = false } = {}) {
  const entries = [...layoutPages(), ...chartPages(skip)];
  if (svg) forceSvg({ pages: entries.map((e) => e.page) });
  return {
    story: { title: '涵蓋樣本', date: '2026.01', ...(mode === 'read' ? { mode: 'read' } : {}), pages: entries.map((e) => e.page) },
    manifest: entries.map((e, i) => ({ n: i + 1, id: e.id })),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const out = args.find((a, i) => !a.startsWith('--') && !['--mode', '--skip'].includes(args[i - 1]));
  const flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
  if (!out) { console.error('用法：node evals/coverage.mjs out.json [--mode read] [--skip kind,kind]'); process.exit(1); }
  const { story, manifest } = coverageStory({ mode: flag('--mode'), skip: new Set((flag('--skip') ?? '').split(',').filter(Boolean)), svg: args.includes('--svg') });
  writeFileSync(out, `${JSON.stringify(story, null, 2)}\n`);
  writeFileSync(out.replace(/\.json$/, '.manifest.json'), `${JSON.stringify(manifest)}\n`);
  console.log(`${manifest.length} 頁：${out}`);
}
