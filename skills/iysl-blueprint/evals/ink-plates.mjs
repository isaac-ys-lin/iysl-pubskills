// How much of each page is printed in color, and by which plate: the structure (text, rules, boxes) apart from the charts.
// node evals/ink-plates.mjs deck.pptx [--tokens layer.json] [--csv out.csv] [--manifest m.json] [--check]
// Pages are drawn by evals/draft-render.mjs, so build the deck with native: false charts (evals/coverage.mjs --svg) to measure them.
// A pixel counts as colored above OKLab chroma 0.03 and goes to the role whose hue is nearest, within 28°:
// focus (the spot color), signal (better / worse), data (category hues), or other. A focus place is a group of
// spot-color marks closer together than 1/32 of the page width, so a bar and its own label count once. --check exits 1
// when the structure plate holds any color other than the spot color and the better / worse signal on a delta, or a
// page has more places than budget.focusPerPage. Where a category color shares the spot color's hue, pixels cannot tell
// a category from a focus: build the deck with a copy of the layer whose color.focus is another hue and pass it as --tokens.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadTokens } from '../scripts/tokens.js';
import { slideSvgs, rasterize } from './draft-render.mjs';
import { oklab } from './page-audit.mjs';

const CHROMA = 0.03, HUE_WINDOW = 28;
const hue = ([, a, b]) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
const apart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

export function plateRoles(tokens) {
  const c = tokens.color, of = (list) => list.filter(Boolean).map((h) => oklab(h)).filter((lab) => Math.hypot(lab[1], lab[2]) > CHROMA).map(hue);
  return { focus: of([c.focus]), signal: of([c.better, c.worse]), data: of(c.categorical ?? []) };
}

function measure(svg, roles, scale) {
  const { pixels, width, height } = rasterize(svg, scale);
  const count = { focus: 0, signal: 0, data: 0, other: 0 }, seen = new Map();
  const cell = Math.max(1, Math.round(width / 32)), cols = Math.ceil(width / cell), cells = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const key = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
    let role = seen.get(key);
    if (role === undefined) {
      const lab = oklab(hex(pixels[i], pixels[i + 1], pixels[i + 2]));
      if (Math.hypot(lab[1], lab[2]) <= CHROMA) role = null;
      else {
        const h = hue(lab);
        // Edge pixels blend toward paper and drift in hue, so a pixel goes to the role with the nearest hue inside the window.
        let near = HUE_WINDOW;
        role = 'other';
        for (const name of ['focus', 'signal', 'data']) for (const v of roles[name]) if (apart(h, v) <= near && (apart(h, v) < near || role === 'other')) { near = apart(h, v); role = name; }
      }
      seen.set(key, role);
    }
    if (role) count[role]++;
    if (role === 'focus') {
      const at = i / 4, key = Math.floor(Math.floor(at / width) / cell) * cols + Math.floor((at % width) / cell);
      cells.set(key, (cells.get(key) ?? 0) + 1);
    }
  }
  // Places: connected groups of cells that hold more spot color than an antialiased edge leaves behind.
  const marked = new Set([...cells].filter(([, n]) => n >= 4).map(([key]) => key));
  let places = 0;
  for (const start of marked) {
    places++;
    const queue = [start];
    marked.delete(start);
    while (queue.length) {
      const key = queue.pop(), x = key % cols;
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
        const next = key + dy * cols + dx;
        if (x + dx >= 0 && x + dx < cols && marked.delete(next)) queue.push(next);
      }
    }
  }
  const share = (v) => Math.round((v / (width * height)) * 1e6) / 1e4;
  return { ...Object.fromEntries(Object.entries(count).map(([k, v]) => [k, share(v)])), places };
}

// Percent of the page area per plate and role, and the number of focus places on the whole page.
export async function inkPlates(deck, tokens, { scale = 0.5 } = {}) {
  const roles = plateRoles(tokens);
  const [structure, charts, whole] = await Promise.all(['structure', 'charts', 'all'].map((plate) => slideSvgs(deck, { plate })));
  return structure.map((page, i) => ({ n: page.n, structure: measure(page.svg, roles, scale), charts: measure(charts[i].svg, roles, scale), places: measure(whole[i].svg, roles, scale).places }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
  const deck = args[0];
  if (!deck || deck.startsWith('--')) { console.error('用法：node evals/ink-plates.mjs deck.pptx [--tokens layer.json] [--csv out.csv] [--manifest m.json] [--check]'); process.exit(2); }
  const tokens = loadTokens(flag('--tokens')), pages = await inkPlates(deck, tokens);
  const spot = hue(oklab(tokens.color.focus));
  const twins = (tokens.color.categorical ?? []).filter((h) => { const lab = oklab(h); return Math.hypot(lab[1], lab[2]) > CHROMA && apart(hue(lab), spot) <= HUE_WINDOW / 2; });
  if (twins.length) console.error(`注意：類別色 ${twins.join('、')} 與專色 ${tokens.color.focus} 色相相同，像素分不出類別與焦點，圖表的專色面積與焦點處數會把這個類別算進去。要單獨量焦點：複製設計層、把 color.focus 換成別的色相，用它建檔（BLUEPRINT_TOKENS）再以 --tokens 指定。`);
  const ids = flag('--manifest') ? Object.fromEntries(JSON.parse(readFileSync(flag('--manifest'), 'utf8')).map((e) => [e.n, e.id])) : {};
  const add = (a, b) => Math.round((a + b) * 1e4) / 1e4;
  // Outside the charts, better / worse on a delta is still data; any other hue there is decoration.
  const rows = pages.map((p) => [p.n, ids[p.n] ?? '', p.structure.focus, p.structure.signal, add(p.structure.data, p.structure.other), p.charts.focus, p.charts.signal, p.charts.data, p.charts.other, p.places]);
  const head = ['page', 'id', 'structure_focus_pct', 'structure_signal_pct', 'structure_decoration_pct', 'chart_focus_pct', 'chart_signal_pct', 'chart_data_pct', 'chart_other_pct', 'focus_places'];
  if (flag('--csv')) writeFileSync(flag('--csv'), [head, ...rows].map((r) => r.join(',')).join('\n') + '\n');
  const total = (k) => Math.round(rows.reduce((sum, r) => sum + r[k], 0) * 1e4) / 1e4, stray = rows.filter((r) => r[4] > 0);
  const budget = tokens.budget?.focusPerPage ?? Infinity, crowded = rows.filter((r) => r[9] > budget);
  console.log(`${pages.length} 頁｜結構：專色 ${total(2)}、增減訊號 ${total(3)}、裝飾色 ${total(4)}｜圖表：專色 ${total(5)}、訊號 ${total(6)}、類別色 ${total(7)}、其他 ${total(8)}（各頁面積百分比的加總）｜焦點最多 ${Math.max(0, ...rows.map((r) => r[9]))} 處`);
  if (args.includes('--check')) {
    for (const r of stray) console.error(`未過：第 ${r[0]} 頁${r[1] ? `（${r[1]}）` : ''}結構有 ${r[4]}% 的面積是專色與增減訊號以外的彩色`);
    for (const r of crowded) console.error(`未過：第 ${r[0]} 頁${r[1] ? `（${r[1]}）` : ''}有 ${r[9]} 處焦點，上限 ${budget} 處`);
    process.exitCode = stray.length || crowded.length ? 1 : 0;
  }
}
