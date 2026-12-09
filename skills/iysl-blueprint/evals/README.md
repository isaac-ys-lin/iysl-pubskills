# Blueprint：自動驗收指令

交付前用這裡的指令核對：簡報用 `check.mjs` 對原稿、建檔後用 `page-audit.mjs` [逐頁稽核](#逐頁稽核)，報告用 `check-report.mjs`。通過只代表下面列出的項目，其餘仍要看預覽。改設計層或引擎時另見[改設計層或引擎時的驗收](#改設計層或引擎時的驗收)。

從 repo 根目錄執行：

```sh
node evals/check.mjs examples/story.json evals/fixtures/example-script.md
node evals/check.mjs out/story.json script.md
```

check 先用 pptx.js 的 `validateStory` 核對結構，再確認每頁 `claim` 與 `sources.source` 非空。數字掃描涵蓋根層 `title`／`date`，以及每頁 `claim`／`kicker`／`lede`／`note`／`takeaway`／`points`／`footnotes`、`metric.value`／`label`／`unit`、`sources.source`／`unit`／`more`、`visual` 內的所有數值和字串（含 panels 每格的 `title`、`visual` 與 `note`）；因此表格、方案值、標籤與來源列都會核對。正文的註腳記號「(N)」在 N 介於 1 與當頁 `footnotes` 數量之間時視為記號、不當數字；超出註腳數的「(N)」照常核對。panels 的 `split` 是寬度比例，不核對。`sources.period` 多半是日期區間，不做數字比對，交給人工核對。`digits` 與數字 `focus` 索引是控制欄位，不算資料。最後實際呼叫 `build` 在記憶體產生完整 PPTX，不寫入檔案；保存交付檔仍使用 `node scripts/pptx.js out/story.json out/deck.pptx`。

證據頁的[自畫圖](../references/charts.md#自畫圖)（`visual.figure`）核對 SVG 內所有文字的數字（含 `<title>`、`<desc>`），檔名、座標與其他屬性不算；圖上的數字也算當頁可見。原稿沒有數字時仍可放自畫圖。路徑相對於 `story.json`。

警告包含：`claim` 中的數字在當頁實際使用的 `visual`／`metric`／`lede`／`visual.body`／畫面 `note` 找不到（沿用百分比／比例別名、圖表顯示 model 與整份簡報的類別折疊，含漏斗轉換率／流失標籤、數字格與 `scorecard` 座標帶增減）；現場簡報非封面頁 `notes` 空白或只有「計算：／算法：」行（閱讀型不檢查講稿）；文字超出容量或指定欄位末行孤字；標題（含封面）估算超過兩行；**舞台正文稽核／免責語氣提醒**（掃描標題與正文是否滲入「惟仍須…」「僅供內部參考」「不含…等」「`(n=...)`」等口徑免責腔，提示移至 `sources.more`、`footnotes` 或 `notes`）；**視覺節奏與純文字連發提醒**（相鄰兩個內容頁使用完全相同版型，或連續三頁皆為純文字版型時提示交錯圖表、`panels`、`scorecard` 或結構視覺）；**概念圖提醒**（連三頁都是概念頁；或概念頁達 3 頁且超過內容頁的三分之一。概念頁指 `process`、`flow`，以及放了[概念圖解](../references/charts.md#概念圖解)的 `evidence`／`panels`）；**圖解標籤對不回原稿**（概念圖解的每個標籤要能在原稿找到對應文字，列出找不到的標籤；圖解只濃縮原稿，不補寫）；閱讀型簡報另有內容頁填滿低於 70% 與證據頁右欄空白。講稿、來源列及未繪製欄位不代替主視覺佐證。圖表標籤重疊也會警告，位置由引擎算出：SVG 圖（`native: false`，以及 PowerPoint 不支援原生的圖種）任兩段文字明顯重疊、文字超出圖表區、折線峰值標籤壓到線；PowerPoint 原生折線圖的線尾與峰值標籤彼此重疊、壓到線、超出圖表區，或線尾標籤長到繪圖區放不下。原生排行、直條、分組、比例、散佈圖的資料標籤與圖例由 PowerPoint 自己排，引擎算不準，不檢查，仍要看預覽。換行警告列出原始欄位路徑、估算行數與上限；估算沿用字寬並接受 LF／CRLF／CR，實際字型、英文整詞換行與不均勻斷行仍需預覽。

數字支援正負號、小數、科學記號、千分位、全形，以及百分比寫法（例如 `32%`、`32 %`、`百分之32`、`0.32`）。來源寫 `32%` 時，visual 可保留 `32` 百分數或 `0.32` 比例；選哪種仍須配合圖表實際使用的單位。沒有可核對數字的稿不得放量化圖表；純文字 table 與六種概念圖解（`swimlane`、`tree`、`stages`、`quadrant`、`loop`、`layers`）可用。根層 `title`／`date` 的數字須直接在原稿找得到，不採用某一頁的算式；原稿沒日期就省略 `date`。

check 只比對阿拉伯數字。中文數詞（例如「九百」「三成」）不自動核對：先在文字稿的工作副本補上阿拉伯數字並人工核對，畫面上盡量用阿拉伯數字。

原稿沒有直接寫出的合計、差額、占比或成長率，須在**同頁**的 `notes`（字串或字串陣列）或 `sources.more`（字串陣列）放明確算式，例如：

```json
"notes": ["先說明兩項合計；目前資料只涵蓋本期。", "計算：1,200 + 800 = 2,000"]
```

```json
"sources": { "source": "虛構示意資料", "more": ["差額，計算：800 − 1,200 = −400"] }
```

算式以「計算：」或「算法：」起頭，說明文字用分號或換行隔開。驗收器核對每個運算元是否出自原稿，再驗算完整算式結果；運算元、每一步累加和及結果都須為有限數字，溢位即以中文訊息拒絕。結果只能用於當頁的畫面文字與 visual，不能拿另一頁的算式通關。`notes`／`sources.more` 本身不會成為原稿數字來源，只寫「由原稿計算」或把新數字塞進備註不會通過。`sources.more` 的合法算式片段經驗算後可直接顯示，式外文字仍會掃描。接受三種算式：加減（`計算：1,200 + 800 = 2,000`）、占比或倍數（`計算：1,260 / 1,800 = 70%`）、成長率（`計算：(1,200 − 800) / 800 = 50%`）。除法的結果依寫出的小數位數四捨五入比對，例如 800 / 3,000 可寫 `27%` 或 `26.7%`；乘法、單位換算與連鎖推導不在自動驗算範圍。

百分比算式以比例值運算：原稿為 `32%`，運算元寫 `32%`、`32` 或 `0.32` 都按 `0.32` 計算；裸數若同時對到原稿的百分比，亦採比例值。結果只依它實際標示的單位換算，不能再套用原稿百分數別名。因此稿中有 `32%`、`8%` 時，`計算：32% + 8% = 40%`、`計算：32 + 8 = 40%` 可通過；`計算：32 = 3200%` 與 `計算：32% + 8% = 40` 均失敗。

漏斗的轉換率、百分比堆疊的比例若由圖表依原始值自動產生，不必另寫算式；圖表自動產生的差額、刻度與中位數也不要求逐字出現在原稿。若把比例填進 `claim`、`note`、`metric.value` 等畫面文字，而原稿沒有該比例時，在同頁 `notes` 寫占比算式，例如「計算：1,260 / 1,800 = 70%」；只用文字說明分子與分母，不會准許新比例。

成功回傳碼為 `0`；輸入或驗證失敗為 `1`；缺指令參數為 `2`。警告仍可成功，需看圖判斷。有一項例外：任何一頁的專色超過設計層的額度（預設層一頁 2 處）時，建檔只警告，`check.mjs` 直接不通過，並列出該頁用了幾處；要修到額度內，算法見[版型說明](../references/layouts.md#整份簡報與共通欄位)。概念圖解超過數量上限或標籤放不下是建檔錯誤，同樣以 `1` 結束。自動通過的界線是「上述掃描欄位的阿拉伯數字在原稿找得到，或是同頁合法算式的結果，而且可建檔」，不是完整的事實查核：相同數字用錯指標、把日期當成量測值、claim 是否真是一句判斷、畫面文字與數據的語意關係、百分比分母、來源列內容及實際版面都要人工驗收。check 不核對數字屬於哪個指標，也不驗證來源真偽或中文數詞的語意。SVG 圖表預覽不能代替 PowerPoint 逐頁預覽。


## 報告數字驗收

```sh
node evals/check-report.mjs out/report.html script.md out/report.json
```

第三個參數是生成該 HTML 的報告規格，外部圖表路徑相對於此 `report.json`。先依原稿核對各圖表輸入的數字，再用同一圖表模型及文件類別順序重建 SVG，逐圖核對完整 SVG、圖說內「查看資料」表格（`<details class="chart-data">`）與元素位置；只有完全吻合的區域可使用模型產生的比例、轉換率、差額、中位數及顯示精度。正文、摘要、標題、圖說與其他圖表不會取得該圖的衍生數字許可。缺檔、錯 JSON、圖表數量、位置、SVG 或資料表不符都會失敗並指出原因。`figure` 元件的自畫圖也逐字比對 SVG 檔與位置；它不是由資料產生，圖上所有文字的數字都依同節規則核對。

生成與驗收使用相同設計層；修改圖表、設計層或元件排列後，先重新生成 HTML；先前版本產生、沒有資料表的 HTML 也要重新生成，否則資料表數量不符。這個入口核對產生器的完整 SVG，手改 SVG 的標籤、形狀或屬性也會被拒絕（LF／CRLF 換行相容）。圖表原始資料的控制欄位 `digits` 與數字 `focus` 沿用簡報規則，不當成量測值。

省略第三個參數仍使用既有嚴格路徑：`node evals/check-report.mjs out/report.html script.md`。此路徑不啟用新的衍生標籤放行，仍核對可見 SVG 文字，保留既有刻度與自動圖表編號處理。自動通過不等於數字的指標、單位、期間、分母或來源已經人工確認，也不代表瀏覽器排版、PowerPoint 原生編輯或讀者理解已驗收。

## 逐頁稽核

`check.mjs` 看的是 `story.json`；`page-audit.mjs` 只讀建好的 `.pptx`，量每一頁實際畫出來的東西。兩者都過才算程式核對完成。

```sh
node evals/page-audit.mjs out/deck.pptx --story out/story.json --check
```

`--check` 任何一項不過就在錯誤輸出逐行列「未過：…」和頁碼，並以結束碼 `1` 結束；全過則印一行「通過：N 頁、N 條邊、字級 …、線寬 …」。不加 `--check` 只印整份的統計 JSON，不判定。

| 訊息 | 檢查什麼 | 通常怎麼修 |
|---|---|---|
| 離格 | 每個外框的四個邊是否落在 4 px 格線上 | 引擎自己對齊；出現代表版型或自畫圖位置算錯，回報而不是手調 |
| 字級超過 N 種 | 一頁用到的字級種類（含圖表與 SVG 圖內的字），預設層上限 4 種 | 刪掉一層內容，或把自畫圖的字改用設計層的字級 |
| 線寬超過 3 種 | 整份用到的線寬種類 | 自畫圖的線寬改用 1、2、4 px |
| 圓角、陰影或漸層 | 圖形、圖表與 SVG 裡的這三種效果 | 拿掉；自畫圖改實色與直角 |
| 中英字重不一致 | 沒有粗體的中文字型（如新細明體）被設成粗體 | 換有粗體的字型，或不加粗 |
| 結構用了彩色 | 專色、資料色、增減訊號以外的彩色 | 改用設計層的顏色 |
| 沒綁代幣的顏色 | 不在設計層裡的任何色碼（含灰） | 改用設計層的顏色 |
| 去色後層級不成立 | 把顏色拿掉後，標題是否仍比內文重、內文是否不輕於來源列 | 檢查是否把內文放大或加粗到蓋過標題 |
| 焦點不是同組最重 | 同一個文字框裡，專色字去色後是否比同字級的鄰字輕 | 讓焦點靠字重或位置也站得住 |

- `--story` 提供每頁的 `claim`，最後兩項「去色後的層級」才會檢查；不給就略過這兩項。
- `--tokens 設計層.json` 用該設計層的顏色與字級額度判定（也可用 `BLUEPRINT_TOKENS`）。格線固定以 4 px 計，其餘規則以黑版為準，所以這道關卡是為預設設計層設計的：`blue`、`clay` 或沒有灰階的舊自訂層跑出的「未過」不代表有錯。
- `--json out.json` 另存每頁明細（字級、線寬、離格邊數、各角色用色次數、不在設計層的色碼）。`--manifest m.json` 讓明細帶上頁面代號，搭配下面的涵蓋樣本使用。
- [自畫圖](../references/charts.md#自畫圖)加了 `"palette": "source"` 時建檔會放行，但稽核仍把圖裡的顏色列為「沒綁代幣的顏色」或「結構用了彩色」，漸層與濾鏡列為「圓角、陰影或漸層」。確認只有那張圖造成之後，在交付說明寫明是哪一頁、為什麼保留原色，不必為了過關改掉內容本身的顏色。
- 稽核不看文字有沒有溢出或換行好不好看，也不替 PowerPoint 排版；那仍要看 `node scripts/preview.js` 的預覽。

## 改設計層或引擎時的驗收

平常做簡報用不到這一節。改 `design/tokens.json`、自訂設計層，或動到 `scripts/` 的繪製程式時，範例簡報只用到一部分版型與一半圖種，要用下面的工具把其餘的也量到。輸出都放在工作資料夾（下文的 `out/`），不放進 skill 資料夾。

| 工具 | 回答的問題 |
|---|---|
| `node scripts/check-design.js [設計層.json] [--apca]` | 設計層本身合不合規則 |
| `node evals/coverage.mjs out/cov.json` | 產出每個版型、每種圖各一頁（焦點開與關）的涵蓋樣本 |
| `node evals/page-audit.mjs out/cov.pptx --check` | 涵蓋樣本的每一頁是否守住格線、字級、線寬與用色 |
| `node evals/golden.mjs out/golden.json` | 這次修改有沒有動到別的設計層 |
| `node evals/draft-render.mjs out/cov-svg.pptx out/draft` | 沒有 PowerPoint 時先看每頁的草圖（樣本用 `--svg` 建） |
| `node evals/ink-plates.mjs out/cov-svg.pptx --check` | 彩色落在哪裡、結構有沒有混進裝飾色（樣本用 `--svg` 建） |
| `BLUEPRINT_TOKENS_TRACE=out/trace.txt` | 設計層的哪些設定真的有程式在讀 |

### 設計層檢查

`node scripts/check-design.js` 檢查預設層，帶路徑則檢查該檔；有任何失敗以 `1` 結束。除了既有的格式、對比與色覺檢查，有灰階（`color.ladder`）或字級階梯（`type.scale`）的設計層還會檢查：

- 灰階是 3 到 7 個有名字的階：每階不帶色相、由深到淺、相鄰兩階的 OKLab 明度差相等，而且每一階上面都放得了對比 4.5:1 以上的標籤。
- 專色、類別色相與增減訊號以外的每個顏色角色（文字、格線、底色、`color.series`、`color.ordered`、`color.other` 等），都必須是灰階的某一階或紙白；專色本身要有足夠彩度，和灰階一眼分得開。
- 字級：設計層有 `type.scale` 時，`type` 的每個角色都要落在「最小字級 × 比例^k」的階梯上、不小於最小字級，整份不超過 6 階；`read.type` 有自己的 `scale` 時一併檢查。
- `colorChecks.apca` 列出的角色，在紙面與淡底上的 APCA Lc 都達到各自門檻。

加 `--apca` 另外列出標題、正文、次要文字和焦點字對紙面的 APCA Lc。算式內建在腳本裡，不需另裝套件。Lc 要和實際字級、字重、投影或閱讀大小一起看；既有對比及色覺檢查仍獨立執行。

### 涵蓋樣本與逐頁稽核

```sh
node evals/coverage.mjs out/cov.json
node scripts/pptx.js out/cov.json out/cov.pptx
node evals/page-audit.mjs out/cov.pptx --manifest out/cov.manifest.json --check
```

`coverage.mjs` 從 `examples/` 的資料組出一份樣本：每個版型一頁有焦點、一頁沒有，接著每種圖也各兩頁；同時寫出 `out/cov.manifest.json`（頁碼對代號，如 `chart-rank:focus`），代號跨版本不變，方便前後對照。

- `--mode read` 產出閱讀版樣本。
- `--skip swimlane,tree` 略過指定圖種（對照還沒有該圖種的舊版本時用）。
- `--svg` 把每張圖設成 `"native": false`，讓不經 PowerPoint 的工具（草圖、用色量測）畫得出圖表。

樣本的內容是拼出來的，建檔時出現容量警告屬正常；這裡看的是稽核結果，不是樣本文案。

### 其他設計層有沒有被動到

```sh
node evals/golden.mjs out/before.json --root ../改之前的版本/skills/iysl-blueprint
node evals/golden.mjs out/after.json
node evals/golden.mjs --compare out/before.json out/after.json --layers blue,clay
```

`golden.mjs` 用涵蓋樣本和範例簡報，在每個設計層（`blue`、`clay`、`work`）與兩種模式下各建一次檔，把每張投影片、圖表與圖片的內容各算一個雜湊，連同建檔警告存成 JSON。`--root` 指向另一份 skill 資料夾（例如修改前的 git worktree），用那一份的 `scripts/pptx.js` 建檔。`--compare` 逐項比對，列出「不同」「缺少」「警告不同」的項目，有任何一項就以 `1` 結束。

只改預設層時，`--layers blue,clay` 應該全部相同；有不同就代表改動外溢到別的設計層。兩邊的圖種不一樣多時，兩次都加同一組 `--skip`。這個指令會建十幾份簡報，需要一點時間，和別的重型工作錯開跑。

### 不開 PowerPoint 的草圖

```sh
node evals/coverage.mjs out/cov-svg.json --svg
node scripts/pptx.js out/cov-svg.json out/cov-svg.pptx
node evals/draft-render.mjs out/cov-svg.pptx out/draft --scale 0.5
```

`draft-render.mjs` 直接讀 `.pptx`，把每頁重畫成 `page-NN.png`。它只讀檔案，所以不同版本建出的簡報是同一支程式畫的，可以逐像素比較。限制有兩個：原生圖表與表格只畫虛線外框，換行是估算的。涵蓋樣本用 `coverage.mjs --svg` 建就看得到圖；自己的簡報沒有這個旗標，要先看圖就複製一份 JSON、在每張圖表與表格加 `"native": false` 另建一份對照檔（概念圖解本來就畫得出來，不用加）。這個工具只輸出逐頁 PNG，沒有縮圖總覽。交付前的實際樣子仍以 `node scripts/preview.js` 為準。

### 改設計時對照用色

```sh
node evals/ink-plates.mjs out/cov-svg.pptx --manifest out/cov-svg.manifest.json --csv out/ink.csv --check
```

`ink-plates.mjs` 用上面的草圖把每頁拆成兩塊版來量：結構（文字、線、框）與圖表（圖片）。每塊版各算專色、增減訊號、類別色與其他彩色占頁面面積的百分比，`--csv` 存每頁明細，畫面印整份加總。另外數每頁有幾處焦點：彼此距離小於頁寬 1/32 的一群專色記號算一處，所以長條和它自己的標籤只算一次。`--check` 在結構版出現專色與增減訊號以外的彩色、或某頁焦點超過 `budget.focusPerPage` 時，列出頁碼並以 `1` 結束。簡報同樣要用 `--svg` 建，否則圖表那塊版量不到。預設層排在最後的類別色和專色是同一個深藍，像素分不出類別與焦點，這時稽核會印出「色相相同」的提醒，圖表的專色面積與焦點處數會把那個類別算進去；要單獨量焦點，複製 `design/tokens.json`、把 `color.focus` 換成不和其他角色撞色相的顏色（例如 `#9A7B00`），用 `BLUEPRINT_TOKENS=副本 node scripts/pptx.js …` 建檔，再以 `--tokens 副本` 量。

數字用來定位要看的頁，不設全份通用門檻：比較修改前後時，專色面積應該變小而且集中在主張點名的地方；類別色只應該出現在分辨類別的圖上（比例、組成、多條折線），結構那塊版永遠是 0（用上面的替身專色量）。每個彩色像素歸給色相最近的角色（28° 以內）；預設層的類別綠和「變好」的綠色相只差 1°，類別綠的邊緣像素會有一小部分算成訊號（涵蓋簡報最多的一頁是 0.18%），所以區分類別填色、圖片和裝飾仍須看實頁；灰階頁應能靠文字、粗細、位置或順序找到同一結論。

### 哪些設定有人在讀

```sh
BLUEPRINT_TOKENS_TRACE=out/trace.txt node scripts/pptx.js out/cov.json out/cov.pptx
```

設了這個環境變數，任何腳本結束時都會把它讀過的設計層設定路徑（如 `color.focus`、`type.title.px`）逐行附加到該檔。多跑幾種輸出（現場版、閱讀版、`--svg`、報告、`check-design.js`）累積到同一個檔，再和設計層的所有設定比對，沒出現的就是沒有程式在讀的設定：刪掉它，或找出本來該讀它的地方。檔案是附加寫入，重新量之前先刪掉舊檔。

### 過關條件

改預設設計層或引擎的修改，以下全過才算完成：

1. `node scripts/check-design.js` 0 項失敗。
2. 現場版與閱讀版的涵蓋樣本，`page-audit.mjs --check` 都通過。
3. `golden.mjs --compare … --layers blue,clay` 全部相同（除非這次本來就要改它們）。
4. 範例仍通過 `node evals/check.mjs examples/story.json evals/fixtures/example-script.md`。
5. 設計層沒有程式不讀的設定，`design/` 的說明文件沒有設計層以外的色碼；這兩項由 `node --test tests/keyplate.test.js` 一起檢查。
6. 用 `node scripts/preview.js` 看過代表頁的實際預覽，並轉灰階確認層級還在。
