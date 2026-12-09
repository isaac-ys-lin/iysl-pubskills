// Draft pictures of a deck without PowerPoint: read the .pptx, redraw each slide as SVG, rasterize with resvg.
// node evals/draft-render.mjs deck.pptx outdir [--scale 0.5]
// It reads only the file, so decks built by any version are drawn by the same hand and can be compared pixel for pixel.
// Shapes, text and SVG pictures are drawn; a native chart or table is an empty frame, so audits build their stories with
// "native": false on every chart. Line breaks are estimated, not PowerPoint's: use scripts/preview.js for the real look.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { Resvg } from '@resvg/resvg-js';
import { textWidth } from '../scripts/core.js';
import { pingFang } from '../scripts/png.js';

const EMU = 6350;
const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/;
const WORD = /[A-Za-z0-9.,%+\-/&'’]/, NO_START = /[，。、；：！？）」』】〉》％%,.;:!?)\]]/u, NO_END = /[（「『【〈《(\[]/u;
const OFFICE = '/Applications/Microsoft PowerPoint.app/Contents/Resources/DFonts/';
const FONTS = ['MSJH.ttf', 'MSJHBD.ttf', 'Cambria.ttc', 'Cambriab.ttf', 'mingliu.ttc', 'arial.ttf', 'arialbd.ttf'].map((f) => OFFICE + f).filter((f) => existsSync(f));
const esc = (s) => String(s).replace(/&(?!amp;|lt;|gt;|quot;|apos;|#)/g, '&amp;').replace(/</g, '&lt;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (s, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(s)?.[1];
const n = (v) => Math.round(v * 100) / 100;

function frame(xml) {
  const m = /<(?:a|p):xfrm([^>]*)>\s*<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(-?\d+)" cy="(-?\d+)"\/>/.exec(xml);
  if (!m) return null;
  return { x: m[2] / EMU, y: m[3] / EMU, w: m[4] / EMU, h: m[5] / EMU, flipV: /flipV="1"/.test(m[1]), flipH: /flipH="1"/.test(m[1]) };
}
const solid = (xml) => /<a:solidFill>\s*<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(xml ?? '')?.[1];

function drawText(body, f) {
  const bodyPr = /<a:bodyPr[^>]*>/.exec(body)?.[0] ?? '';
  const anchor = attr(bodyPr, 'anchor') ?? 't', noWrap = attr(bodyPr, 'wrap') === 'none';
  const rows = [];
  for (const para of body.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)) {
    const pPr = /<a:pPr[^>]*>[\s\S]*?<\/a:pPr>|<a:pPr[^>]*\/>/.exec(para[1])?.[0] ?? '';
    const align = attr(pPr, 'algn') ?? 'l', pitchPt = /<a:spcPts val="(\d+)"/.exec(pPr)?.[1];
    const bullet = /<a:buChar/.test(pPr), indent = bullet ? Number(attr(pPr, 'marL') ?? 0) / EMU : 0;
    const glyphs = [];
    for (const part of para[1].matchAll(/<a:r>\s*<a:rPr([^>]*?)(?:\/>|>([\s\S]*?)<\/a:rPr>)\s*<a:t>([\s\S]*?)<\/a:t>\s*<\/a:r>|<a:br\b[^>]*\/?>/g)) {
      if (part[0].startsWith('<a:br')) { glyphs.push({ br: true }); continue; }
      const style = { px: Number(attr(part[1], 'sz') ?? 1800) / 50, bold: attr(part[1], 'b') === '1', color: solid(part[2]) ?? '000000',
        font: [/<a:latin typeface="([^"]*)"/.exec(part[2] ?? '')?.[1], /<a:ea typeface="([^"]*)"/.exec(part[2] ?? '')?.[1]].filter(Boolean).filter((v, i, all) => all.indexOf(v) === i) };
      for (const ch of unesc(part[3])) glyphs.push(ch === '\n' ? { br: true } : { ch, style });
    }
    if (!glyphs.some((g) => g.ch)) continue;
    const width = f.w - indent;
    let line = [], used = 0;
    const lines = [];
    // As PowerPoint breaks East Asian text: a Latin word or number stays whole, closing punctuation never starts a
    // line and opening punctuation never ends one.
    const units = [];
    for (const g of glyphs) {
      const last = units.at(-1)?.at(-1);
      const joined = !g.br && last?.ch !== undefined
        && ((WORD.test(g.ch) && WORD.test(last.ch)) || NO_START.test(g.ch) || NO_END.test(last.ch));
      if (joined) units.at(-1).push(g); else units.push([g]);
    }
    for (const unit of units) {
      if (unit[0].br) { lines.push(line); line = []; used = 0; continue; }
      const sized = unit.map((g) => ({ ...g, w: textWidth(g.ch, g.style.px) * (g.style.bold ? 1.04 : 1) }));
      const w = sized.reduce((sum, g) => sum + g.w, 0);
      if (!noWrap && line.length && used + w > width + 0.5) { lines.push(line); line = []; used = 0; }
      line.push(...sized); used += w;
    }
    lines.push(line);
    lines.forEach((l, i) => {
      const size = Math.max(...l.map((g) => g.style.px), 0) || glyphs.find((g) => g.style)?.style.px;
      rows.push({ glyphs: l, align, indent, bullet: bullet && i === 0, pitch: pitchPt ? (pitchPt / 100) * 2 : size * 1.2, size });
    });
  }
  const total = rows.reduce((sum, r) => sum + r.pitch, 0);
  let y = anchor === 'ctr' ? f.y + (f.h - total) / 2 : anchor === 'b' ? f.y + f.h - total : f.y;
  const out = [];
  for (const row of rows) {
    const anchorAt = row.align === 'ctr' ? ['middle', f.x + row.indent + (f.w - row.indent) / 2] : row.align === 'r' ? ['end', f.x + f.w] : ['start', f.x + row.indent];
    const baseline = y + row.pitch / 2 + row.size * 0.36;
    if (row.bullet && row.glyphs[0]) out.push(`<text x="${n(f.x)}" y="${n(baseline)}" font-size="${row.size}" fill="#${row.glyphs[0].style.color}">•</text>`);
    // One <text> per line, one <tspan> per stretch that shares a style and a script: the renderer sets the advances, and
    // each stretch names a single face because resvg does not walk a family list.
    const spans = [];
    for (const g of row.glyphs) {
      const face = (CJK.test(g.ch) ? g.style.font.at(-1) : g.style.font[0]) ?? '';
      const last = spans.at(-1);
      if (last && last.style === g.style && last.face === face) last.text += g.ch;
      else spans.push({ style: g.style, face, text: g.ch });
    }
    out.push(`<text x="${n(anchorAt[1])}" y="${n(baseline)}" text-anchor="${anchorAt[0]}" xml:space="preserve">${spans.map((sp) => `<tspan font-size="${sp.style.px}" fill="#${sp.style.color}"${sp.style.bold ? ' font-weight="700"' : ''}${sp.face ? ` font-family="${sp.face}"` : ''}>${esc(sp.text)}</tspan>`).join('')}</text>`);
    y += row.pitch;
  }
  return out.join('');
}

function drawShape(xml) {
  const f = frame(xml);
  if (!f) return '';
  const spPr = /<p:spPr>[\s\S]*?<\/p:spPr>/.exec(xml)?.[0] ?? '';
  const ln = /<a:ln\b[^>]*>[\s\S]*?<\/a:ln>/.exec(spPr)?.[0];
  const fill = /<a:noFill\/>/.test(spPr.replace(ln ?? '', '')) ? null : solid(spPr.replace(ln ?? '', ''));
  const stroke = ln && !/<a:noFill\/>/.test(ln) ? solid(ln) : null, width = ln ? Number(attr(ln, 'w') ?? 9525) / EMU : 0;
  const prst = attr(/<a:prstGeom[^>]*>/.exec(spPr)?.[0] ?? '', 'prst') ?? 'rect';
  const paint = `fill="${fill ? `#${fill}` : 'none'}"${stroke ? ` stroke="#${stroke}" stroke-width="${n(width)}"` : ''}`;
  let out = '';
  if (prst === 'line') {
    const [x1, x2] = f.flipH ? [f.x + f.w, f.x] : [f.x, f.x + f.w], [y1, y2] = f.flipV ? [f.y + f.h, f.y] : [f.y, f.y + f.h];
    if (stroke) {
      out += `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="#${stroke}" stroke-width="${n(width)}"/>`;
      if (/<a:tailEnd type="triangle"/.test(ln)) {
        const a = Math.atan2(y2 - y1, x2 - x1), s = Math.max(8, width * 4);
        const tip = (d, t) => `${n(x2 - s * Math.cos(a) + t * s * 0.5 * Math.sin(a) * d)},${n(y2 - s * Math.sin(a) - t * s * 0.5 * Math.cos(a) * d)}`;
        out += `<polygon points="${n(x2)},${n(y2)} ${tip(1, 1)} ${tip(-1, 1)}" fill="#${stroke}"/>`;
      }
    }
  } else if (prst === 'ellipse') out += `<ellipse cx="${n(f.x + f.w / 2)}" cy="${n(f.y + f.h / 2)}" rx="${n(f.w / 2)}" ry="${n(f.h / 2)}" ${paint}/>`;
  else if (prst === 'chevron' || prst === 'homePlate') {
    const d = Math.min(f.h / 2, f.w / 3), notch = prst === 'chevron' ? d : 0;
    out += `<polygon points="${n(f.x)},${n(f.y)} ${n(f.x + f.w - d)},${n(f.y)} ${n(f.x + f.w)},${n(f.y + f.h / 2)} ${n(f.x + f.w - d)},${n(f.y + f.h)} ${n(f.x)},${n(f.y + f.h)} ${n(f.x + notch)},${n(f.y + f.h / 2)}" ${paint}/>`;
  } else if (fill || stroke) out += `<rect x="${n(f.x)}" y="${n(f.y)}" width="${n(f.w)}" height="${n(f.h)}" ${paint}/>`;
  const body = /<p:txBody>[\s\S]*?<\/p:txBody>/.exec(xml)?.[0];
  return out + (body ? drawText(body, f) : '');
}

async function drawPicture(xml, rels, zip) {
  const f = frame(xml);
  const ids = [...xml.matchAll(/r:embed="(rId\d+)"/g)].map((m) => m[1]);
  const targets = ids.map((id) => new RegExp(`Id="${id}"[^>]*Target="\\.\\./(media/[^"]+)"|Target="\\.\\./(media/[^"]+)"[^>]*Id="${id}"`).exec(rels)).map((m) => m && (m[1] ?? m[2])).filter(Boolean);
  const svg = targets.find((t) => t.endsWith('.svg')), other = targets.find((t) => !t.endsWith('.svg'));
  if (svg) {
    const src = await zip.file(`ppt/${svg}`).async('string');
    const root = /<svg\b[^>]*>/.exec(src)[0], inner = src.slice(src.indexOf(root) + root.length, src.lastIndexOf('</svg>'));
    const w = Number(attr(root, 'width')), h = Number(attr(root, 'height')), font = attr(root, 'font-family');
    return `<svg x="${n(f.x)}" y="${n(f.y)}" width="${n(f.w)}" height="${n(f.h)}" viewBox="${attr(root, 'viewBox') ?? `0 0 ${w} ${h}`}" preserveAspectRatio="none"${font ? ` font-family="${font}"` : ''}>${inner}</svg>`;
  }
  if (other) {
    const data = await zip.file(`ppt/${other}`).async('base64');
    return `<image x="${n(f.x)}" y="${n(f.y)}" width="${n(f.w)}" height="${n(f.h)}" preserveAspectRatio="none" href="data:image/${other.split('.').pop()};base64,${data}"/>`;
  }
  return '';
}

// plate: 'structure' leaves out pictures and native charts, 'charts' draws only the pictures; evals/ink-plates.mjs measures each apart.
export async function slideSvgs(file, { plate = 'all' } = {}) {
  const zip = await JSZip.loadAsync(readFileSync(file));
  const size = /<p:sldSz cx="(\d+)" cy="(\d+)"/.exec(await zip.file('ppt/presentation.xml').async('string'));
  const W = size[1] / EMU, H = size[2] / EMU;
  const count = Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p)).length;
  const pages = [];
  for (let i = 1; i <= count; i++) {
    const xml = await zip.file(`ppt/slides/slide${i}.xml`).async('string');
    const rels = (await zip.file(`ppt/slides/_rels/slide${i}.xml.rels`)?.async('string')) ?? '';
    const bg = /<p:bg>[\s\S]*?srgbClr val="([0-9A-Fa-f]{6})"/.exec(xml)?.[1] ?? 'FFFFFF';
    let body = `<rect width="${W}" height="${H}" fill="#${bg}"/>`, native = 0;
    for (const m of xml.matchAll(/<p:(sp|pic|cxnSp|graphicFrame)>[\s\S]*?<\/p:\1>/g)) {
      if (m[1] === 'pic') { if (plate !== 'structure') body += await drawPicture(m[0], rels, zip); }
      else if (plate === 'charts') continue;
      else if (m[1] === 'graphicFrame') { const f = frame(m[0]); native++; if (f) body += `<rect x="${n(f.x)}" y="${n(f.y)}" width="${n(f.w)}" height="${n(f.h)}" fill="none" stroke="#C4C4C4" stroke-dasharray="8 8"/>`; }
      else body += drawShape(m[0]);
    }
    pages.push({ n: i, native, width: W, height: H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Microsoft JhengHei'">${body}</svg>` });
  }
  return pages;
}

export function rasterize(svg, scale = 0.5) {
  const fontFiles = [pingFang(), ...FONTS].filter(Boolean);
  return new Resvg(svg, { font: { loadSystemFonts: true, fontFiles, defaultFontFamily: 'Microsoft JhengHei' }, fitTo: { mode: 'zoom', value: scale } }).render();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), at = args.indexOf('--scale');
  const scale = at < 0 ? 0.5 : Number(args.splice(at, 2)[1]);
  const [deck, out] = args;
  if (!deck || !out) { console.error('用法：node evals/draft-render.mjs deck.pptx outdir [--scale 0.5]'); process.exit(1); }
  mkdirSync(out, { recursive: true });
  const pages = await slideSvgs(deck);
  for (const page of pages) writeFileSync(join(out, `page-${String(page.n).padStart(2, '0')}.png`), rasterize(page.svg, scale).asPng());
  const native = pages.filter((p) => p.native).map((p) => p.n);
  console.log(`${pages.length} 頁：${out}${native.length ? `（第 ${native.join('、')} 頁有原生圖表，只畫外框）` : ''}`);
}
