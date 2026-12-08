import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BRAND, ENV } from './brand.js';

// Read decks (story.json "mode": "read") lay design/read.json over the active design layer: smaller type, tighter top and bottom margins, a narrower evidence chart
// so the reading note gets a wider column, and wider capacity.
// Modules read sizes at import, so the mode is fixed per process; scripts/main.js reruns a CLI under the story's mode.
const mode = process.env[`${ENV}_MODE`] || 'present';
if (!['present', 'read'].includes(mode)) throw new Error(`${ENV}_MODE 只能是 present 或 read，收到 ${mode}`);
export const MODE = mode;

// Report print page: margins in mm (indent and gutter are the body padding inside the 22 / 14 mm @page lines), type in pt.
// paper: what a printed page is set on. White unless the layer says otherwise; the print dialog swaps in the layer's paper on request.
const PRINT = { paper: '#fff', margin: { top: 12, right: 14, bottom: 15, left: 22, indent: 28, gutter: 11 },
  type: { body: 12, leading: 18, heading: 24, sub: 14, small: 10, cover: 30, summary: 16 } };

// Which settings does the code actually read? With <BRAND>_TOKENS_TRACE=file every leaf a process reads is appended to that
// file when it exits; tests/tokens-live.test.js runs the builders this way and fails on a setting nothing reads.
const TRACE = process.env[`${ENV}_TOKENS_TRACE`];
const read = new Set();
if (TRACE) process.on('exit', () => appendFileSync(TRACE, [...read].join('\n') + '\n'));
function traced(value, path) {
  if (value === null || typeof value !== 'object') return value;
  return new Proxy(value, { get(target, key) {
    const child = target[key];
    if (typeof key !== 'string' || !Object.hasOwn(target, key)) return child;
    const at = Array.isArray(target) ? path : path ? `${path}.${key}` : key;
    if (child === null || typeof child !== 'object') read.add(at);
    return traced(child, at);
  } });
}

// Explicit and environment paths follow cwd; the default follows this module.
export function loadTokens(path) {
  const tokens = load(path);
  return TRACE ? traced(tokens, '') : tokens;
}

function load(path = process.env[`${ENV}_TOKENS`] || fileURLToPath(new URL('../design/tokens.json', import.meta.url))) {
  let tokens;
  try {
    tokens = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`無法載入 ${BRAND} 設計層 ${path}：${error instanceof SyntaxError ? 'JSON 格式錯誤' : '檔案無法讀取'}`, { cause: error });
  }
  tokens.print = { paper: tokens.print?.paper ?? PRINT.paper, margin: { ...PRINT.margin, ...tokens.print?.margin }, type: { ...PRINT.type, ...tokens.print?.type } };
  if (MODE !== 'read') return tokens;
  const read = JSON.parse(readFileSync(new URL('../design/read.json', import.meta.url), 'utf8'));
  // A layer with its own type ladder states its read sizes and margins under "read"; they win over the shared read.json,
  // which every other layer keeps using unchanged.
  const own = tokens.read ?? {};
  // Type changes px only; each size keeps the layer's other settings. Read-only sizes (chart, source) take label's.
  const type = { ...tokens.type };
  for (const [key, px] of Object.entries({ ...read.type, ...own.type })) type[key] = typeof px !== 'number' || typeof tokens.type[key] === 'number' ? px : { ...(tokens.type[key] ?? tokens.type.label), px };
  return { ...tokens, type, margin: { ...tokens.margin, ...read.margin, ...own.margin }, chartArea: { ...tokens.chartArea, ...read.chartArea }, capacity: read.capacity };
}
