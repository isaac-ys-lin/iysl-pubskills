import { pathToFileURL } from 'node:url';
import { contrast, textOn } from './core.js';
import { loadTokens } from './tokens.js';
import { BRAND } from './brand.js';

// 公開數學資料；檢查流程自行實作，沒有引入外部驗證器。
// WCAG：https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
// OKLab：https://bottosson.github.io/posts/oklab/
// Machado 2009，嚴重度 1.0：https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
const MACHADO = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
const VISION = { protan: '紅色盲（protan）', deutan: '綠色盲（deutan）', tritan: '藍色盲（tritan）' };
const HEX = /^#[0-9a-f]{6}$/i;
const multiply = (matrix, vector) => matrix.map((row) => row.reduce((sum, value, i) => sum + value * vector[i], 0));

export function simulateRgb(hex, vision) {
  if (!HEX.test(hex)) throw new Error(`色碼 ${hex} 格式不符：請使用 #RRGGBB`);
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  if (!vision) return rgb;
  if (!Object.hasOwn(MACHADO, vision)) throw new Error(`不認得的色盲類型：${vision}`);
  // 矩陣作用在線性 RGB；裁切顯示色域後直接轉 OKLab，避免再次套用 gamma。
  return multiply(MACHADO[vision], rgb).map((v) => Math.max(0, Math.min(1, v)));
}

export function oklab(hex, vision) {
  const cones = multiply([
    [0.4122214708, 0.5363325363, 0.0514459929],
    [0.2119034982, 0.6806995451, 0.1073969566],
    [0.0883024619, 0.2817188376, 0.6299787005],
  ], simulateRgb(hex, vision)).map(Math.cbrt);
  return multiply([
    [0.2104542553, 0.7936177850, -0.0040720468],
    [1.9779984951, -2.4285922050, 0.4505937099],
    [0.0259040371, 0.7827717662, -0.8086757660],
  ], cones);
}

export function deltaE(first, second, vision) {
  const a = oklab(first, vision), b = oklab(second, vision);
  return Math.hypot(...a.map((v, i) => v - b[i])) * 100;
}

// 取包住所有色相的最短圓弧；359° 與 1° 相差 2°，無彩色不具有色相。
export function hueSpread(labs) {
  const hues = labs.filter(([, a, b]) => Math.hypot(a, b) > 1e-4)
    .map(([, a, b]) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360).sort((a, b) => a - b);
  if (hues.length < 2) return 0;
  const gaps = hues.map((hue, i) => (i === hues.length - 1 ? hues[0] + 360 : hues[i + 1]) - hue);
  return 360 - Math.max(...gaps);
}

// APCA lightness contrast (Lc), constants from APCA-W3 0.1.9: https://github.com/Myndex/apca-w3
export function apca(text, background) {
  const y = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.4);
    const lum = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
    return lum > 0.022 ? lum : lum + (0.022 - lum) ** 1.414;
  };
  const txt = y(text), bg = y(background);
  if (Math.abs(bg - txt) < 0.0005) return 0;
  if (bg > txt) { const c = (bg ** 0.56 - txt ** 0.57) * 1.14; return c < 0.1 ? 0 : (c - 0.027) * 100; }
  const c = (bg ** 0.65 - txt ** 0.62) * 1.14;
  return c > -0.1 ? 0 : (c + 0.027) * 100;
}

// Roles that may carry hue on a key-plate layer: the spot color, the category hues and the two signals.
const CHROMATIC_ROLES = new Set(['focus', 'categorical', 'better', 'worse']);
const NEUTRAL = 0.015;

export function checkDesign(design) {
  const failures = [], warnings = [];
  let checks = 0;
  const failFormat = (token, actual, expected, advice) => {
    checks++;
    failures.push(`${token} 格式不符，收到 ${JSON.stringify(actual) ?? '未提供'}（要求 ${expected}）：${advice}`);
  };
  const validHex = (token, value) => {
    if (typeof value !== 'string' || !HEX.test(value)) failFormat(token, value, '#RRGGBB', '填入完整六位十六進位色碼');
  };
  const c = design?.color;
  for (const key of ['text', 'textSecondary', 'better', 'worse', 'unchanged', 'dark', 'tint', 'focus', 'gray', 'other']) {
    validHex(`color.${key}`, c?.[key]);
  }
  // Optional extended work-palette tokens; legacy layers omit them and fall back to focus / tint.
  for (const key of ['mark', 'closePaper', 'focusPaper', 'title', 'cover']) {
    if (c?.[key] !== undefined) validHex(`color.${key}`, c[key]);
  }
  if (c?.tableRule !== undefined) validHex('color.tableRule', c.tableRule);
  if (c?.surfaceWarm !== undefined) validHex('color.surfaceWarm', c.surfaceWarm);
  if (c?.accentWarm !== undefined) validHex('color.accentWarm', c.accentWarm);
  if (c?.sectionPaper !== undefined) validHex('color.sectionPaper', c.sectionPaper);
  for (const [key, min] of [['onDark', 2], ['categorical', 1], ['ordered', 2]]) {
    const values = c?.[key];
    if (!Array.isArray(values) || values.length < min) failFormat(`color.${key}`, values, `至少 ${min} 個色碼`, '補足色階，不能用空色階產生圖表');
    if (Array.isArray(values)) values.forEach((value, i) => validHex(`color.${key}[${i}]`, value));
  }
  if (!design?.textOnFill || typeof design.textOnFill !== 'object' || Array.isArray(design.textOnFill)) {
    failFormat('textOnFill', design?.textOnFill, '字色對應填色陣列的物件', '用 {} 啟用自動判斷，或填入字色與色塊對照');
  } else {
    for (const [ink, fills] of Object.entries(design.textOnFill)) {
      validHex('textOnFill 字色', ink);
      if (!Array.isArray(fills)) failFormat(`textOnFill[${ink}]`, fills, '色碼陣列', '將填色放入陣列');
      else fills.forEach((fill, i) => validHex(`textOnFill[${ink}][${i}]`, fill));
    }
  }
  if (failures.length) return { failures, warnings, checks };

  const minimum = (label, measured, threshold, advice, warning = false, digits = 2) => {
    checks++;
    if (!Number.isFinite(measured) || measured < threshold) {
      (warning ? warnings : failures).push(`${label} ${measured.toFixed(digits)}（門檻 ≥ ${threshold}）：${advice}`);
    }
  };
  const referenceMinimum = (key, label, measured, standard) => {
    const limit = design.colorChecks?.[key] ?? standard;
    if (!Number.isFinite(limit) || limit <= 0 || limit > standard) {
      failFormat(`colorChecks.${key}`, limit, `大於 0 且不超過 ${standard}`, '省略以沿用標準門檻');
      return;
    }
    const advice = '保留來源色時，需搭配直接標註與數值';
    minimum(label, measured, limit, advice);
    if (measured >= limit && measured < standard) warnings.push(`${label} ${measured.toFixed(2)} 低於一般門檻 ${standard}：${advice}`);
  };
  // A layer that states a type scale keeps every size on it (base × ratio^k, within a pixel) and none below its minimum,
  // in the presentation sizes and in its own read sizes.
  for (const [where, type] of [['type', design.type], ['read.type', design.read?.type]]) {
    if (!type?.scale) continue;
    const { base, ratio } = type.scale;
    if (!(base > 0) || !(ratio > 1)) { failFormat(`${where}.scale`, type.scale, '{ base > 0, ratio > 1 }', '填入最小字級與相鄰兩階的比例'); continue; }
    const rungs = new Set();
    for (const [role, value] of Object.entries(type)) {
      const px = typeof value === 'number' ? value : value?.px;
      if (role === 'scale' || typeof px !== 'number') continue;
      checks += 2;
      const step = Math.round(Math.log(px / base) / Math.log(ratio));
      if (Math.abs(px - base * ratio ** step) > 1) failures.push(`${where}.${role} ${px}px 不在字級階梯上（${base} × ${ratio}^k）：改用階梯上最接近的一階。`);
      else rungs.add(step);
      if (px < (type.minimum ?? base)) failures.push(`${where}.${role} ${px}px 小於最小字級 ${type.minimum ?? base}px。`);
    }
    checks++;
    if (rungs.size > 6) failures.push(`${where} 用了 ${rungs.size} 階字級（上限 6 階）：合併相近的角色。`);
  }
  if (c.ladder) {
    // The ladder is the layer's whole neutral vocabulary: named steps, neutral, evenly spaced in OKLab lightness,
    // each one usable under a label. Every role outside the chromatic ones must be a step of it, or paper.
    const steps = Object.entries(c.ladder);
    checks++;
    if (steps.length < 3 || steps.length > 7) failures.push(`color.ladder 有 ${steps.length} 階（要求 3–7 階）：灰階是有名字的少數幾階，不是連續色帶。`);
    steps.forEach(([name, value]) => validHex(`color.ladder.${name}`, value));
    if (failures.length) return { failures, warnings, checks };
    const light = steps.map(([, value]) => oklab(value));
    const gaps = light.slice(1).map((lab, i) => lab[0] - light[i][0]), mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    steps.forEach(([name, value], i) => {
      checks += 2;
      const chroma = Math.hypot(light[i][1], light[i][2]);
      if (chroma > NEUTRAL) failures.push(`color.ladder.${name} ${value} 的 OKLab 彩度 ${chroma.toFixed(3)} 超過 ${NEUTRAL}：灰階不帶色相。`);
      const label = Math.max(contrast(value, c.onDark[0]), contrast(value, c.text));
      if (label < 4.5) failures.push(`color.ladder.${name} ${value} 上的標籤對比最高 ${label.toFixed(2)}（門檻 ≥ 4.5）：這一階放不了字，調整明度或拿掉。`);
      if (!i) return;
      checks++;
      if (gaps[i - 1] <= 0) failures.push(`color.ladder.${name} 沒有比前一階亮：灰階由深到淺排列。`);
      else if (Math.abs(gaps[i - 1] - mean) > 0.005) failures.push(`color.ladder ${steps[i - 1][0]} → ${name} 的 OKLab 明度差 ${gaps[i - 1].toFixed(4)}，偏離平均 ${mean.toFixed(4)} 超過 0.005：各階要等距。`);
    });
    const onLadder = new Set([...steps.map(([, value]) => value.toLowerCase()), c.onDark[0].toLowerCase()]);
    for (const [role, value] of Object.entries(c)) {
      if (role === 'ladder' || CHROMATIC_ROLES.has(role)) continue;
      for (const [i, color] of [value].flat().entries()) {
        checks++;
        if (typeof color !== 'string' || !onLadder.has(color.toLowerCase())) {
          failures.push(`color.${role}${Array.isArray(value) ? `[${i}]` : ''} ${color} 不在灰階上：結構與資料的中性色只能取 color.ladder 的某一階或紙白。`);
        }
      }
    }
    checks++;
    const [, fa, fb] = oklab(c.focus);
    if (Math.hypot(fa, fb) <= 0.05) failures.push(`color.focus ${c.focus} 幾乎沒有彩度：專色要和灰階一眼分得開。`);
    // Category hues are quieter than the spot color and never read as it or as a better / worse signal:
    // OKLab chroma 0.05–0.10, hue at least 40° from each of the three.
    const hueOf = ([, a, b]) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    c.categorical.forEach((value, i) => {
      const lab = oklab(value), chroma = Math.hypot(lab[1], lab[2]);
      checks++;
      if (chroma < 0.05 || chroma > 0.1) failures.push(`color.categorical[${i}] ${value} 的 OKLab 彩度 ${chroma.toFixed(3)} 不在 0.05–0.10：類別色要看得出是彩色，又比專色安靜。`);
      for (const role of ['focus', 'better', 'worse']) {
        checks++;
        const turn = Math.abs(hueOf(lab) - hueOf(oklab(c[role]))), gap = Math.min(turn, 360 - turn);
        if (gap < 40) failures.push(`color.categorical[${i}] ${value} 的色相離 color.${role} ${c[role]} 只有 ${gap.toFixed(0)}°（門檻 ≥ 40°）：類別色不能被看成專色或增減訊號。`);
      }
    });
    // APCA Lc on paper and on the wash tint, where the layer states thresholds: body text reads at a glance, the rest at 24 px and up.
    for (const [role, limit] of Object.entries(design.colorChecks?.apca ?? {})) {
      if (!c[role] || !Number.isFinite(limit)) { failFormat(`colorChecks.apca.${role}`, limit, '既有顏色角色與 Lc 門檻數字', '改成 text、textSecondary 或 focus 等角色'); continue; }
      for (const [name, surface] of [['紙面', c.onDark[0]], ['tint', c.tint]]) {
        minimum(`color.${role} ${c[role]} 在${name}的 APCA Lc`, Math.abs(apca(c[role], surface)), limit, '加深這個角色，或換到灰階上更深的一階', false, 1);
      }
    }
  }
  if (design.colorChecks?.neutralInk) {
    for (const role of ['text', 'textSecondary', 'title', 'cover', 'mark', 'tableRule']) {
      if (!c[role]) continue;
      const [, a, b] = oklab(c[role]);
      const chroma = Math.hypot(a, b);
      checks++;
      if (chroma > .015) failures.push(`color.${role} 的 OKLab 彩度 ${chroma.toFixed(3)} 超過 0.015，請使用中性墨色。`);
    }
  }
  const background = c.onDark[0];
  for (const key of ['text', 'textSecondary', 'better', 'worse', 'unchanged']) {
    minimum(`color.${key} ${c[key]} 在底色 onDark[0] ${background} 上對比`, contrast(c[key], background), 4.5, '拉開文字與底色的亮度差');
  }
  c.onDark.slice(0, 2).forEach((ink, i) => minimum(`color.onDark[${i}] ${ink} 在 dark ${c.dark} 上對比`, contrast(ink, c.dark), 4.5, '提高字色亮度，或壓低 dark 的亮度'));
  minimum(`color.text ${c.text} 在 tint ${c.tint} 上對比`, contrast(c.text, c.tint), 4.5, '拉開正文與 tint 的亮度差');
  for (const key of ['title', 'cover', 'mark']) {
    if (c[key]) minimum(`color.${key} 在紙面對比`, contrast(c[key], background), 4.5, '調整墨色明度');
  }
  for (const surface of ['focusPaper', 'closePaper']) {
    if (!c[surface]) continue;
    const roles = surface === 'closePaper' ? [c.title ? 'title' : 'text', 'textSecondary'] : ['text', 'focus', 'textSecondary'];
    for (const key of roles) minimum(`color.${key} 在 ${surface} 上對比`, contrast(c[key], c[surface]), 4.5, '拉開文字與底色的亮度差');
  }
  if (c.surfaceWarm) {
    for (const key of ['text', 'textSecondary', 'focus']) {
      minimum(`color.${key} ${c[key]} 在 surfaceWarm ${c.surfaceWarm} 上對比`, contrast(c[key], c.surfaceWarm), 4.5, `拉開 ${key} 與 surfaceWarm 的亮度差`);
    }
  }
  if (c.sectionPaper) {
    const secTitle = c.cover ?? c.title;
    minimum(`章節標題 ${secTitle} 在 sectionPaper ${c.sectionPaper} 上對比`, contrast(secTitle, c.sectionPaper), 4.5, '拉開章節標題與 sectionPaper 的亮度差');
    minimum(`color.textSecondary ${c.textSecondary} 在 sectionPaper ${c.sectionPaper} 上對比`, contrast(c.textSecondary, c.sectionPaper), 4.5, '拉開次要文字與 sectionPaper 的亮度差');
  }

  const fills = [['focus', c.focus], ...c.categorical.map((v, i) => [`categorical[${i}]`, v]), ...c.ordered.map((v, i) => [`ordered[${i}]`, v]), ...(c.series ?? []).map((v, i) => [`series[${i}]`, v]), ['other', c.other], ['tint', c.tint]];
  for (const [key, fill] of fills) {
    const ink = textOn(fill, design);
    minimum(`color.${key} ${fill} 的標籤字色 ${ink} 對比`, contrast(fill, ink), 4.5, '調整 textOnFill 的字色；必要時拉開填色與文字的亮度差');
  }
  for (const [key, fill] of [['focus', c.focus], ...c.categorical.map((v, i) => [`categorical[${i}]`, v])]) {
    minimum(`color.${key} ${fill} 與底色 ${background} 對比`, contrast(fill, background), 3, '需要直接標值或表格；也可加深標記顏色', true);
  }
  referenceMinimum('orderedLightestContrast', `color.ordered[0] ${c.ordered[0]} 與底色 ${background} 對比`, contrast(c.ordered[0], background), 2);

  for (let i = 0; i < c.categorical.length - 1; i++) {
    const first = c.categorical[i], second = c.categorical[i + 1];
    const pair = `color.categorical[${i}] ${first} 與 categorical[${i + 1}] ${second}`;
    referenceMinimum('categoricalAdjacentDeltaE', `${pair} 在正常色覺下色差 ΔE`, deltaE(first, second), 15);
    for (const [vision, label] of Object.entries(VISION)) {
      const distance = deltaE(first, second, vision);
      minimum(`${pair} 在${label}下色差 ΔE`, distance, 6, '把其中一色的亮度拉開，或換色相');
      if (distance >= 6 && distance < 8) warnings.push(`${pair} 在${label}下色差 ΔE ${distance.toFixed(2)}（警告區間 6～8，建議 ≥ 8）：需要直接標值；也可拉開亮度或換色相`);
    }
  }
  const focusPair = `color.focus ${c.focus} 與 gray ${c.gray}`;
  minimum(`${focusPair} 在正常色覺下色差 ΔE`, deltaE(c.focus, c.gray), 15, '拉開 focus 與 gray 的亮度或色相，讓重點可辨識');
  for (const [vision, label] of Object.entries(VISION)) {
    minimum(`${focusPair} 在${label}下色差 ΔE`, deltaE(c.focus, c.gray, vision), 8, '拉開 focus 與 gray 的亮度，讓重點可辨識');
  }
  const ordered = c.ordered.map((color) => oklab(color));
  for (let i = 0; i < ordered.length - 1; i++) {
    minimum(`color.ordered[${i}] ${c.ordered[i]} → ordered[${i + 1}] ${c.ordered[i + 1]} 的 OKLab 亮度下降量`, ordered[i][0] - ordered[i + 1][0], 0.06, '由淺到深排列，並拉開相鄰亮度至少 0.06', false, 4);
  }
  const spread = hueSpread(ordered);
  checks++;
  if (spread > 20) failures.push(`color.ordered ${c.ordered.join('、')} 的色相分散 ${spread.toFixed(2)}°（門檻 ≤ 20°）：將各階色相靠攏，以亮度表達順序`);
  return { failures, warnings, checks };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    const design = loadTokens(args.find(arg => arg !== '--apca'));
    const { failures, warnings, checks } = checkDesign(design);
    if (args.includes('--apca') && !failures.length) {
      for (const role of ['title', 'text', 'textSecondary', 'focus']) {
        const ink = design.color[role];
        if (ink) console.log(`APCA ${role} / paper: Lc ${apca(ink, design.color.onDark[0]).toFixed(1)}`);
      }
    }
    warnings.forEach((message) => console.log(`警告：${message}`));
    failures.forEach((message) => console.error(`失敗：${message}`));
    console.log(`${BRAND} 設計層 ${design.name ?? '未命名'}${design.version ? ` v${design.version}` : ''}：${failures.length ? '未通過' : '通過'} ${checks} 項檢查，${failures.length} 項失敗、${warnings.length} 項警告。`);
    process.exitCode = failures.length ? 1 : 0;
  } catch (error) {
    console.error(`${BRAND} 設計層檢查失敗：${error.message}`);
    process.exitCode = 1;
  }
}
