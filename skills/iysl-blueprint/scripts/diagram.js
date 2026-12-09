// Concept diagrams: structure without numbers. One layout function per kind turns a prepared model into a scene of
// boxes, labels and connectors on the slide grid; scripts/svg.js and scripts/pptx.js only paint that scene, so the
// picture, the editable shapes and the geometry check all read the same coordinates.
// A label that does not fit is an error, never a cut or a size below the chart label: the author shortens it or splits
// the page. On a slide a diagram with room to spare is set one step up the type scale, at body size.
import { T, C, textWidth } from './core.js';

export const DIAGRAMS = new Set(['tree', 'stages', 'quadrant', 'loop', 'layers']);

const G = T.slide.gridPx ?? 1;
const up = (v, g = G) => Math.ceil(v / g - 1e-6) * g;
const down = (v, g = G) => Math.floor(v / g + 1e-6) * g;
const INK = { text: C.text, quiet: C.textSecondary, focus: C.focus, fill: C.tint, link: C.gray, hair: C.grid, rule: C.tableRule ?? C.gray };
const STROKE = { hair: T.stroke.hair ?? T.stroke.grid, line: T.stroke.line ?? 2, focus: T.stroke.focusRule };
const LINES = T.budget?.labelLines ?? 2;
const TIGHT = '縮短文字、減少項目，或拆成兩頁。';

// Latin words and numbers stay whole; everything else may break between characters, except that closing punctuation
// never starts a row and opening punctuation never ends one.
const NO_START = /^[，。、；：！？）」』】〉》％%,.;:!?)\]]/u, NO_END = /[（「『【〈《(\[]$/u;
function greedy(para, px, width) {
  const rows = [];
  {
    let row = '';
    for (const unit of para.match(/[A-Za-z0-9][A-Za-z0-9.,%+\-/&'’]*|\s+|[\s\S]/gu) ?? []) {
      if (row && textWidth((row + unit).trimEnd(), px) > width && unit.trim()) {
        // Punctuation that may not start a row takes the character before it down with it.
        const carry = NO_START.test(unit) || NO_END.test(row) ? [...row].at(-1) : '';
        rows.push(row.slice(0, row.length - carry.length).trimEnd());
        row = carry + unit;
      } else if (row || unit.trim()) row += unit;
    }
    rows.push(row.trimEnd());
  }
  return rows;
}

// Rows of even length: the narrowest measure that needs no more rows than the full width does, so a label never
// leaves one character alone on its last row. A line break in the text is kept as written.
function wrap(str, px, width) {
  return String(str).split(/\r\n|\r|\n/).flatMap((para) => {
    const rows = greedy(para, px, width);
    if (rows.length < 2) return rows;
    for (let w = Math.ceil(textWidth(para, px) / rows.length); w < width; w += px / 4) {
      const even = greedy(para, px, w);
      if (even.length === rows.length && even.every((r) => textWidth(r, px) <= width)) return even;
    }
    return rows;
  });
}

function fit(str, px, width, what, max = LINES) {
  const rows = wrap(str, px, width);
  if (rows.length > max || rows.some((r) => textWidth(r, px) > width)) {
    throw new Error(`${what}「${str}」在這張圖裡放不進 ${max} 行：${TIGHT}`);
  }
  return rows;
}
const widest = (labels, px) => Math.max(0, ...labels.map((s) => textWidth(s, px)));

function scene(W, px) {
  const items = [];
  return {
    W: down(W), H: 0, px, leading: Math.round(px * 1.35 / G) * G, items,
    // A stressed box carries the spot color as a rule along its top edge.
    box(x, y, w, h, { focus = false, fill = INK.fill, solid = true } = {}) {
      items.push({ t: 'box', x, y, w, h, fill, solid });
      if (focus) items.push({ t: 'box', x, y, w, h: STROKE.focus, fill: INK.focus, solid: false });
    },
    text(rows, x, y, w, h, { color = INK.text, bold = false, align = 'left', valign = 'middle' } = {}) {
      if (rows.length && rows.some(Boolean)) items.push({ t: 'text', rows, x, y, w, h, color, bold, align, valign });
    },
    link(points, { arrow = true, color = INK.link, width = STROKE.line } = {}) {
      items.push({ t: 'link', points, arrow, color, width });
    },
  };
}

const LAYOUT = {};

// Owners run down the left, steps left to right; a connector changes rows only when the next step has another owner.
LAYOUT.swimlane = (m, W, H, px) => {
  const s = scene(W, px), { leading } = s, pad = up(px / 2), inset = 2 * G;
  const n = m.steps.length, lanes = m.owners.length;
  const ownerW = up(Math.min(s.W * 0.2, widest(m.owners, px) + 2 * pad), 2 * G);
  const ownerRows = m.owners.map((o) => fit(o, px, ownerW - pad, '角色'));
  const gap = up(px * 1.25, 2 * G);
  const colW = down((s.W - ownerW) / n), nodeW = colW - gap;
  if (nodeW < px * 3) throw new Error(`泳道圖有 ${n} 步，圖區放不下：依交接點拆成兩頁，或改用責任表。`);
  const stepRows = m.steps.map((st) => fit(st.label, px, nodeW - 2 * inset, '步驟'));
  const tallest = Math.max(...stepRows.map((r) => r.length), ...ownerRows.map((r) => r.length));
  const nodeH = up(tallest * leading + px, 2 * G), least = tallest * leading + 4 * G;
  let laneH = nodeH + up(px, 2 * G);
  if (H !== null && H !== undefined) laneH = Math.min(down(H / lanes, 2 * G), nodeH + up(px * 4, 2 * G));
  if (laneH < least) throw new Error(`泳道圖有 ${lanes} 個角色，圖區放不下：${TIGHT}`);
  const boxH = Math.min(nodeH, down(laneH - 2 * G, 2 * G));
  const cy = (owner) => m.owners.indexOf(owner) * laneH + laneH / 2;
  m.owners.forEach((owner, i) => {
    s.text(ownerRows[i], 0, i * laneH, ownerW - pad, laneH, { color: INK.quiet });
    if (i) s.link([[0, i * laneH], [s.W, i * laneH]], { arrow: false, color: INK.hair, width: STROKE.hair });
  });
  m.steps.forEach((st, i) => {
    const x = ownerW + gap + i * colW, y = cy(st.owner);
    if (i) {
      const from = [x - gap, cy(m.steps[i - 1].owner)], bend = x - gap / 2;
      s.link(from[1] === y ? [from, [x, y]] : [from, [bend, from[1]], [bend, y], [x, y]]);
    }
    s.box(x, y - boxH / 2, nodeW, boxH, { focus: i === m.focus });
    s.text(stepRows[i], x + inset, y - boxH / 2, nodeW - 2 * inset, boxH, { align: 'center', bold: i === m.focus });
  });
  s.H = lanes * laneH;
  return s;
};

// The question on the left, its parts to the right. Each end node takes a row; a parent sits at the middle of its children.
LAYOUT.tree = (m, W, H, px) => {
  const s = scene(W, px), { leading } = s, pad = up(px / 2);
  const gap = up(px * 2, 2 * G);
  const share = down((s.W - (m.depth - 1) * gap) / m.depth);
  const widths = Array.from({ length: m.depth }, (_, l) => Math.max(up(px * 5), Math.min(share, up(widest(m.nodes.filter((nd) => nd.level === l).map((nd) => nd.label), px) + 2 * pad))));
  const xs = widths.map((_, l) => widths.slice(0, l).reduce((a, w) => a + w + gap, 0));
  const rows = m.nodes.map((nd) => fit(nd.label, px, widths[nd.level] - 2 * pad, '節點'));
  const tallest = Math.max(...rows.map((r) => r.length));
  const leaves = m.nodes.filter((nd) => nd.leaf).length;
  const nodeH = up(tallest * leading + px, 2 * G), least = tallest * leading + 2 * G;
  let pitch = nodeH + up(px / 2);
  if (H !== null && H !== undefined) pitch = Math.min(down((H - nodeH) / (leaves - 1)), nodeH + up(px * 1.5));
  const boxH = Math.min(nodeH, down(pitch - 2 * G, 2 * G));
  if (boxH < least) throw new Error(`樹狀圖有 ${leaves} 個末端項目，圖區放不下：${TIGHT}`);
  // Middles: end nodes by row, parents from their children, deepest first.
  const mid = [];
  let row = 0;
  m.nodes.forEach((nd, i) => { if (nd.leaf) mid[i] = (row++) * pitch + boxH / 2; });
  const kids = (i) => m.nodes.flatMap((nd, k) => (nd.parent === i ? [k] : []));
  for (let i = m.nodes.length - 1; i >= 0; i--) {
    if (m.nodes[i].leaf) continue;
    const c = kids(i);
    mid[i] = down((mid[c[0]] + mid[c.at(-1)]) / 2);
  }
  m.nodes.forEach((nd, i) => {
    const x = xs[nd.level], w = widths[nd.level];
    const c = kids(i);
    if (c.length) {
      const spine = x + w + gap / 2;
      s.link([[x + w, mid[i]], [spine, mid[i]]], { arrow: false });
      s.link([[spine, mid[c[0]]], [spine, mid[c.at(-1)]]], { arrow: false });
      for (const k of c) s.link([[spine, mid[k]], [xs[nd.level + 1], mid[k]]], { arrow: false });
    }
    s.box(x, mid[i] - boxH / 2, w, boxH, { focus: nd.focus });
    s.text(rows[i], x + pad, mid[i] - boxH / 2, w - 2 * pad, boxH, { bold: nd.focus });
  });
  s.H = (leaves - 1) * pitch + boxH;
  return s;
};

// Stages across, the same questions asked of each stage down the side. The arrow under the heads is the only direction cue.
LAYOUT.stages = (m, W, H, px) => {
  const s = scene(W, px), { leading } = s, pad = up(px / 2);
  const n = m.stages.length;
  const labelW = up(Math.min(s.W * 0.2, widest(m.rows.map((r) => r.label), px) + 2 * pad));
  const colW = down((s.W - labelW) / n), textW = colW - 2 * pad;
  const heads = m.stages.map((st) => fit(st, px, textW, '階段'));
  const headRows = Math.max(...heads.map((r) => r.length));
  const headTop = STROKE.focus + pad, axisY = headTop + headRows * leading + pad;
  const labels = m.rows.map((r) => fit(r.label, px, labelW - pad, '列標題'));
  const cells = m.rows.map((r) => r.cells.map((c) => (c ? fit(c, px, textW, '格子') : [])));
  const heights = m.rows.map((_, r) => up(Math.max(labels[r].length, ...cells[r].map((c) => c.length)) * leading + 2 * pad));
  const natural = axisY + heights.reduce((a, b) => a + b, 0);
  if (H !== null && H !== undefined) {
    if (natural > H) throw new Error(`階段圖有 ${n} 個階段、${m.rows.length} 列，圖區放不下：${TIGHT}`);
    const extra = Math.min(down((H - natural) / m.rows.length), up(px * 2));
    heights.forEach((_, r) => { heights[r] += extra; });
  }
  s.H = axisY + heights.reduce((a, b) => a + b, 0);
  const x = (i) => labelW + i * colW;
  if (Number.isInteger(m.focus)) s.box(x(m.focus), 0, colW, s.H, { focus: true, solid: false });
  heads.forEach((r, i) => s.text(r, x(i) + pad, headTop + (headRows - r.length) * leading, textW, r.length * leading, { bold: i === m.focus }));
  s.link([[labelW, axisY], [labelW + n * colW, axisY]], { color: INK.rule });
  let y = axisY;
  m.rows.forEach((_, r) => {
    if (r) s.link([[0, y], [labelW + n * colW, y]], { arrow: false, color: INK.hair, width: STROKE.hair });
    s.text(labels[r], 0, y + pad, labelW - pad, labels[r].length * leading, { valign: 'top' });
    cells[r].forEach((c, i) => s.text(c, x(i) + pad, y + pad, textW, c.length * leading, { valign: 'top', color: i === m.focus ? INK.text : INK.quiet }));
    y += heights[r];
  });
  return s;
};

// Two axes, four cells. Axis names sit where a chart puts them: the vertical one at the top left, the horizontal one at the bottom right.
LAYOUT.quadrant = (m, W, H, px) => {
  const s = scene(W, px), { leading } = s, pad = up(px * 0.75), inset = 2 * G;
  const gutter = up(Math.min(s.W * 0.2, widest([m.y.label, m.y.low, m.y.high], px) + pad));
  for (const str of [m.y.label, m.y.low, m.y.high]) fit(str, px, gutter - pad, '縱軸標籤', 1);
  const colW = down((s.W - gutter) / 2), textW = colW - 2 * (inset + pad);
  for (const str of [m.x.low, m.x.high]) fit(str, px, colW, '橫軸標籤', 1);
  fit(m.x.label, px, 2 * colW, '橫軸標籤', 1);
  const cells = m.cells.map((c) => ({ ...c, head: fit(c.label, px, textW, '象限'), body: c.items.map((it) => fit(it, px, textW, '象限內的項目')) }));
  const between = up(px / 3), top = inset + STROKE.focus + pad;
  const need = (c) => top + c.head.length * leading + c.body.reduce((a, r) => a + between + r.length * leading, 0) + pad + inset;
  const natural = up(Math.max(4 * leading, ...cells.map(need)), 2 * G), foot = 2 * leading + 2 * G;
  let rowH = natural;
  if (H !== null && H !== undefined) {
    rowH = down((H - foot) / 2, 2 * G);
    if (rowH < natural) throw new Error(`象限圖的內容圖區放不下：${TIGHT}`);
  }
  for (const c of cells) {
    const x = gutter + (c.x === 'high' ? colW : 0), y = c.y === 'high' ? 0 : rowH;
    if (c.focus) s.box(x + inset, y + inset, colW - 2 * inset, rowH - 2 * inset, { focus: true });
    let ty = y + top;
    s.text(c.head, x + inset + pad, ty, textW, c.head.length * leading, { valign: 'top', bold: c.focus });
    ty += c.head.length * leading;
    for (const r of c.body) {
      ty += between;
      s.text(r, x + inset + pad, ty, textW, r.length * leading, { valign: 'top', color: INK.quiet });
      ty += r.length * leading;
    }
  }
  s.link([[gutter + colW, 0], [gutter + colW, 2 * rowH]], { arrow: false, color: INK.rule, width: STROKE.hair });
  s.link([[gutter, rowH], [gutter + 2 * colW, rowH]], { arrow: false, color: INK.rule, width: STROKE.hair });
  s.text([m.y.label], 0, 0, gutter - pad, leading, { valign: 'top', color: INK.quiet });
  s.text([m.y.high], 0, 0, gutter - pad, rowH);
  s.text([m.y.low], 0, rowH, gutter - pad, rowH);
  s.text([m.x.low], gutter, 2 * rowH + 2 * G, colW, leading, { align: 'center' });
  s.text([m.x.high], gutter + colW, 2 * rowH + 2 * G, colW, leading, { align: 'center' });
  s.text([m.x.label], gutter, 2 * rowH + 2 * G + leading, 2 * colW, leading, { align: 'right', color: INK.quiet });
  s.H = 2 * rowH + foot;
  return s;
};

// A closed circuit: the top row runs left to right, the bottom row comes back, and every arrow is horizontal or vertical.
LAYOUT.loop = (m, W, H, px) => {
  const s = scene(W, px), { leading } = s, pad = up(px / 2);
  const n = m.nodes.length, cols = Math.ceil(n / 2), back = n - cols;
  const least = up(px * 3, 2 * G);
  const nodeW = Math.max(up(px * 6, 2 * G), Math.min(up(widest(m.nodes.map((nd) => nd.label), px) + 2 * pad, 2 * G), up(px * 14, 2 * G), down((s.W - (cols - 1) * least) / cols, 2 * G)));
  const rows = m.nodes.map((nd) => fit(nd.label, px, nodeW - 2 * pad, '節點'));
  const gapX = Math.max(least, Math.min(up(px * 8, 2 * G), down((s.W - cols * nodeW) / (cols - 1), 2 * G)));
  const width = cols * nodeW + (cols - 1) * gapX;
  if (width > s.W) throw new Error(`循環圖有 ${n} 個節點，圖區放不下：${TIGHT}`);
  const center = m.center ? fit(m.center, px, (cols === 2 ? gapX : nodeW) - 2 * pad, '循環名稱') : [];
  const nodeH = up(Math.max(...rows.map((r) => r.length)) * leading + px, 2 * G);
  let band = up(Math.max(px * 3, center.length * leading + 2 * px), 2 * G);
  if (H !== null && H !== undefined) {
    if (2 * nodeH + band > H) throw new Error(`循環圖圖區放不下：${TIGHT}`);
    band = Math.max(band, Math.min(down(H - 2 * nodeH, 2 * G), up(px * 9, 2 * G)));
  }
  s.H = 2 * nodeH + band;
  const x0 = 0;
  // Column of each node: the top row fills left to right, the bottom row comes back from the last column to the first.
  const col = (i) => (i < cols ? i : back === 1 ? cols - 1 : Math.round((cols - 1) * (1 - (i - cols) / (back - 1))));
  const at = (i) => ({ x: x0 + col(i) * (nodeW + gapX), y: i < cols ? 0 : nodeH + band });
  m.nodes.forEach((nd, i) => {
    const a = at(i), b = at((i + 1) % n), midA = a.x + nodeW / 2, midB = b.x + nodeW / 2;
    if (a.y === b.y) s.link(a.x < b.x ? [[a.x + nodeW, a.y + nodeH / 2], [b.x, b.y + nodeH / 2]] : [[a.x, a.y + nodeH / 2], [b.x + nodeW, b.y + nodeH / 2]]);
    else if (midA === midB) s.link(a.y < b.y ? [[midA, nodeH], [midA, b.y]] : [[midA, a.y], [midA, nodeH]]);
    // The one bottom node of a three-node loop sits under the last column: leave it sideways, then turn up into the first.
    else s.link([[a.x, a.y + nodeH / 2], [midB, a.y + nodeH / 2], [midB, nodeH]]);
    s.box(a.x, a.y, nodeW, nodeH, { focus: nd.focus });
    s.text(rows[i], a.x + pad, a.y, nodeW - 2 * pad, nodeH, { align: 'center', bold: nd.focus });
  });
  if (center.length) {
    const cw = cols === 2 ? gapX : nodeW;
    s.text(center, x0 + (width - cw) / 2 + pad, nodeH, cw - 2 * pad, band, { align: 'center', color: INK.quiet });
  }
  return s;
};

// What rests on what: the first layer is drawn on top, and each layer's parts share its row.
LAYOUT.layers = (m, W, H, px) => {
  const s = scene(W, px), { leading } = s, pad = up(px / 2), gap = 2 * G;
  const n = m.layers.length;
  const gutter = up(Math.min(s.W * 0.24, widest(m.layers.map((l) => l.label), px) + 2 * pad));
  const labels = m.layers.map((l) => fit(l.label, px, gutter - pad, '層'));
  const region = s.W - gutter;
  const parts = m.layers.map((l) => {
    const w = down((region - (l.items.length - 1) * gap) / l.items.length);
    return l.items.map((it, k) => {
      const last = k === l.items.length - 1, x = gutter + k * (w + gap);
      const width = last ? s.W - x : w;
      return { x, w: width, rows: fit(it, px, width - 2 * pad, '層內的項目') };
    });
  });
  const tallest = Math.max(...labels.map((r) => r.length), ...parts.flat().map((p) => p.rows.length));
  const natural = up(tallest * leading + px, 2 * G), least = tallest * leading + 2 * G;
  let layerH = natural;
  if (H !== null && H !== undefined) layerH = Math.min(down((H - (n - 1) * gap) / n, 2 * G), up(px * 6, 2 * G));
  if (layerH < least) throw new Error(`層級圖有 ${n} 層，圖區放不下：${TIGHT}`);
  m.layers.forEach((l, i) => {
    const y = i * (layerH + gap);
    s.text(labels[i], 0, y, gutter - pad, layerH, { color: l.focus ? INK.focus : INK.text, bold: l.focus });
    for (const p of parts[i]) {
      s.box(p.x, y, p.w, layerH);
      s.text(p.rows, p.x + pad, y, p.w - 2 * pad, layerH, { align: 'center' });
    }
  });
  s.H = n * layerH + (n - 1) * gap;
  return s;
};

// Where a label's ink falls inside its box.
function extent(it, s) {
  const w = widest(it.rows, s.px), h = it.rows.length * s.leading;
  const x0 = it.align === 'center' ? it.x + (it.w - w) / 2 : it.align === 'right' ? it.x + it.w - w : it.x;
  const y0 = it.valign === 'top' ? it.y : it.y + (it.h - h) / 2;
  return { x0, x1: x0 + w, y0, y1: y0 + h, str: it.rows.join('') };
}
const overlap = (a, b, slack) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > slack && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > slack;

// Every scene is checked before it is painted: on the grid, inside the area, nothing cut, nothing on top of anything else.
export function sceneDefects(s) {
  const out = [], off = (v) => Math.abs(v / G - Math.round(v / G)) > 1e-6;
  const solids = s.items.filter((it) => it.t === 'box' && it.solid).map((it) => ({ x0: it.x, x1: it.x + it.w, y0: it.y, y1: it.y + it.h }));
  const texts = s.items.filter((it) => it.t === 'text').map((it) => ({ it, e: extent(it, s) }));
  for (const it of s.items) {
    const pts = it.t === 'link' ? it.points : [[it.x, it.y], [it.x + it.w, it.y + it.h]];
    if (pts.flat().some(off)) out.push(`離格：${it.t} ${JSON.stringify(pts)}`);
    if (pts.some(([x, y]) => x < 0 || y < 0 || x > s.W || y > s.H)) out.push(`超出圖區：${it.t} ${JSON.stringify(pts)}`);
    if (it.t === 'link' && it.points.some(([x, y], i) => i && x !== it.points[i - 1][0] && y !== it.points[i - 1][1])) out.push(`斜線：${JSON.stringify(pts)}`);
  }
  for (const { it, e } of texts) {
    if (e.x1 - e.x0 > it.w + 0.5 || e.y1 - e.y0 > it.h + 0.5) out.push(`文字被截斷：「${e.str}」`);
  }
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) if (overlap(solids[i], solids[j], 0)) out.push('方塊重疊');
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (overlap(texts[i].e, texts[j].e, 0)) out.push(`文字重疊：「${texts[i].e.str}」和「${texts[j].e.str}」`);
  for (const it of s.items) {
    if (it.t !== 'link') continue;
    for (let i = 1; i < it.points.length; i++) {
      const [ax, ay] = it.points[i - 1], [bx, by] = it.points[i];
      const seg = { x0: Math.min(ax, bx) - it.width / 2, x1: Math.max(ax, bx) + it.width / 2, y0: Math.min(ay, by) - it.width / 2, y1: Math.max(ay, by) + it.width / 2 };
      if (solids.some((b) => overlap(seg, b, it.width / 2 + 0.5))) out.push(`連線穿過方塊：${JSON.stringify(it.points)}`);
      const hit = texts.find(({ e }) => overlap(seg, e, it.width / 2 + 0.5));
      if (hit) out.push(`連線穿過文字：「${hit.e.str}」`);
    }
  }
  return out;
}

// height null: as tall as the content needs (reports); otherwise the scene must fit the given area.
export function diagramScene(model, width, height, px) {
  const s = LAYOUT[model.kind](model, width, height, px);
  if (height !== null && height !== undefined && s.H > height) throw new Error(`圖解需要 ${s.H}px 高，圖區只有 ${Math.floor(height)}px：${TIGHT}`);
  const defects = sceneDefects(s);
  if (defects.length) throw new Error(`圖解版面檢查未過（${defects[0]}）：${TIGHT}`);
  return s;
}

// The largest of the given type sizes at which the diagram fits its area; the error is the smallest size's.
export function diagramFit(model, width, height, sizes) {
  let error;
  for (const px of sizes) {
    try { return diagramScene(model, width, height, px); } catch (e) { error = e; }
  }
  throw error;
}

// Every string a diagram shows, for checking against the manuscript.
export function diagramLabels(m) {
  return {
    swimlane: () => [...m.owners, ...m.steps.map((st) => st.label)],
    tree: () => m.nodes.map((nd) => nd.label),
    stages: () => [...m.stages, ...m.rows.flatMap((r) => [r.label, ...r.cells])],
    quadrant: () => [...['x', 'y'].flatMap((k) => [m[k].label, m[k].low, m[k].high]), ...m.cells.flatMap((c) => [c.label, ...c.items])],
    loop: () => [...m.nodes.map((nd) => nd.label), ...(m.center ? [m.center] : [])],
    layers: () => m.layers.flatMap((l) => [l.label, ...l.items]),
  }[m.kind]().filter(Boolean);
}
