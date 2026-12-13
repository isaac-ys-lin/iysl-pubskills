// Per-page audit of a built deck, read from the .pptx alone so any version can be measured with the same ruler.
// node evals/page-audit.mjs deck.pptx [--tokens layer.json] [--story story.json] [--manifest m.json] [--json out.json] [--check]
// Reports, for every slide: type sizes, off-grid edges, stroke widths, colour use by role, bold on a face that has no bold,
// rounded corners / shadows / gradients, and whether the reading order survives without colour.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { loadTokens } from '../scripts/tokens.js';

const EMU_PX = 6350, GRID_PX = 4;
// CJK faces that ship without a bold weight: PowerPoint fakes one by smearing, and the Latin beside it turns truly bold.
const NO_BOLD = new Set(['PMingLiU', 'MingLiU', '新細明體', '細明體', 'SimSun', 'DFKai-SB', '標楷體']);

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.replace('#', '').padStart(6, '0').slice(i - 1, i + 1), 16) / 255);
export function oklab(hex) {
  const [r, g, b] = rgb(hex).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const chroma = (hex) => Math.hypot(...oklab(hex).slice(1));
export const luminance = (hex) => { const [r, g, b] = rgb(hex).map(linear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const CHROMATIC = 0.02;
const norm = (hex) => `#${hex.replace('#', '').toUpperCase()}`;

// Which role each token colour plays. Focus and the first category shared one hex in earlier layers; that page count is reported apart.
export function roles(tokens) {
  const c = tokens.color, set = (list) => new Set(list.filter(Boolean).map(norm));
  const all = new Set();
  JSON.stringify(tokens).replace(/#[0-9A-Fa-f]{6}\b/g, (m) => all.add(norm(m)));
  return { focus: set([c.focus]), data: set([...(c.categorical ?? []), ...(c.ordered ?? []), ...(c.series ?? []), c.other]), signal: set([c.better, c.worse]), all };
}

function classify(hex, role, tally) {
  const key = norm(hex), chromatic = chroma(key) > CHROMATIC;
  if (!role.all.has(key)) (chromatic ? tally.unbound : tally.unboundNeutral).add(key);
  if (!chromatic) return;
  if (role.focus.has(key)) tally.focus++;
  else if (role.data.has(key)) tally.data++;
  else if (role.signal.has(key)) tally.signal++;
  else { tally.chrome++; tally.chromeColors.add(key); }
}

const attr = (s, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(s)?.[1];
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

export async function auditDeck(file, tokens, { story, manifest } = {}) {
  const zip = await JSZip.loadAsync(readFileSync(file));
  const role = roles(tokens);
  const headings = [tokens.color.cover, tokens.color.title].filter(Boolean).map(norm);
  const titleSize = Math.min(tokens.type.title.px, tokens.read?.type?.title ?? Infinity);
  const read = (path) => zip.file(path)?.async('string');
  const count = Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p)).length;
  const pages = [];
  for (let n = 1; n <= count; n++) {
    const xml = await read(`ppt/slides/slide${n}.xml`), rels = (await read(`ppt/slides/_rels/slide${n}.xml.rels`)) ?? '';
    const tally = { focus: 0, data: 0, signal: 0, chrome: 0, chromeColors: new Set(), unbound: new Set(), unboundNeutral: new Set() };
    const sizes = new Set(), strokes = new Set();
    let edges = 0, offGrid = 0, boldMismatch = 0, soft = 0;
    const bg = /<p:bg>[\s\S]*?srgbClr val="([0-9A-Fa-f]{6})"/.exec(xml)?.[1] ?? 'FFFFFF';
    const texts = [];

    // Shapes, pictures, chart frames and connectors: every edge of every frame, the group frame aside.
    const frames = [];
    for (const m of xml.matchAll(/<(?:a|p):xfrm[^>]*>\s*<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(-?\d+)" cy="(-?\d+)"\/>(?!\s*<a:chOff)/g)) {
      const [x, y, cx, cy] = m.slice(1).map(Number);
      frames.push({ x, y, cx, cy });
      for (const edge of [x, y, x + cx, y + cy]) { edges++; if (edge % (EMU_PX * GRID_PX)) offGrid++; }
    }
    for (const m of xml.matchAll(/<a:ln w="(\d+)"/g)) strokes.add(round(Number(m[1]) / EMU_PX));
    soft += (xml.match(/<a:outerShdw|<a:gradFill|prst="roundRect"/g) ?? []).length;

    // Text runs: size, colour, weight, face.
    // Only title-sized text may use the brand blues. Keep checking rules, fills and chart labels.
    const titleOffsets = new Set();
    let box = 0;
    for (const sp of xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)) {
      box++;
      const off = /<a:off x="(-?\d+)" y="(-?\d+)"\/>/.exec(sp[0]);
      for (const r of sp[0].matchAll(/<a:r>\s*<a:rPr([^>]*)>([\s\S]*?)<\/a:rPr>\s*<a:t>([\s\S]*?)<\/a:t>/g)) {
        const px = Number(attr(r[1], 'sz') ?? 1800) / 50, bold = attr(r[1], 'b') === '1';
        const color = /srgbClr val="([0-9A-Fa-f]{6})"/.exec(r[2])?.[1] ?? '000000', ea = /<a:ea typeface="([^"]*)"/.exec(r[2])?.[1];
        if (px >= titleSize && headings.includes(norm(color))) titleOffsets.add(sp.index + r.index + r[0].indexOf('srgbClr val="'));
        if (!r[3].trim()) continue;
        sizes.add(px);
        if (bold && NO_BOLD.has(ea)) boldMismatch++;
        texts.push({ text: r[3], px, bold, color: norm(color), box, y: off ? Number(off[2]) / EMU_PX : 0 });
      }
    }
    for (const m of xml.matchAll(/srgbClr val="([0-9A-Fa-f]{6})"/g)) {
      if (!titleOffsets.has(m.index)) classify(m[1], role, tally);
    }

    // Charts and pictures this slide points at.
    for (const rel of rels.matchAll(/Target="\.\.\/(charts\/chart\d+\.xml|media\/[^"]+\.svg)"/g)) {
      const part = await read(`ppt/${rel[1]}`);
      if (!part) continue;
      if (rel[1].startsWith('charts/')) {
        for (const m of part.matchAll(/\bsz="(\d+)"/g)) sizes.add(Number(m[1]) / 50);
        for (const m of part.matchAll(/srgbClr val="([0-9A-Fa-f]{6})"/g)) classify(m[1], role, tally);
        for (const m of part.matchAll(/<a:ln w="(\d+)"/g)) strokes.add(round(Number(m[1]) / EMU_PX));
        soft += (part.match(/<a:outerShdw|<a:gradFill/g) ?? []).length;
      } else {
        const width = Number(attr(part.slice(0, 400), 'width')), name = rel[1].split('/').pop();
        const relId = new RegExp(`Id="(rId\\d+)"[^>]*Target="\\.\\./media/${name.replace(/[.]/g, '\\.')}"`).exec(rels)?.[1];
        const frame = relId && new RegExp(`r:embed="${relId}"[\\s\\S]*?<a:ext cx="(\\d+)"`).exec(xml);
        const scale = frame && width ? Number(frame[1]) / EMU_PX / width : 1;
        for (const m of part.matchAll(/font-size="([\d.]+)"/g)) sizes.add(round(Number(m[1]) * scale, 1));
        for (const m of part.matchAll(/stroke-width="([\d.]+)"/g)) strokes.add(round(Number(m[1]) * scale));
        for (const m of part.matchAll(/(?:fill|stroke|stop-color)="#([0-9A-Fa-f]{6})"/g)) classify(m[1], role, tally);
        soft += (part.match(/<linearGradient|<radialGradient|<filter|\brx="[1-9]/g) ?? []).length;
      }
    }

    // Reading order without colour: weight = size × darkness against the page (× 1.3 when bold).
    // Darkness is the OKLab lightness gap to the page; a bold face lays down about 1.3 times the stroke of the regular one.
    const weight = (t) => t.px * Math.abs(oklab(t.color)[0] - oklab(bg)[0]) * (t.bold ? 1.3 : 1);
    const page = story?.pages[n - 1];
    const hierarchy = {};
    if (page && texts.length) {
      const first = (s) => String(s ?? '').split(/\r\n|\r|\n/)[0].replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const claims = page.claim ? texts.filter((t) => first(page.claim).startsWith(t.text) || t.text.startsWith(first(page.claim))) : [];
      const claim = claims.sort((a, b) => weight(b) - weight(a))[0];
      const source = texts.filter((t) => /^(資料來源：|單位：|期間：|\d+ \/ \d+$)/.test(t.text));
      const rest = texts.filter((t) => t.box !== claim?.box && !source.includes(t));
      // Running text only: display numerals and short display values are the loudest marks on a number page by design,
      // so they sit outside the order.
      const running = rest.filter((t) => !/^[\d\s.,+\-−＋%$]+$/.test(t.text) && !(claim && t.px > claim.px && [...t.text].length <= 8));
      const top = (list) => (list.length ? Math.max(...list.map(weight)) : null), low = (list) => (list.length ? Math.min(...list.map(weight)) : null);
      hierarchy.claim = claim ? round(weight(claim)) : null;
      hierarchy.evidence = top(running) === null ? null : round(top(running));
      hierarchy.quietest = low(rest) === null ? null : round(low(rest));
      hierarchy.source = top(source) === null ? null : round(top(source));
      // The claim outweighs every running text, running text outweighs the source row, and nothing is quieter than the source row.
      hierarchy.ok = (hierarchy.claim === null || hierarchy.evidence === null || hierarchy.claim > hierarchy.evidence)
        && (hierarchy.evidence === null || hierarchy.source === null || hierarchy.evidence >= hierarchy.source)
        && (hierarchy.claim === null || hierarchy.source === null || hierarchy.claim > hierarchy.source)
        && (hierarchy.quietest === null || hierarchy.source === null || hierarchy.quietest >= hierarchy.source);
      // A focus run must not be weaker than its neighbours once colour is gone.
      const focusRuns = texts.filter((t) => role.focus.has(t.color));
      hierarchy.focusWeak = focusRuns.filter((f) => texts.some((t) => t !== f && t.box === f.box && t.px === f.px && !role.focus.has(t.color) && weight(t) > weight(f))).length;
    }

    pages.push({ n, id: manifest?.find((m) => m.n === n)?.id ?? page?.type ?? '', sizes: [...sizes].sort((a, b) => b - a), strokes: [...strokes].sort((a, b) => a - b),
      edges, offGrid, boldMismatch, soft, focus: tally.focus, data: tally.data, signal: tally.signal, chrome: tally.chrome,
      chromeColors: [...tally.chromeColors], unbound: [...tally.unbound], unboundNeutral: [...tally.unboundNeutral], hierarchy });
  }
  return pages;
}

// sizeBudget: how many type sizes one page may use (tokens.budget.sizesPerPage).
export function summarize(pages, sizeBudget = 4) {
  const sum = (key) => pages.reduce((n, p) => n + p[key], 0), union = (key) => [...new Set(pages.flatMap((p) => p[key]))];
  const withHierarchy = pages.filter((p) => 'ok' in p.hierarchy);
  return {
    pages: pages.length,
    sizes: union('sizes').sort((a, b) => b - a), maxSizesPerPage: Math.max(...pages.map((p) => p.sizes.length)), pagesOverSizes: pages.filter((p) => p.sizes.length > sizeBudget).length,
    strokes: union('strokes').sort((a, b) => a - b),
    edges: sum('edges'), offGrid: sum('offGrid'), pagesOffGrid: pages.filter((p) => p.offGrid).length,
    boldMismatch: sum('boldMismatch'), soft: sum('soft'),
    chromeChromaticPages: pages.filter((p) => p.chrome).length, chromeColors: union('chromeColors'),
    unbound: union('unbound'), unboundNeutral: union('unboundNeutral'),
    hierarchyFail: withHierarchy.filter((p) => !p.hierarchy.ok).map((p) => p.n), focusWeak: withHierarchy.filter((p) => p.hierarchy.focusWeak).map((p) => p.n),
  };
}

// What a page must pass on a key-plate layer. Returns one line per broken rule, naming the pages.
export function defects(pages, tokens) {
  const s = summarize(pages, tokens.budget?.sizesPerPage), out = [];
  const where = (list) => list.map((p) => p.n ?? p).join('、');
  const over = pages.filter((p) => p.sizes.length > (tokens.budget?.sizesPerPage ?? 4));
  if (s.offGrid) out.push(`離格 ${s.offGrid} / ${s.edges} 條邊：第 ${where(pages.filter((p) => p.offGrid))} 頁`);
  if (over.length) out.push(`字級超過 ${tokens.budget?.sizesPerPage ?? 4} 種：第 ${where(over)} 頁`);
  if (s.strokes.length > 3) out.push(`線寬 ${s.strokes.join('、')} 超過 3 種`);
  if (s.soft) out.push(`圓角、陰影或漸層 ${s.soft} 處：第 ${where(pages.filter((p) => p.soft))} 頁`);
  if (s.boldMismatch) out.push(`中英字重不一致 ${s.boldMismatch} 處：第 ${where(pages.filter((p) => p.boldMismatch))} 頁`);
  if (s.chromeChromaticPages) out.push(`結構用了彩色 ${s.chromeColors.join('、')}`);
  if (s.unbound.length || s.unboundNeutral.length) out.push(`沒綁代幣的顏色 ${[...s.unbound, ...s.unboundNeutral].join('、')}`);
  if (s.hierarchyFail.length) out.push(`去色後層級不成立：第 ${where(s.hierarchyFail)} 頁`);
  if (s.focusWeak.length) out.push(`焦點不是同組最重：第 ${where(s.focusWeak)} 頁`);
  return out;
}

// node evals/page-audit.mjs deck.pptx [--tokens layer.json] [--story story.json] [--manifest m.json] [--json out.json] [--check]
// The layer and the mode follow BLUEPRINT_TOKENS and BLUEPRINT_MODE like every other script; --check exits 1 on any defect.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
  const deck = args[0];
  if (!deck || deck.startsWith('--')) { console.error('用法：node evals/page-audit.mjs deck.pptx [--tokens layer.json] [--story story.json] [--manifest m.json] [--json out.json] [--check]'); process.exit(2); }
  const json = (f) => f && JSON.parse(readFileSync(f, 'utf8'));
  const tokens = loadTokens(flag('--tokens'));
  const pages = await auditDeck(deck, tokens, { story: json(flag('--story')), manifest: json(flag('--manifest')) });
  const summary = summarize(pages, tokens.budget?.sizesPerPage);
  if (flag('--json')) writeFileSync(flag('--json'), `${JSON.stringify({ summary, pages }, null, 1)}\n`);
  if (!args.includes('--check')) console.log(JSON.stringify(summary, null, 1));
  else {
    const found = defects(pages, tokens);
    for (const line of found) console.error(`未過：${line}`);
    console.log(`${found.length ? '未通過' : '通過'}：${summary.pages} 頁、${summary.edges} 條邊、字級 ${summary.sizes.join('/')}、線寬 ${summary.strokes.join('/')}`);
    process.exitCode = found.length ? 1 : 0;
  }
}
