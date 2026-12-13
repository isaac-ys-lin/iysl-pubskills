# Blueprint 設計層

Blueprint 的視覺規格。預設層採黑版（key plate）做法：版面結構像黑白印刷的編輯版面，封面、章節與頁標題用全球藍（`color.cover` `#000066`、`color.title` `#000099`），小標與內文用墨色；另有一個專色（spot colour），像蓋章一樣一頁最多蓋兩處；圖表需要分辨類別時，才用四個類別色。B′ 深藍與 clay 保留為選用設計層範例；顏色、字級、邊界、線寬與斜線填色都由設計層提供。

- `tokens.json`：預設設計層（`name: "work"`，3.0 版）。六階具名灰階、一個專色、√2 字級階梯、三種線寬與 4 px 格線，見下方〈預設層：黑版加一個專色〉。
- `tokens.blue.json`：B′ 深藍設計層範例，並非原全球藍。
- `tokens.clay.json`：clay 配色範例，不是預設。這兩層沒有灰階、字級階梯與預算設定，輸出維持原樣。
- `read.json`：閱讀版（`mode: "read"`）疊在設計層上的覆寫。blue／clay 整份採用：字級、上下邊界（含標題到 `lede` 的 `ledeGap`、columns 正文到 `takeaway` 的 `takeawayGap`）、證據圖寬與容量（含points 點數、panels 註行數）。預設層有自己的字級階梯，閱讀版字級與邊界改讀 `tokens.json` 的 `read` 區塊，`read.json` 只提供證據圖寬與容量。現場與閱讀版都以精確行距（pt）排字，PowerPoint 的行高與版型估算一致；行高實值見 [spec.md](spec.md)。
- 設計層可選的 `screen.type` 區塊：HTML 的 CSS px 字級，`body`、`small`、`sub`、`title`、`display` 分別控制正文、小字、小標題、節標題與封面標題。預設層、clay／blue 都明填 16／14／18／28／52 px，與簡報 `type`、閱讀版字級、列印 `print.type` 分開。舊自訂設計層未填的欄位，維持原本對應簡報字級除以 2 的換算（`small` 對應 `type.label.px`）；填齊即可獨立控制。報告 SVG 圖表採獨立預設，見下方全交付索引。
- 設計層的 `print` 區塊：報告列印的紙色（`paper`）、邊界（mm；`indent`、`gutter` 是 22／14 mm 線內側的正文內距）與字級（pt），由 `scripts/theme-css.js` 輸出成 `--cp-print-*` 變數；缺少時用預設值。
- `spec.md`：頁面格線、字級、線寬、刻度、來源列、標註規則、資料顯示、版型與 PowerPoint 輸出對應；色碼描述預設層。

調整用色後，依[逐頁稽核](../evals/README.md#逐頁稽核)核對各角色用色與去色後的層級。

## 預設層：黑版加一個專色

版面的層級交給字級、留白和六階灰，專色只留給「這一頁最該看的地方」。這樣印成黑白、投影偏色或讀者有色覺差異時，層級都還在；專色出現得少，才有蓋章的效果。類別色只出現在圖表裡、只用來分辨類別。

**灰階**（`color.ladder`）：六階都有名字，結構與資料共用同一把尺。

| 名稱 | 色碼 | 主要用途 |
| --- | --- | --- |
| ink 墨 | `#1A1A1A` | 正文、小標、表頭線、多處強調時的資料（`color.emphasis`） |
| charcoal 炭 | `#3F3F3F` | 類別第二階、有序色階 |
| graphite 石墨 | `#696969` | 次要文字、沒有焦點時的資料（`color.mark`）、預估斜線 |
| silver 銀 | `#959595` | 軸線、刻度、退到背景的資料（`color.gray`） |
| mist 霧 | `#C4C4C4` | 格線、名為「其他」的類別 |
| wash 淡底 | `#F5F5F5` | 強調列、焦點欄與卡片的底 |

相鄰兩階在 OKLab 明度上差約 0.15（等距是這一層的選擇，檢查只要求相鄰兩階至少差 0.06），每一階上面都放得了對比至少 4.5:1 的標籤。只有六階而不是七階，是因為明度 0.58 附近的中灰配白字或墨字都到不了 4.5:1，放了也不能標字。大標（`cover`、`title`）、專色、類別色相與變好／變差以外的每個顏色角色，都必須是灰階的某一階或紙白；`node scripts/check-design.js` 會擋下其他灰。

**專色**（`color.focus` `#28317B`）：一頁最多 2 處（`budget.focusPerPage`），逐頁計算。建檔時 `scripts/pptx.js` 對超出的頁發警告，驗收時 `evals/check.mjs` 直接不通過。一張圖只強調一個標記時用專色；同時強調好幾個（如 `pareto` 的關鍵少數、`tornado` 的高情境）改用墨色 `color.emphasis`，否則一張圖就把整頁的額度用完。證據頁的圖已有焦點時，右欄的結論數字改用墨色，讓這一頁只有一個章。

**資料色**：單一系列用石墨，有先後或強弱用五階 `color.ordered`（霧到墨），都不帶色相。需要分辨類別的圖（比例、組成、多條折線）取 `color.categorical` 四色，依序是青 #04696C、粉紫 #D09FE2、綠 #4B905B、深藍 #28317B；名為「其他」的類別用霧 `color.other`，比例圖超過四類時由作者自己合併、不自動併入。深藍和專色同色，所以排在最後：整份簡報的類別依出現先後取色，到第四個類別才用到它，這時藍色代表類別，不是結論。青和綠色相接近（ΔE 14.5），順序把兩者隔開，相鄰兩色的色差都過一般門檻 15，但一張圖有三類以上時兩者仍會同時出現；粉紫在白底上對比只有 2.16，細線尤其淡。這兩處都要靠直接標籤或圖例分辨。整份要印成黑白的圖，在圖表 JSON 加 `"palette": "ink"`，改取灰階四階 `color.series`（墨、炭、石墨、銀）加直接標籤；`"hue"` 是預設值。變好／變差的綠、紅（`color.better`／`color.worse`）是訊號，照舊保留。

**字級**（`type.scale`）：√2 階梯，相鄰兩級差 1.41 倍。現場版 24·34·48·68·96 px（12·17·24·34·48 pt），閱讀版 20·28·40·56·80 px（10·14·20·28·40 pt，`read.type`）；一頁最多 4 種字級（`budget.sizesPerPage`）。級距夠大，層級就能靠大小和留白表達：封面、章節與一句話頁都是一般字重（`type.display.bold` 等為 `false`），一句話頁只有 `focus` 那一段是粗體加專色。這也避開新細明體沒有粗體、PowerPoint 會硬加粗的問題。

**線寬**（`stroke`）：只有三種，hair 1 px、line 2 px、strong 4 px。**格線**（`slide.gridPx`）：4 px，建檔時每個圖形的邊都對齊到格線上。不用圓角、陰影與漸層。

**預算**（`budget`）：除了專色與字級，還有圖解標籤最多 2 行（`labelLines`）與六種概念圖解的容量（`diagram`）。圖解預算是硬上限，超出就報錯並提示怎麼拆；規則與容量見[圖表選單](../references/charts.md#概念圖解)。沒有 `budget.diagram` 的設計層（blue、clay）畫不了五種新圖解，泳道圖維持原來的畫法。

自畫圖也受同一套約束：預設層上，自畫 SVG 用了色票外的顏色、漸層、陰影或濾鏡會讓建檔失敗；確實要保留原圖配色時才加 `"palette": "source"`，見[自畫圖](../references/charts.md#自畫圖)。

## 全交付字級索引

先依交付用途選此表，再讀對應流程。數值是正式預設；實際預覽用來找套用回歸，不需再請使用者核准這組字級。自訂模板或使用者明確指定值優先，保留未授權修改的內容。

| 交付／用途 | 預設與單位 | preset 來源與套用方式 |
| --- | --- | --- |
| PPTX 現場 `present` | 封面與關鍵數字 48、章節／一句話／結論數字 34、頁標題 24、次標題／正文／雙格標題 17、圖表／表格／標籤／來源／註腳／頁碼 12 pt | 自動生成：生效設計層的 `type`；設計 px ÷ 2 = PPTX pt。預設層只有這五級，一頁最多用 4 級，最小 12 pt。blue／clay 維持各自的字級（頁標題 28、正文 20、圖表 16、標籤 12 pt）。 |
| PPTX 閱讀 `read` | 封面與關鍵數字 40、章節／一句話／結論數字 28、頁標題 20、次標題／正文／比較格 14、圖表／表格／標籤／來源／註腳／頁碼 10 pt | 自動生成：預設層讀 `tokens.json` 的 `read.type`，字級以設計 px 儲存，同樣除以 2。blue／clay 讀 `read.json`（頁標題 22、正文 14、圖表與標籤 12、來源 10 pt）。 |
| 螢幕 HTML | 正文 16、小字／來源 14、副標 18、節標題 28、封面 32–52 CSS px；圖表標籤 24 viewBox units | 自動生成：設計層 `screen.type`、報告圖表獨立預設與響應式 CSS。SVG 數字是內部座標單位，實際字級隨容器／viewBox 比例變動；不隨 present 圖表字級放大。 |
| HTML → print／PDF | 正文 12 pt、行距 18 pt；來源／圖說／小字 10 pt；節標題 24、副標／圖表標題 14、封面 30、摘要建議句 16 pt；圖表標籤與刻度均 24 viewBox units | 自動生成：設計層 `print.type`、`scripts/theme-css.js` 與報告 SVG 預設。A4 標準圖寬 146 mm、viewBox 寬約 980 時，24 units 約 10 pt；寬圖或其他尺寸另算。正文、表頭與小字使用列印 pt，不沿用螢幕 CSS px。 |
| 既有 PPTX | 依用途選上述 present／read pt 預設 | Agent 在副本上修改授權指定目標，保留內容與原生可編輯性；擷取快取不作全文重建模型。 |
| 既有 Word | 指定圖表 labels 10 pt、source／caption 9 pt；明確授權文字字級套版且無原模板時：封面 24、H1 16、H2 13、H3／方框標題 11 bold、正文 11、表格 10 pt | Agent 操作預設，沿用原模板優先；僅修改授權指定圖表／圖片或文字範圍，不新增 DOCX 全文生成器。 |
| 既有 Excel | 指定原生圖表 labels 10 pt、source 9 pt；明確授權工作表字級套版且無原模板時：工作表標題 16、節標題 12、表頭 10 bold、儲存格 10、註記 9 pt | Agent 操作預設；只改授權指定目標，保留公式、資料連結與工作表，不新增 XLSX 生成器。 |
| 既有 HTML | 螢幕與列印分別採上述 HTML／print 預設 | Agent 只套用授權容器／圖表／文字範圍，保留語意內容、表格與錨點。 |
| 獨立 SVG／PNG | 未指定使用場景時，以現場圖表 labels 12 pt 為名義基線；在 144 units/in 的設計尺度相當於 24 viewBox units | 沿用 `scripts/svg.js`／`scripts/png.js`，字級讀生效設計層的 `type.chart`。預設畫布為 1144 × 669 units，名義約 7.94 × 4.65 in；加框／來源列後依實際 viewBox 與輸出尺寸重算。PNG 像素不自帶固定 pt，交付需記錄像素尺寸與預定實體尺寸。嵌入 Word／Excel／報告時依最終寬度重算為該媒介目標字級。 |

### 來源與尺寸換算

預設層的簡報字級不引用外部規範，由自己的 √2 階梯決定：相鄰兩級差得夠多，讀者不必靠粗體或顏色就分得出標題、正文與註解。blue／clay 沿用早期的現場正文／圖表 20／16 pt，當時參考 [BCG 2018 Format Guide 第 26–27 頁的第三方轉載](https://www.scribd.com/document/895431699/Format-Guide)所載 Key Message／Detail 基線；`read.json` 原本也用該基線的 12／10 pt，2026-11 因讀者多在螢幕上看、整頁縮小後太小，改為 14／12 pt，來源 10 pt。這不是三家顧問公司的共同現行規範。A4 報告正文 12 pt、來源與頁尾 10 pt，對齊國發會《政府文書格式參考規範》（105 年 4 月修正）一般資訊 12 點字、頁尾 10 點字，也是臺灣學位論文的常見正文字級，行距 1.5 倍。繁中來源與註腳、HTML、Office 與獨立圖檔等其餘數值均為 Blueprint 的媒介設計選擇。

PPTX pt 是原尺寸的名義字級。縮印後實際 pt = 名義 pt × 實際列印寬度 ÷ 原投影片寬度；13.333 in 投影片配滿 A4 橫式寬 297 mm 約為 0.88 倍，因此預設層閱讀版的正文 14 pt、圖表與來源 10 pt 約成 12.3／8.8 pt，印表機邊界可能再縮小。這與直接生成 A4 報告的 12／10 pt 是不同路徑。

SVG 實際 pt = `font-size` viewBox units × 最終寬度（in）× 72 ÷ viewBox 寬度。先決定最終容器尺寸，再重算文字；不能把 SVG／PNG 縮放後仍稱固定 pt。預覽檢查換行、遮擋與來源，不用逐頁縮字、刪原稿數字或限制來消除警告；先修版型、合理重排或拆頁。

### 舊自訂設計層

未填的 `screen.type` 欄位維持舊換算：對應 `type` 的 `px / 2`，`small` 對應 `type.label.px`；填齊螢幕欄位才與簡報字級獨立。缺少 `print` 時由內建列印預設補足。舊圖表設定缺少專用 chart 欄位時沿用一般 label fallback；不要把自訂層 fallback 說成所有輸出都會強制升級。內建 preset 的跨媒介隔離與舊層相容性分開核對。

沒有 `color.ladder` 的設計層不套用黑版規則：類別照舊用 `color.categorical`，多處強調照舊用焦點色，沒有專色與字級預算，自畫圖用了色票外的顏色最多只警告、不擋建檔。要把自訂層改成黑版做法，從 `tokens.json` 的副本改起，不要只補一個 `ladder`。

表頭線色由選用的 `color.tableRule` 決定，未填時沿用 `color.focus`，讓舊自訂層維持原先的焦點色。要指定正文色作表頭線時，將 `color.text` 的色碼填入 `color.tableRule`（預設層就是這樣設定）。

從 skill 根目錄執行；`BLUEPRINT_TOKENS` 可指定另一份設計層，相對路徑從目前工作目錄解析：

```sh
node scripts/pptx.js examples/story.json out/story.pptx
BLUEPRINT_TOKENS=design/tokens.blue.json node scripts/pptx.js examples/story.json out/story-blue.pptx
node scripts/check-design.js
node scripts/check-design.js design/tokens.blue.json
npm test
```

`node scripts/check-design.js [tokens.json]` 省略檔案時檢查目前生效的設計層；明確指定檔案則只檢查該檔。每一層都檢查文字對比、標籤可讀性、焦點與類別的色差、色盲模擬，以及有序配色的明暗與色相。預設層另外檢查四件事（前兩項與 APCA 在設計層有 `color.ladder` 時啟用，字級階梯在有 `type.scale` 時啟用）：

- 灰階本身：3 到 7 階、每階無彩（OKLab 彩度不超過 0.015）、明度由深到淺、相鄰兩階至少差 0.06（分得開就好，不要求等距）、每階配白字或墨字至少 4.5:1。
- 中性角色都在灰階上：`cover`、`title`、`focus`、`categorical`、`better`、`worse` 以外的顏色角色只能是某一階或紙白；專色的彩度要大於 0.05，和灰階一眼分得開。
- 字級階梯：`type` 與 `read.type` 有 `scale` 時，每個字級都要落在 `base × ratio^k` 上（容許 1 px）、不小於 `minimum`，整份最多 6 階。
- APCA 明度對比（Lc）：`colorChecks.apca` 列出的角色在紙面與淡底上都要達到門檻（預設層為正文、標題與封面 90、次要文字 60、專色 75）。算式內建在 `scripts/check-design.js`，不需額外套件；加 `--apca` 會另外印出各角色的 Lc。

設計層寫 `colorChecks.neutralInk: true` 時，另外要求正文、次要文字、標題、封面、無焦點資料和表格線的 OKLab 彩度不超過 0.015；預設層的大標用全球藍，沒有開這一項。警告會列出需要直接標值或表格的情況；有失敗時結束碼為 1，通過為 0。`npm test` 檢查預設層及選用設計層；程式檢查不代表實際畫面已驗收，改設計層後建好的簡報另用[逐頁稽核](../evals/README.md#逐頁稽核)核對。

範例資料都是虛構的「河港市共享單車」。

預設 `font.display` 為 `Cambria`、`PMingLiU`、`Songti TC`，用於封面與章節標題；PowerPoint 展示文字用 Cambria／PMingLiU，HTML 可回退 Songti TC。其餘 PowerPoint 文字仍由 `font.slide` 決定（微軟正黑體）。預設 `color.sectionPaper` 與 `color.closePaper` 使用白底，舊層只有 `cover` 時維持深底章節；未設定的選用層維持既有深底封面與淡底章節。
