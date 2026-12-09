# 設計層需求範本

把方括號填好，連同可公開的參考圖片或連結及 `design/tokens.json` 交給 AI。

- 參考（圖片或連結）：[貼上；指出想借用的細節]
- 用途與觀眾：[成品要幫誰做什麼決定]
- 要保留什麼：[例如閱讀順序、留白、直接標值、一頁最多兩處專色]
- 要改什麼：[例如專色、灰階、字級、線寬；說明原因]
- 必須沿用的品牌色：[色碼與用途；沒有就寫無]
- 語氣：[例如冷靜、活潑、嚴謹]
- 字型限制：[製作與收件環境可用的字型；寫明 PowerPoint 需要的中文字型]
- 要避開的做法：[例如低對比、難辨的類別色]

各媒介字級與單位依[全交付字級索引](README.md#全交付字級索引)；保留螢幕、投影片與列印的獨立設定。

請依 `design/tokens.json` 的**完整結構**輸出可儲存的 JSON，不要省略未修改的欄位，也不要只給色票或說明。頂層 key 須保留 `name`、`version`、`slide`、`margin`、`chartArea`、`screen`、`print`、`font`、`type`、`stroke`、`sourceRow`、`color`、`colorChecks`、`textOnFill`、`categoryRules`、`delta`、`dataDisplay`、`heatmap`、`fill`、`capacity`、`read`、`budget`；未要求改的規則照原檔保留。檔案裡的每個設定都有程式在讀，不要自行新增沒有用途的欄位。

預設層是黑版加一個專色，改色時先決定三件事，再填其餘角色：

1. **灰階** `color.ladder`：3 到 7 個具名的階，由深到淺、不帶色相、OKLab 明度等距，每一階配白字或墨字都要有 4.5:1。`text`、`textSecondary`、`title`、`cover`、`grid`、`gray`、`mark`、`tableRule`、`emphasis`、`dark`、`onDark`、`tint`、`sectionPaper`、`closePaper`、`focusPaper`、`ordered`、`series`、`other`、`unchanged` 都只能取其中一階或紙白。
2. **專色** `color.focus`：只有一個，要和灰階一眼分得開。品牌色通常放這裡。它的用量由 `budget.focusPerPage` 控制，不是靠多配幾個強調色。
3. **有彩色的例外**：`categorical`（分辨類別的圖預設用的類別色相：彩度 0.05–0.10，色相離專色與變好／變差各至少 40°）、`better` 改善、`worse` 惡化。不要把正負號當成好壞的替代訊號。

接著同步調整：`fill` 內斜線填色的色碼（也要在灰階上）、`textOnFill` 的字色對照（填 `{}` 由程式依對比自動挑字色）、`colorChecks.apca` 的門檻角色。`font` 的字型陣列（SVG／報告用）、`font.slide`（PowerPoint 一般文字，預設微軟正黑體）與選用的 `font.display`（展示字型序列；預設為 Cambria、PMingLiU、Songti TC）依字型限制調整。

字級寫在 `type` 與 `read.type`，每個值都要落在各自 `scale` 的階梯上（`base × ratio^k`）且不小於 `minimum`；要改大小就改 `scale.base` 並整組重算，不要單獨調某一級。`type.display`、`section`、`statement` 的 `bold` 決定大標是否加粗；展示字型沒有粗體時維持 `false`。`stroke` 只用 `hair`、`line`、`strong` 三種寬度，`grid`、`axis`、`focusRule`、`focusLine`、`otherLine` 取這三個值之一（`tickLong`、`axisTick` 是刻度長度，不是線寬）。`slide.gridPx` 是對齊格線，`budget` 是專色、字級、標籤行數與圖解的上限；除非需求明說，否則照原檔保留。

換字型後要在實際輸出環境確認中英混排與長標題斷行。

拿到後先跑 `node scripts/check-design.js 你的檔`，修正失敗並評估警告；再用它建一份簡報，跑 `node evals/page-audit.mjs out/deck.pptx --tokens 你的檔 --check`，最後看實際成品。
