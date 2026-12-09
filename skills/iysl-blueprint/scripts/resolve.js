// Layout resolver: fills in what a story leaves unsaid, before the deck is drawn. It never changes a field the author
// wrote, and "resolve": false on the story or on a page leaves that story or page alone. Key-plate layers only.
import { T, C, PLATE, textWidth, documentCategories, categoryColors } from './core.js';
import { MODE } from './tokens.js';

// Charts that can stress one mark, and the labels a claim may name.
const LABELS = { rank: (v) => v.rows.map((r) => r.label), line: (v) => v.series.map((s) => s.name), slope: (v) => v.rows.map((r) => r.label) };
const CHANGE = new Set(['slope', 'dumbbell', 'bridge', 'bullet']);
// Charts filled edge to edge with category colors. At full width the color mass outweighs the claim, so they keep the column.
const PROPORTION = new Set(['share', 'sharetrend', 'waffle', 'mekko']);
const colorMass = (v) => PROPORTION.has(v.kind) && v.palette !== 'ink';
const BODY = T.type.body.px, FULL = T.chartArea.evidenceNoNote.width, SIDE = T.slide.widthPx - 2 * T.margin.x - T.chartArea.evidence.width - 96;
const linesAt = (str, width) => Math.ceil(textWidth(str, BODY) / width);
const visualsOf = (pages) => pages.flatMap((p) => (p.type === 'panels' ? p.visual.items.map((cell) => cell.visual) : [p.visual]));
const charted = (page) => page.resolve !== false && page.type === 'evidence' && Boolean(page.visual?.kind);

// Returns the story with defaults filled in, one row per page for the layout table, and runs of three same-shaped pages.
export function resolveDefaults(story) {
  if (!PLATE || story.resolve === false) return { story, rows: [], repeats: [] };
  const rules = story.pages.map(() => []);
  const pages = story.pages.map((page, i) => {
    if (!charted(page)) return page;
    const v = page.visual;
    let out = page;
    // One place to look: the chart can stress a mark and the claim names exactly one of its labels.
    const named = v.focus === undefined && LABELS[v.kind] ? LABELS[v.kind](v).filter((name) => page.claim.includes(name)) : [];
    if (named.length === 1 && (v.kind !== 'line' || v.series.length > 1)) {
      out = { ...out, visual: { ...v, focus: named[0] } };
      rules[i].push(`標題點名「${named[0]}」，圖上設為焦點`);
    }
    // A right column of two or three lines leaves the page half empty: the chart takes the full width, the lines go under it.
    // A page that reveals its column one click at a time keeps the column: the author asked for those steps.
    // So does a chart of solid category colors.
    const side = [page.takeaway, page.note].filter(Boolean);
    if (MODE !== 'read' && page.side === undefined && !colorMass(v) && !page.build && !page.metric && !page.points?.length && side.length
      && side.reduce((n, str) => n + linesAt(str, SIDE), 0) <= 3 && side.every((str) => linesAt(str, FULL) === 1)) {
      out = { ...out, side: 'below' };
      rules[i].push('右欄只有兩三行，改放圖下、圖表全寬');
    }
    if (v.better === undefined && CHANGE.has(v.kind)) rules[i].push('沒寫 better，差額用墨色');
    return out;
  });
  // The spot color says one thing per page: beside a conclusion number, a chart whose categories reach it turns to gray steps.
  pages.forEach((page, i) => {
    if (!charted(page) || !page.metric || page.visual.palette !== undefined) return;
    const names = documentCategories([page.visual]);
    if (names.length && [...categoryColors(names, { order: documentCategories(visualsOf(pages)) }).colors.values()].includes(C.focus)) {
      pages[i] = { ...page, visual: { ...page.visual, palette: 'ink' } };
      rules[i].push('類別用到的深藍和結論數字同色，這張圖改灰階');
    }
  });
  const shape = (p) => [p.type, p.visual?.kind, p.side, ...['metric', 'takeaway', 'points', 'note'].filter((k) => p[k])].filter(Boolean).join('＋');
  const rows = pages.map((page, i) => ({ n: i + 1, layout: [page.type, page.visual?.kind].filter(Boolean).join('／'), focus: spot(page), rules: rules[i] }));
  const repeats = pages.flatMap((page, i) => (i >= 2 && !['cover', 'section'].includes(page.type) && shape(page) === shape(pages[i - 1]) && shape(page) === shape(pages[i - 2]) ? [{ from: i - 1, to: i + 1, shape: shape(page) }] : []));
  return { story: { ...story, pages }, rows, repeats };
}

// Where a page puts its spot color, read from the story.
function spot(page) {
  const v = page.visual ?? {}, name = (x) => (typeof x === 'string' ? `「${x}」` : '');
  if (page.type === 'statement') return page.focus ? `句中${name(page.focus)}` : '—';
  if (page.type === 'kpi') return '主數字';
  if (page.type === 'compare') return (v.options ?? []).filter((o) => o?.recommended).map((o) => `建議方案${name(o.name)}`).join('、') || '—';
  if (v.focus !== undefined && v.focus !== null) return `${page.type === 'evidence' ? '圖上' : '項目'}${[v.focus].flat().map((x) => name(x) || ` ${x}`).join('、')}`;
  return page.type === 'evidence' && page.metric ? `右欄數字${name(page.metric.label)}` : '—';
}

export function layoutTable({ rows, repeats }) {
  if (!rows.length) return '';
  const lines = ['落版表（自動規則只補沒寫的欄位；頁面或整份寫 "resolve": false 可關閉）', '頁｜版型｜焦點落點｜套用的自動規則',
    ...rows.map((r) => `${r.n}｜${r.layout}｜${r.focus}｜${r.rules.join('；') || '—'}`),
    ...repeats.map((r) => `提示：第 ${r.from}～${r.to} 頁連三頁同構（${r.shape}）：確認三頁各自回答不同的問題，否則換版型或併頁。`)];
  return lines.join('\n');
}
