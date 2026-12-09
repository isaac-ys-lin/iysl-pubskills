# 版型：先寫判斷，再選畫面

每個版型自帶一個主張。先寫每頁 `claim`，再選能支撐它的版型；稿子撐不起主張時換版型。版型是工具箱，不必湊齊，也不必固定頁數。決策型範例見 [story.json](../examples/story.json)，說明型範例見 [story-explain.json](../examples/story-explain.json)。

決策骨架：封面 → 主管摘要 → 現況／需求 → 證據 → 診斷或方案 → 決議事項。無數字的決策稿，在封面後以帶 `focus` 的 `statement` 提出核心判斷。每張證據頁的 `claim` 都要被摘要或決議採用；無法指出支撐哪個判斷或行動的孤立頁刪去。

## 整份簡報與共通欄位

根物件有 `title`、選用的 `date`、`author`、`mode` 和依播放順序排列的 `pages`。`mode` 省略或填 `present` 是現場簡報；填 `read` 是[閱讀型簡報](#閱讀型簡報)。沒有日期就省略 `date`，封面不顯示日期。每頁填 `type`、一句 `claim` 與 `sources.source`；有內容才填該版型的選用欄位。

| 欄位 | 用法 |
| --- | --- |
| `kicker` | 頁首主題；封面作單位名稱。章節尺標按非封面頁的 `kicker` 首次出現順序去重，只在 `section` 頁顯示。 |
| `claim` | 可由內容支持的結論。長標題可用 `\n` 指定斷點；封面、章節與內容頁標題估算超過兩行會警告。不要只寫「背景」或「分析結果」。 |
| `lede` | 封面、章節以外的內容頁選填，一行小字放在標題下、內容上，交代「指標・範圍・期間・單位」。省略時不佔高度。 |
| `note` | 畫面上的補充，適用於 `cover`、`section`、`statement`、`evidence`。 |
| `visual` | 依版型放圖表或結構化內容；欄位見下表。 |
| `sources` | 每頁可見來源列：`source` 必填；已知時填 `unit`、`period`；`more` 是會上投影片的口徑、算法或缺口字串陣列。 |
| `notes` | 講者備註，可為字串或字串陣列，不在畫面顯示。 |
| `side` | `evidence` 選填：`"right"` 把 `takeaway`、`note` 放右欄，`"below"` 放在全寬圖表下方各一行（有 `metric` 或 `points` 時仍用右欄）。沒寫時預設層依內容決定，見[自動落版](#自動落版)。 |
| `resolve` | 選填 `false`：這一頁不套[自動落版](#自動落版)；寫在 `story.json` 根層則整份不套。 |
| `build` | 現場簡報選填 `true`：`list`、`process`、`columns`、`flow`、`numbers`、`evidence`、`scorecard`、`panels` 支援每按一下以 0.25 秒克制淡入（只進場、不變暗）；`evidence` 與 `panels` 的圖表／表格／自畫圖在換頁時即刻顯示，右欄重點與文字格再逐點進場；因果圖的箭頭跟它指向的方框一起出現。閱讀型簡報填了會報錯。 |

### 自動落版

預設設計層建檔前，`scripts/resolve.js` 先補上稿子沒寫的欄位，`node scripts/pptx.js` 把結果印成落版表（頁碼｜版型｜焦點落點｜套用的自動規則）。作者寫了的欄位一律照用；blue／clay 不套用。

| 規則 | 什麼時候套 | 不要時怎麼寫 |
|---|---|---|
| 替圖設 `focus` | `evidence` 的 `rank`、`line`、`slope` 沒寫 `focus`，而且 `claim` 只點名圖上一個名稱（逐字相同） | 自己寫 `focus`，或 `"resolve": false` |
| 右欄改放圖下 | 現場版 `evidence` 沒有 `metric`、`points`、`build`，`takeaway` 加 `note` 在右欄估算不超過 3 行、放到全寬各自一行放得下。彩色比例圖（`share`、`sharetrend`、`waffle`、`mekko`，沒寫 `"palette": "ink"`）不搬：色塊拉成全寬會搶過結論 | `"side": "right"`；彩色比例圖要全寬時自己寫 `"side": "below"` |
| 圖改灰階 | `evidence` 有 `metric`（結論數字用專色），而圖的類別色用到和專色相同的深藍 | 自己寫 `palette` |
| 差額用墨色 | 會畫增減的圖沒寫 `better`（這是設計層預設，落版表只是列出來） | 寫 `better` |

表末若提示連三頁同構（版型、圖種與右欄欄位都相同），確認三頁各自回答不同的問題，否則換版型或併頁。落版表的焦點落點讀自稿子：圖上的 `focus`、右欄 `metric`、建議方案、`statement` 的 `focus`；沒有就是「—」。

`note` 是畫面補充，`notes` 是講稿。選填格若稿子沒有提及，省略整格；不要填空白卡片或佔位字。論證需要、讀者會以為有的數字若未提供，數字格或比較格用 `null` 保留位置，畫面標「未提供」並列入來源列；`0` 是有效觀察值。證據頁的 `table` 圖種也在缺值格原位標「未提供」。其他圖表的 `null` 可能留白、斷線或略去圖元，依[圖表選單](charts.md)處理並列入來源列；若缺值位置本身是論證重點，改用能在原位標示的數字、比較或表格版型。來源列建議兩行內，超出會警告而不縮字。圖表 `visual.source` 不能代替頁面的 `sources.source`。

`focus` 型別依用途：`statement` 用頁面層字串，逐字對應 `claim`；`list`／`process`／`flow`／`columns`／`scorecard` 用 `visual.focus` 零起算索引。圖表通常用資料名稱，`rank`／`funnel` 也接受名稱陣列；`histogram` 用組界 `from` 數值。概念圖解中 `swimlane`／`stages` 用索引，`tree`／`quadrant`／`loop`／`layers` 在節點上寫 `"focus": true`。各圖以[圖表欄位](charts.md)為準。

**專色一頁最多 2 處。** 預設層把焦點藍當成蓋章用的專色，蓋得少才看得到。逐頁計算：`statement` 的 `focus`、`compare` 每個 `recommended`、`list`／`process`／`flow`／`columns`／`scorecard` 的 `focus`、`kpi` 的主數字、圖表與圖解裡每個焦點標記各算一處；`panels` 把兩格的圖表焦點加起來。`evidence` 的圖已有焦點時，右欄 `metric` 的數字改用墨色、不另計；圖沒有焦點時 `metric` 用專色，算一處。超過 2 處時 `node scripts/pptx.js` 會警告，`node evals/check.mjs` 不通過：把次要的焦點拿掉，或拆成兩頁。沒有焦點的頁面可以整頁無藍。

## 版型與各自的主張

下表容量是畫面建議；超出會警告，應看圖後修版型、重排或拆頁，保留原稿數字與限制。所有版型都接受 `notes`，所有內容頁都可填 `lede`。

| 版型 | 自帶的主張 | `visual` 與容量 |
| --- | --- | --- |
| 封面 `cover` | 這份簡報要談的問題與方向。 | 無；用 `kicker`、`claim`、`note`，日期讀根層 `date`。主標可用 `\n` 分行。 |
| 主管摘要 `summary` | 建議這樣做，關鍵數字支持它。 | `{lead, body?, items}`；左欄一行建議和至多三行理由，右欄建議 2～3 個數字格。 |
| 章節 `section` | 接下來處理這個問題。 | 無；用 `kicker`、`claim`、`note`。 |
| 一句話 `statement` | 先記住這個判斷。 | 無；選用頁面 `focus` 指定 `claim` 中的原文，找不到會警告。 |
| 證據 `evidence` | 這張圖或表支持標題判斷。 | 一張[圖表](charts.md)、[概念圖解](charts.md#概念圖解)（`swimlane`、`tree`、`stages`、`quadrant`、`loop`、`layers`），或選單外的[自畫圖](charts.md#自畫圖) `{"figure": "檔名.svg"}`；選用右側結論欄：`metric`、`takeaway`、`points`（支援字串或雙層重點 `{lead, body?}`，左附 4px 淺灰條）與 `note`。 |
| 座標判讀 `scorecard` | 先看整體座標數字，再看下方策略判讀。 | `{metrics: [...], cards: [{kicker?, heading, body?, focus?}], focus?}`；上層 2～4 個淡底 KPI 座標帶，下層 2～4 張判讀卡（`focus` 的卡加淡底與專色頂線），選用 `takeaway`。 |
| 雙格並排 `panels` | 兩個視角並排對照（現場與閱讀版皆支援）。 | `{items: [{title, visual, note?}, {title, visual, note?}], split?}`；每格可放圖表、表格、概念圖解、自畫 SVG `{"figure": "..."}`、雙層重點 `{"points": [...]}`、清單或文字。 |
| 數字 `numbers` | 這幾個指標一起說明狀態。 | `items: [{label, value, unit?, ...}]`；建議 2～4 格，過長數字與高度會警告。 |
| 診斷清單 `list` | 這幾件事需要處理；原稿有優先序時標出重點。 | `items` 3～5 項；選用 `tag`／`focus`（左 4px 專色條，標題維持墨色），列間細線。 |
| 無日期流程 `process` | 事情照這個順序走，現在在這一步。 | `steps` 3～6 步；`focus` 標目前步驟圓點與標籤（標題與正文維持墨色不染藍）。 |
| 核心數字 `kpi` | 這一個數字最重要。 | `main` 含 1～3 個 `benchmarks`，`secondary` 0～4 個。主數字用專色，佔該頁一處焦點。 |
| 因果／遞進 `flow` | 橫向因果（`nodes`）或雙層遞進卡（`pairs`）。 | `nodes` 2～5 框（A→B→C）；或 `pairs` 2～4 欄（上層淡底 `from` → 箭頭 `↓` → 下層白底細框 `to`，可填 `fromLabel`／`toLabel`）。 |
| 並列重點 `columns` | 這幾件事並列；設 `focus` 時以淡底＋專色頂線襯托。 | `items` 2～4 欄，選用 `focus` 強調一欄（標題維持墨色）與選用 `takeaway`。 |
| 方案比較 `compare` | 在同一組條件下，這個方案較適合。 | `rows` 列名及 `options` 2～4 個方案；每個 `values` 與列名逐格對應。超出 2～4 個才警告。 |
| 月份時程 `steps` | 已知的工作照這段月份安排。 | `start`、`end`、`phases`；日期必須是 `YYYY-MM`，列高不足會警告。 |
| 決議事項 `close` | 下一步由誰做什麼、何時完成。 | `rows: [{task, owner?, due?}]`；列高不足會警告。 |

自畫圖（`"visual": {"figure": "檔名.svg"}`）放在 `evidence` 頁的圖表區：標題與 `lede` 之下、來源列之上，左緣對齊標題；填了 `metric`、`note`、`takeaway` 或 `points` 時右側留結論欄。圖依 `viewBox` 等比縮放到圖表區放得下的最大尺寸，靠左上。圖表區寬度固定：現場簡報有右欄 1144 px、無右欄 1720 px，閱讀型有右欄 1000 px；高度是標題、`lede`、註腳與來源列排完後剩下的空間，預設層現場版標題一行時約 664 px，兩行標題或有 `lede` 時更少。`viewBox` 照圖表區的 px 尺寸畫，字級就是投影片上的 px（圖表標籤為 24 px）。預設層的自畫圖只能用設計層的顏色，用了色票外的顏色、漸層或陰影會建檔失敗；要保留原圖配色時寫 `{"figure": "檔名.svg", "palette": "source"}`。寫法、限制與驗收見[自畫圖](charts.md#自畫圖)。

### 摘要、數字與核心數字

`summary.visual` 為 `{lead, body?, items}`；`lead` 必填，補充標題之外的建議或條件，只能一行（放不下建檔會警告，把細節移到 `body`）；`body` 選填，`items` 使用 `numbers` 的數字格結構並可加一行 `note`。右欄每個數字格都支持 `lead`，共用口徑；不同期間、分母或實績／預估基準在該格 `note` 註明。若沒有支撐建議的數字，以帶 `focus` 的 `statement` 開場。

預設設計層的 `body` 每行約 24 個中文字、最多三行約 72 字；標點與手動換行也佔容量，末行孤字需調整斷點。

`numbers.visual.items` 的每項是 `{label, value, unit?, prev?, mode?, digits?, better?, deltaSuffix?, note?}`；`note` 是數字下方的一行說明，交代口徑或比較基準。`value` 可為數字、顯示字串或 `null`；數字依 `digits` 格式化，未指定時照數值本身的小數位顯示（24.7 顯示 24.7），增減值照前後值的小數位。四格時使用設計層較小的固定數字字級，過長仍警告而不自動縮字。數字搭 `prev` 時可算增減；指標有明確好壞方向時寫 `better: "higher"` 或 `"lower"`，沒寫時預設層的增減用墨色並提醒一次，無所謂好壞寫 `"neutral"`（blue／clay 沒寫時當成 `higher`）；`mode` 預設 `abs`（差額），另有 `pct`（相對百分比）、`pp`（百分點）。前期為 0 時改用差額；字串值不計算增減。

`kpi.visual` 為 `{main: {label, value, unit?, digits?, benchmarks: [{label, value, unit?, digits?}]}, secondary?: [{label, value, unit?, digits?}]}`。主數字在左，1～3 個對照逐列置於下方，右側直排 0～4 個次要指標。每個 `value` 可為數字或顯示字串，數字依該項的 `digits` 格式化；論證必要但缺值時可用 `null`，畫面標「未提供」並列入來源列。

### 診斷、無日期流程、因果與並列

`list.visual` 為 `{items: [{tag?, heading, body?, note?}], focus?}`。`items` 建議 3～5 項：左欄短標 `tag`、中欄粗體 `heading` 與一行 `body`、右欄一行小字 `note`；列間細線。`focus` 是從 0 起算的項目索引，該列左側加 4px 專色條、`tag` 改用專色粗體，`heading` 維持墨色。選填文字沒有內容就省略該格；所有項目都沒有 `tag` 時不留左欄，`heading` 與 `body` 從左邊界開始。

原稿給了順序或優先序時才用 `tag`／`focus`；未決事項用沒有 `tag`／`focus` 的 `list`，或用各欄同重的 `columns`。將推論的優先序與理由寫在 `notes`，畫面保留原稿已確認的內容。

`process.visual` 為 `{steps: [{label?, heading, body?}], focus?, note?}`。`steps` 建議 3～6 步，從左到右以細線串起圓點；上方小字 `label` 省略時顯示「步驟 1」等，下方放粗體 `heading` 和 `body`。`focus` 是從 0 起算的目前步驟索引，該步的圓點與上方 `label` 用專色，`heading` 維持墨色。已有月份的時程使用 `steps` 版型。原稿中的例外／分支可放 `visual.note`，顯示在整段流程下方的一行補充；推論的分支放 `notes`。

預設設計層下，三步的 `heading` 與 `body` 每行約 15 字；六步約 7 字。先以短標題加一至兩行說明編排，再看警告與預覽。`process`、`columns` 從標題／`lede` 下的內容起點向下排，`statement` 的大字判斷在頁面垂直置中，過高時從標題位置開始。

`flow.visual` 為 `{nodes: [{label?, heading, body?}], connectors?, focus?, note?}`。`nodes` 建議 2～5 個方框，由左到右閱讀；`connectors` 是長度比方框少一的符號陣列，每段預設「→」，可用「＋」或「＝」。`focus` 是從 0 起算的方框索引，預設層只有明示焦點的方框帶專色頂線；舊設計層仍使用原有的焦點色塊。`note` 是方框下一行補充；節點選填格省略時不留佔位。

`columns.visual` 為 `{items: [{kicker?, value?, unit?, digits?, heading, body?}], focus?}`。`items` 建議 2～4 欄：每欄上緣細線、小字 `kicker`、可選大數字 `value`、粗體 `heading` 與 `body`。`value` 是數字時依 `digits` 格式化；`focus` 是從 0 起算的欄索引，省略時各欄同重。

### 方案、月份與行動

`compare.visual.rows` 是比較項目字串陣列；`options` 每項為 `{name, subtitle?, values, recommended?}`。`values` 長度等於 `rows`，文字或數字逐格對應，缺少論證必要的比較值用 `null`，該格顯示「未提供」並進來源列。`recommended: true` 的方案整欄鋪淡底、欄頭加 4px 專色頂線與「建議」二字；省略時方案同重。每個 `recommended` 佔一處焦點，建議方案通常只有一個。4 個方案仍需檢查文字是否放得下。

`steps.visual` 為 `{start: "YYYY-MM", end: "YYYY-MM", phases: [{name, note?, from: "YYYY-MM", to: "YYYY-MM"}]}`。起訖月都計入長條；每階段須在整體時程內。沒有來源日期就改用 `process`。

`close.visual` 為 `{rows: [{task, owner?, due?}]}`。`due` 是顯示文字，可放來源提供的日期或相對時點，不轉成日期軸。單格未知時留空或省略該列的欄位，其他列的已知值照常保留；整欄都未知時才省略整欄。若責任歸屬是決策必需的缺口，在 `sources.more` 寫明。未決事項改用沒有 `tag`／`focus` 的 `list` 或 `columns`。

欄頭固定為「下一步／負責人／期限」（整欄省略時隱藏該欄頭）；`kicker` 寫議題，例如「試行安排」。預設每行約可放 `task` 38 字、`owner` 16 字、`due` 9 字，稀疏列最多約四行；列數增加時容量變少。負責人與期限宜短寫，單格末行孤字會警告。

表格、比較頁及收尾頁會依可用高度調整資料列，字級不變。若文字仍放不下，先重排或拆頁，保留數字與限制。建檔成功只證明檔案能產生；字級、重疊、圖文關係與故事是否成立，仍須逐頁預覽驗收。

## 閱讀型簡報

會前先寄、讀者自己看、沒有人講解時，根層填 `"mode": "read"`。閱讀型簡報每頁放的訊息比現場簡報多：整份改用較小的字級階梯、較窄的上下邊界、較窄的證據圖與較大的容量。預設層的字級與邊界寫在 `design/tokens.json` 的 `read` 區塊，證據圖寬與容量在 [design/read.json](../design/read.json)；blue／clay 整份讀 `read.json`。下表是預設層的字級。`node evals/check.mjs` 與 `node scripts/pptx.js` 讀到 `mode` 會自動切換，指令不變。

| 層級 | 字級 | 用在 |
| --- | --- | --- |
| 封面、關鍵數字 | 40 pt | 封面 `claim`、數字格與核心數字 |
| 章節、一句話、結論數字 | 28 pt | `section`／`statement` 的 `claim`、摘要與證據頁的數字 |
| 頁標題 | 20 pt，最多兩行 | 每頁 `claim` |
| 正文 | 14 pt | 摘要理由、清單與並列的 `heading`／`body`、證據頁 `takeaway`（粗體）與 `note`、比較值與收尾表、panels 的文字格 |
| 標籤、圖表文字、註腳與來源 | 10 pt | 頁首、`lede`、`columns`／`scorecard` 的 `takeaway`（粗體）、`points`、panels 格標題與 `note`、軸標、資料標籤、表格、`footnotes`、來源列、頁碼；也是最小字級 |

字級只有這五級（√2 階梯），一頁最多用 4 級。上邊界 44 px（約 7.8 mm）、下邊界 40 px（約 7 mm），左右邊界不變。來源列與頁碼在同一行。證據頁圖表縮窄為 1000 px，右欄加寬，正文每行字數依新字級與換行結果核對。13.333 吋投影片配滿 A4 橫式寬度約縮為 0.88 倍，名義正文 14 pt、圖表與來源 10 pt 實際約 12.3／8.8 pt，印表機邊界可能再縮小；詳見[尺寸換算](../design/README.md#來源與尺寸換算)，先預覽 PDF 確認可讀。字級是整份一致的設計，不是逐頁縮字；放不下先重排或拆頁，保留數字與限制。

每個內容頁建議放 440 到 660 個字元的可見文字（`claim`、`kicker`、`lede`、`note`、`takeaway`、`points`、`footnotes`、`visual` 內的標籤與數值、來源列，不算換行）。這是密度參考，驗收器不檢查；440–660 字元不是必須填滿的配額，也不代表讀者理解。少於 440 字元時先檢查原稿已有的理由、定義或限制是否漏寫，再評估是否併頁；內容完整且留白有助閱讀時，記下理由即可。

### 容量

超出下表只警告，不擋建檔；高度估算超出內容區時另有警告，那是硬門檻。

| 版型 | 現場簡報 | 閱讀型 |
| --- | --- | --- |
| `summary` | 2～3 格，理由至多 3 行 | 2～6 格，理由至多 10 行 |
| `numbers` | 2～4 格，`note` 1 行 | 2～8 格，4 格以上排兩列，`note` 至多 3 行 |
| `list` | 3～5 項，`body` 1 行 | 3～8 項，`body` 至多 3 行 |
| `process` | 3～6 步 | 3～8 步 |
| `columns` | 2～4 欄 | 2～5 欄，每欄 `body` 至多 6 行，可加一列 `takeaway` |
| `compare` | 2～4 個方案 | 2～5 個方案，至多 8 列 |
| `evidence` 的 `table` | 依可用高度 | 至多 12 列 |
| `evidence` 的 `points` | 2～4 點（支援字串或雙層重點 `{lead, body?}`） | 2～4 點，每點至多 2 行 |
| `close` | 依可用高度 | 至多 12 列 |
| `panels` | 恰好 2 格，每格 `note` 至多 3 行 | 恰好 2 格，每格 `note` 至多 3 行 |
| `scorecard` | 上層 2～4 指標＋下層 2～4 判讀卡 | 上層 2～4 指標＋下層 2～4 判讀卡 |
| `footnotes` | 12 pt 依頁寬換行，佔用內容區下方高度 | 10 pt 依頁寬換行，佔用內容區下方高度 |

`summary` 規格是 2～3 格：現場簡報標題一行時，3 格都加 `note` 仍放得下；標題兩行或加 `lede` 時，每格都加 `note` 只放得下 2 格，否則刪 `note`、把比較基準移到 `body`，或刪格。閱讀型簡報 3 格加 `note` 配兩行標題仍放得下，4 格加 `note` 只在標題一行、沒有 `lede` 與註腳時放得下。`close` 12 列是標題一行、沒有 `lede` 時的上限。依警告刪格、刪列或拆頁。

### 混合簡報與閱讀版共通強化欄位

以下欄位**現場簡報（`present`）與閱讀型（`read`）皆可使用**（現場上台時能讓視覺圖表搭配俐落的雙層口語重點，兼顧一眼看懂與上台順口；閱讀型則是主要承載全文的欄位）：

- `evidence` 右欄：`takeaway` 一句結論（粗體），`points` 2～4 點（支援純字串項目，或雙層物件 `{lead, body?}`——左側 4px 淺灰條＋8–12 字墨色粗體領頭句＋18–25 字自然口語補充），其後接既有的 `note`。閱讀型若三者都沒有會警告右欄空白；現場版省略右欄時圖表自動展開為全寬。
- `columns`／`scorecard` 的 `takeaway`：頁面層一句粗體收斂，排在各欄或卡片下方。
- 任一頁的 `footnotes`：字串陣列，自動編號為「(1)」「(2)」，以頁底來源字級（現場 12 pt、閱讀 10 pt）排在來源列上方，專門承載口徑與排除界線，避免把稽核語氣塞進主視覺正文。
- `panels` 版型：見下節。
- `scorecard` 與 `flow.visual.pairs`：提供高階主管簡報常用的「上方 KPI 座標帶＋下方判讀卡」與「上層淡底現有基礎 → 箭頭 → 下層延伸方向」雙層遞進結構。

```json
{
  "type": "evidence",
  "claim": "甲區 12 件，多於乙區的 8 件",
  "takeaway": "甲區是目前最主要的案件來源(1)。",
  "points": ["甲區 12 件，乙區 8 件。", "乙區仍在成長，差距可能縮小。"],
  "note": "只計已結案件；未結案件不列入。",
  "footnotes": ["案件以受理地區歸類。"],
  "visual": { "kind": "rank", "rows": [{ "label": "甲區", "value": 12 }, { "label": "乙區", "value": 8 }] },
  "sources": { "source": "虛構測試文字稿" }
}
```

```json
{
  "type": "columns",
  "claim": "三項工作並行，五月底前完成",
  "visual": { "items": [{ "heading": "核定費率", "body": "營運科負責。" }, { "heading": "增補條款", "body": "法務室負責。" }, { "heading": "擴容評估", "body": "規劃科負責。" }] },
  "takeaway": "三項都要在下次會議前完成，才能如期全區上線。",
  "sources": { "source": "虛構測試文字稿" }
}
```

### panels

`panels` 一頁並排兩格，**現場（`present`）與閱讀（`read`）皆可使用**。`visual` 為 `{items: [{title, visual, note?}, {title, visual, note?}], split?}`：`items` 恰好兩格；格標題現場為 17 pt 粗體（`chartTitle`）、閱讀為 10 pt 粗體；格內 `visual` 在六種形態中擇一填寫（不得混填）：圖表、表格或概念圖解 `{kind, …}`（同[圖表欄位](charts.md)；圖解在窄格裡放得下的標籤更短，放不下會報錯）、自畫 SVG 圖 `{figure: "檔名.svg"}`、雙層重點 `{points: [{lead, body?} | string]}`、清單 `{items: [{heading, body?}]}` 或文字字串（現場 17 pt、閱讀 14 pt）；`note` 現場 12 pt、閱讀 10 pt，至多 3 行，超出警告。預設兩格等寬，`split: [3, 2]` 依比例分寬。格內數字（含圖表自動換算比例與自畫圖可見文字）與註都要能回到原稿。

```json
{
  "type": "panels",
  "claim": "河東與河西的騎乘量都成長，河東增量最大",
  "visual": {
    "split": [3, 2],
    "items": [
      { "title": "各區 2025 年騎乘量", "visual": { "kind": "rank", "unit": "萬次", "rows": [{ "label": "河東區", "value": 398 }, { "label": "河西區", "value": 301 }] }, "note": "河東區 398 萬次最高。" },
      { "title": "主要風險", "visual": { "items": [{ "heading": "司機招募不易", "body": "尖峰補車延遲。" }] } }
    ]
  },
  "sources": { "source": "河港市交通局營運報表" }
}
```

### 填滿與頁數

- 數字格、流程、並列、時程、一句話頁、清單、方案比較、收尾待辦、主管摘要，以及兩格都是文字或清單的 `panels`，內容填滿低於內容區 70% 時驗收器會警告（清單、比較、收尾與摘要的列會拉伸填滿，填滿率以內容不拉伸時的自然高度估算）。這是依版型估算內容自然高度的診斷，與 PDF 最後一列墨水位置不同，都不直接量測資訊量或理解程度。先查是否漏掉原稿已有的理由、定義或限制，再考慮併頁、拆分過大的元件或重排；完整內容可保留合理留白並記錄原因。`takeaway`、`points`、項目與正文只補原稿支持的必要內容，不為達 70% 補字或重複。
- `lede` 交代指標、範圍、期間與單位；清單與流程的 `body` 寫原因或做法，不只寫名詞。
- 現場簡報用來鋪陳的 `statement`、`section` 頁，改把判斷併入相鄰內容頁的 `claim`、`takeaway` 或 `note`，頁數通常比現場版少。
- `notes` 不會被讀者看到，只放計算行與補充細節，不必寫講稿；影響判斷的限制留在同頁正文。

範例見 [story-read.json](../examples/story-read.json)：封面加五個內容頁，用到 summary、evidence 的 `takeaway`／`points`、`panels`、compare 與 columns 的 `takeaway`；四頁有 `footnotes`，三頁用兩行標題；和現場版 [story.json](../examples/story.json) 用同一份原稿。

## 預覽與交付

格線、字級種類與焦點處數由引擎在建檔當下守住，超過時 `check.mjs` 不通過，平常不必另外稽核；改設計層或引擎時才跑[逐頁稽核](../evals/README.md#逐頁稽核)。畫面只認下面的真實算繪：沒跑預覽就在交付說明寫明「未經真實算繪驗證」。

有 PowerPoint 的 Mac 或 Windows 使用 PowerPoint（Windows 經 PowerShell 自動化）；沒有 PowerPoint，或 PowerPoint 自動化失敗（例如另一份簡報開著對話框）時改用 LibreOffice（`soffice`）。執行 `node scripts/preview.js out/deck.pptx out/preview`，需要 `pdftoppm`、`ffmpeg`，輸出 `page-N.png`、`sheet.png`（整份概覽）與 `deck.pdf`。LibreOffice 可能替換字型，正式字型仍需在 PowerPoint 複查。兩者都不可用時腳本印出原因並以結束碼 1 結束，簡報檔保留，預覽標「受阻」；[SVG／PNG 圖表預覽](charts.md#共通欄位與輸出)可驗圖表，整頁版面仍標未驗。

現場簡報每張內容頁的 `notes` 寫 1～3 句要說的話與資料限制，計算行另列；閱讀型簡報把這些話寫進頁面。預覽逐頁核對主張、強調項目、口徑、空間分配與閱讀順序，找出末行單一中文字、過短末行或不均勻斷行。0 項容量警告只表示估算未偵測到溢出，換行品質需看圖。交付記錄最弱頁修改前後及理由；列出實際輸出的原生圖與 SVG（自畫圖屬 SVG，註明是選單外的圖），再依[交付證據](../SKILL.md#交付證據)回報。
