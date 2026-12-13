# 把 Blueprint 改成你的

**外觀**（顏色、字型、字級、間距、線寬）從[設計層](../design/README.md)改起。**內容流程、版型、圖種**還要調整 [SKILL.md](../SKILL.md)、[references/](../references/layouts.md) 與 `scripts/`，並更新相關測試。PowerPoint 一般文字由設計層的 `font.slide` 決定（預設微軟正黑體），預設層的封面與章節標題另用 `font.display`（Cambria／PMingLiU，HTML 後備 Songti TC）；字寬估算以正黑體校準，換字型後要看預覽確認換行。

`scripts/` 與 `evals/` 的 `check.mjs`、`check-report.mjs`、`numbers.mjs` 是引擎，可以和其他品牌的同型 skill 逐字共用：品牌名稱只寫在 `package.json` 的 `brand`（它決定 `<BRAND>_TOKENS`、`<BRAND>_MODE`、`<BRAND>_CHROME` 環境變數與報告樣式區塊的 id），外觀差異只寫在設計層，例如表頭線的 `color.tableRule`。fork 成自己的品牌時引擎不必改，`npm test` 會擋下寫進引擎的品牌名稱；測試、文件與 HTML 範本仍寫著舊名稱（例如 `BLUEPRINT_TOKENS`、`<style id="blueprint-theme">`），要一起換，可用 `grep -rlE 'BLUEPRINT_|blueprint-theme' .` 列出這些檔案。維護兩個品牌時，改完一邊用 `node scripts/sync-engine.js check <另一個 skill 資料夾>` 列出不同的檔案，`copy` 把這邊的引擎複製過去，再到那邊跑 `npm test`。

## 五個步驟

| 步驟 | 可以怎麼問 AI | 要拿到什麼才往下走 | Blueprint 對應 |
| --- | --- | --- | --- |
| 選參考與用途 | 這份參考哪些做法適合我的觀眾和用途？把保留與改動分開說明。 | 借用什麼、改什麼及理由。 | 填 [design/brief.md](../design/brief.md) 的參考、用途、取捨。 |
| 把要求說具體 | 這張圖要表達重點、順序，還是類別？依目的提出用色，說明各色職務。 | 看得懂的樣張與說得清楚的選擇。 | 改 `design/tokens.json` 的副本；圖種見 [references/charts.md](../references/charts.md)。 |
| 看成品與差距 | 把輸出轉成圖片和參考並排，先改最影響閱讀的一處給我比。 | 實際頁面與修改前後；分別檢查圖表和整份簡報。 | `node scripts/pptx.js examples/story.json out/mine.pptx`；可用 `node scripts/preview.js out/mine.pptx out/preview`。 |
| 整理成 skill | 哪些決定留在指引、哪些是設計設定、哪些要寫成程式或範本？ | AI 找得到指引，程式讀得到設定。 | `SKILL.md`、`references/`、`design/tokens.json`、`scripts/`。 |
| 驗證與保存 | 用 0、缺值、極小值重現問題；修好後保留測試，再用新稿看完整輸出。 | 錯誤能重現、測試通過、成品看過。 | `node scripts/check-design.js design/tokens.json`、`node evals/check.mjs examples/story.json evals/fixtures/example-script.md`、`node evals/page-audit.mjs out/mine.pptx --tokens out/mine.json --check`、`npm test`。 |

## 只換外觀：從副本走一次

以下從 Blueprint 根目錄執行。先複製設計層；把你的參考與需求填進 [design/brief.md](../design/brief.md)，請 AI 依副本的完整結構修改顏色、字級、線寬與適用字型，保留未改欄位。

預設層是「黑版加一個專色」：灰階、專色、字級階梯與線寬彼此綁在一起，由 `check-design.js` 檢查。最省事的改法是只換專色 `color.focus`，或整組調整灰階 `color.ladder` 再把引用它的角色一起換；只改其中一個灰或一個字級，多半會被擋下來。規則與理由見[設計層說明](../design/README.md)。

```sh
mkdir -p out
cp design/tokens.json out/mine.json
node scripts/check-design.js out/mine.json
node scripts/pptx.js examples/story.json out/original.pptx
BLUEPRINT_TOKENS=out/mine.json node scripts/pptx.js examples/story.json out/mine.pptx
```

檢查若有「失敗」，先修好再建檔；「警告」要看是否需直接標值或改用表格。建檔後執行 `node evals/page-audit.mjs out/mine.pptx --tokens out/mine.json --check`，確認每一頁仍守住格線、字級種類、線寬與用色；它以黑版的規則判定，從 blue／clay 改出來的設計層不適用，見[逐頁稽核](../evals/README.md#逐頁稽核)。有 PowerPoint，或裝了 LibreOffice，且有 `pdftoppm`、`ffmpeg` 時，分別執行 `node scripts/preview.js out/original.pptx out/preview-original` 與 `node scripts/preview.js out/mine.pptx out/preview-mine`。用同一份 `examples/story.json` 的兩版逐頁並排，檢查改色後的可讀性。沒有兩種簡報程式時，可先看 SVG 圖表，整頁仍待預覽。

報告也用同一設計層；由 `report.json` 重建時，樣式與圖表會一起換色：

```sh
BLUEPRINT_TOKENS=out/mine.json node scripts/report.js examples/report.json out/mine-report.html
node evals/check-report.mjs out/mine-report.html evals/fixtures/explain-script.md
```

用瀏覽器看報告。手工組成的 HTML 報告用 `BLUEPRINT_TOKENS=out/mine.json node scripts/theme-css.js 報告.html` 只換樣式；其中由 `scripts/svg.js` 產生的 SVG，要用同一份圖表 JSON 重產。

### 依媒介調整字級

現場簡報由設計層 `type` 控制（設計 px，2 px = 1 pt）；閱讀版在預設層由同一個檔的 `read.type` 控制，blue／clay 與沒有 `read` 區塊的自訂層則由 `design/read.json` 覆寫；HTML 螢幕由可選的 `screen.type` 控制（CSS px）；PDF 列印由 `print.type` 控制（pt）。色彩與字型家族繼續共用。設計層有 `type.scale` 時，`type` 與 `read.type` 的每個字級都要落在它的階梯上，要改就整組換 `scale`。預設層與 clay／blue 的螢幕設定如下：

```json
"screen": { "type": { "body": 16, "small": 14, "sub": 18, "title": 28, "display": 52 } }
```

把這個區塊放進舊自訂設計層後，調整簡報字級就不會連帶改變 HTML 正文與標題。沒有填的螢幕欄位仍用舊換算法：對應 `type` 的 `px / 2`，其中 `small` 對應 `label`。報告 SVG 採獨立字級預設；viewBox units 須按最終容器換算，詳見全交付索引。

正式預設、Office 指定目標的操作指引、圖檔名義尺寸與縮放公式統一見[全交付字級索引](../design/README.md#全交付字級索引)。這組預設已採用；修改自訂層時，用既有 `BLUEPRINT_TOKENS` 選副本。閱讀版的字級另外設定（預設層在 `read.type`，其餘在 `design/read.json`），單改 `type` 的正文不會改變閱讀版。

以相同原稿與文件規格重產，核對警告、溢出、換行與分頁差異。保留原稿數字與限制，放不下先修版型、重排或拆頁。實看現場觀看距離、閱讀版 A4 縮印、HTML 窄螢幕、PDF 原尺寸的小字與來源；記錄名義字級、最終尺寸與實際縮放。XML／CSS 核對只證明設定，不能證明實際可讀性。

### 故意做壞，再修好

[測試案例](../tests/fixtures/tokens.focus-gray.json)以 clay 範例為基底，只把其 `color.focus` 改成與 `color.gray` 相同；它不是目前的預設層。複製它，執行 `node scripts/check-design.js out/focus-gray.json`：

```sh
cp tests/fixtures/tokens.focus-gray.json out/focus-gray.json
node scripts/check-design.js out/focus-gray.json
```

實際失敗訊息：

```text
失敗：color.focus #8F8D86 與 gray #8F8D86 在正常色覺下色差 ΔE 0.00（門檻 ≥ 15）：拉開 focus 與 gray 的亮度或色相，讓重點可辨識
Blueprint 設計層 focus-gray-test v1.1：未通過 48 項檢查，4 項失敗、2 項警告。
```

把 `out/focus-gray.json` 的 `color.focus` 改回 `#C2553A`，再執行 `node scripts/check-design.js out/focus-gray.json`。實際結果是 `Blueprint 設計層 focus-gray-test v1.1：通過 48 項檢查，0 項失敗、2 項警告。`；兩項是該 clay 範例的類別色警告。這示範的是檢查門檻，最後仍要看頁面是否符合用途。

## 守住資料判斷

| 判斷 | 程式與測試 |
| --- | --- |
| 0 是觀察值 | `scripts/core.js` 的 `formatValue`、`prepare`；`tests/core.test.js`、`tests/charts.test.js`。 |
| 缺值要揭露 | `scripts/core.js` 的圖表模型、`scripts/pptx.js` 的 `sourceRow`；`tests/null-behavior.test.js`。 |
| 增減好壞依指標判定 | `scripts/core.js` 的 `delta`；`tests/core.test.js`、`tests/charts.test.js`。 |
| 沒內容的版面格可省略，缺少的資料不能藏 | `scripts/pptx.js` 的 `emptyCell`、`sourceRow`；`tests/layouts-phase2.test.js`、`tests/null-behavior.test.js`。 |
| 類別先分得開：放得下的類別各拿一階（預設層是四個類別色，`"palette": "ink"` 改用灰階加直接標籤），比例圖超出時預設層報錯要作者自己合併，blue／clay 才自動併入「其他」 | `scripts/core.js` 的 `categoryColors`、`borrowedNotice`、`KINDS.share`；`tests/core.test.js`、`tests/charts.test.js`、`tests/contrib.test.js`。 |
| 每頁有來源列 | `scripts/pptx.js` 的 `sourceRow`、`evals/check.mjs`；`tests/evals.test.js`。 |
| 專色一頁最多 2 處 | `scripts/pptx.js` 的 `pageFocusSlots`、`scripts/core.js` 的 `focusSlots`、`evals/check.mjs`；`tests/diagram.test.js`。 |
| 圖解超過上限或標籤放不下就報錯，不縮字 | `scripts/core.js` 的概念圖解驗證、`scripts/diagram.js`；`tests/diagram.test.js`。 |

要改這些判斷，先寫新用途與預期結果，再一起改規則和測試；不要為了讓檢查通過而刪測試。

## 新增圖種

選單缺少能直接畫出主張的圖時，依序補齊這些接點，缺一處就會在建檔或驗收時報錯：

1. `scripts/core.js`：`KINDS.<kind>` 驗證輸入、產生模型與 `axis`；用到類別色時加進 `documentCategories`。
2. `scripts/svg.js`：`DRAW.<kind>` 畫圖；列數決定高度時加進 `reportHeight`。
3. `scripts/report.js`：報告「查看資料」表的 `data.<kind>`。
4. `scripts/pptx.js`：把 kind 加進 `CHART_KINDS`（非原生圖會以 SVG 加 PNG 後備放進簡報）。
5. `examples/<kind>.json`、`references/charts.md` 的圖種段落與總數，以及 `tests/` 的模型、繪圖、缺值與報告資料表測試。
6. `evals/coverage.mjs` 的 `KIND_ORDER`：加在最後，涵蓋樣本才會有這種圖，逐頁稽核也才量得到它。

圖上會用專色時，模型裡被強調的項目要帶 `focus: true`（或整數的 `focus` 索引），引擎才數得到這張圖用了幾處專色，頁面額度才算得準。新增沒有數字的概念圖解則走另一條路：驗證寫在 `scripts/core.js` 的概念圖解區塊（`KINDS.<kind>`），版面寫在 `scripts/diagram.js` 並把 kind 加進 `DIAGRAMS`，上限寫在設計層的 `budget.diagram.<kind>`，報告資料表同樣補 `data.<kind>`。簡報的圖種清單、SVG 繪製與驗收器「沒有數字的原稿也能用」的名單都從 `DIAGRAMS` 展開，不必另外登記。

完成後執行 `npm test`，並用 `node scripts/svg.js examples/<kind>.json out/<kind>.svg` 加 `node scripts/png.js` 看一次實圖。
