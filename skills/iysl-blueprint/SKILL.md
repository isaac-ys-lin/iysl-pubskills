---
name: iysl-blueprint
description: Create finished PowerPoint decks with editable charts and HTML/PDF reports from scripts, outlines or meeting notes. Use Blueprint style for these deliverables or to restyle specified charts or images in PowerPoint, Word, Excel, HTML or SVG; Blueprint is the default style when the user names no other style. Also use when supplied data should become a finished standalone SVG evidence chart for a presentation or report, with a clear takeaway and source. General charting, exploratory analysis, software or architecture blueprints, design-system maintenance, outlines and image-prompt decks are outside scope.
metadata:
  compatibility: PPTX assembly requires Node.js 22 or later and npm (run npm ci once in the skill folder); the SVG chart renderer alone needs only Node.js. LibreOffice or PowerPoint (Mac or Windows) is optional for page previews; report PDFs need Chrome, Edge, Chromium or Brave.
---

# Blueprint

把文字稿整理成簡報或 HTML 報告，也能為既有檔案的指定圖表或圖片換樣式；以原稿和原檔為內容依據。

## 先分流

先辨認內容可否重組，再選交付用途。沿用使用者已給的讀者背景、目的與格式；只有缺口會實質改變取捨時，才詢問一次。

- **只換樣式**：沿用原文，依 [既有檔案流程](references/formats.md)在副本上修改指定圖表或圖片，保留原檔、頁序、公式與可編輯內容。Office 擷取僅是可讀內容與快取，不是整份文件的往返重建模型；讀不到與只取得快取的部分須揭露。
- **內容可重組**：使用者指定的格式優先；沒指定時，依讀者怎麼拿到、怎麼讀這份成品來選：
  - 有人上台講：現場簡報（`present`），依下方〈簡報流程〉。
  - 會前寄出、讀者自己逐頁比較證據：閱讀型簡報，在 `story.json` 根層填 `"mode": "read"`，要說的話寫在頁面上而不是 `notes`；依〈簡報流程〉及[閱讀型簡報](references/layouts.md#閱讀型簡報)。
  - 在螢幕上連續讀或轉寄，或看不出會有人上台講：依 [報告流程](references/report.md)製作 `"layout": "web"` 的 HTML 網頁；要列印或 PDF 時才用預設版型並印 PDF。
  - 只需一張圖：依 [圖表選單](references/charts.md)選圖，以該頁指令交付獨立 SVG 和可重產的圖表 JSON。保留已知單位、期間、來源與影響判讀的限制。

所有交付先依[全交付字級索引](design/README.md#全交付字級索引)選用途、單位與預設來源；既有檔案只套用授權指定目標。

## 原則

1. 觀點在前，證據在後。
2. 一頁一個清楚的判斷：標題 `claim` 寫結論，主題放頁首小字 `kicker`。
3. 先把各頁結論連讀一次，再逐頁問「讀者看完要能回答什麼？」看數值差距、趨勢或分布時依[圖表選單](references/charts.md)選圖；查精確值用表格，單一關鍵數字用 KPI，一句話能交代的行動就用文字。
   - 沒有數字的結構，先問一句話、清單或表格說不說得清楚；說得清楚就用它們。位置和連線本身就是訊息時才用[概念圖解](references/charts.md#概念圖解)：跨角色交接用 `swimlane`、問題拆解用 `tree`、各階段同一組面向用 `stages`、兩個判準分四類用 `quadrant`、互相推動回到起點用 `loop`、誰撐著誰用 `layers`；只交代先後用 `process`。圖上的箭頭、歸屬、層級與分類都須能在原稿找到依據。
   - 圖解的數量上限與「標籤最多兩行」是硬規則：超過就報錯，不會縮字或截字。依錯誤訊息縮短文字、減少項目或拆頁，容量見[標籤容量](references/charts.md#標籤容量)。
   - 同一問題跨頁比較時，沿用名稱、順序、單位、尺度與圖型。拿掉圖若同樣容易回答，就保留更簡單的版本。
4. 放不下先修版型、合理重排或拆頁，保留原稿數字與重要前提，不逐頁縮字級；現場版與閱讀版各自採用標準商務字級階層（見[全交付字級索引](design/README.md#全交付字級索引)）。
5. `claim` 點名的數字與項目要在當頁可見，強調項目要與主張一致。
6. **三層資訊分流（舞台主管語氣，去稽核腔）**：依讀者的先備知識安排解釋，簡報與報告都適用；只換樣式時沿用原文。
   - **第一層・舞台層**（`claim`、圖表、雙層重點 `{lead, body}`、講稿主體）：用主管對聽眾帶方向的自然口吻講結論、關鍵數字與取捨。讀者不熟主題時，用白話情境與首次出現就地解釋說清；比喻須明示（如「可以想成……」），不補造數字或因果。只有「會推翻標題結論的前提」（如預估、試算、極小樣本）才以簡短 2–4 字標記留在正文。
   - **第二層・口徑層**（`lede`、頁底 `sources.more`、`footnotes`）：統一收納統計分母、排除條件、期間界線、會計或法規口徑——透明可查，但退居頁底小字，不干擾主視覺與上台氣場。
   - **第三層・底氣層**（`notes` 講者備忘、獨立 QA 防線小抄）：收納替代算法、詳細算式、法條依據與被追問時的防線，不在投影片正文堆疊「惟仍須…」「僅供內部參考」「不含…等」等稽核免責語氣。
   - 交付前檢查：依已知背景與文中解釋，讀者能否一眼抓到結論並說出理由；斷點補在首次需要理解之處。

每個版型自帶一個主張；稿子撐不起就換版型，未決事項用無 `tag`／`focus` 的 `list` 或 `columns`。各版型的主張、欄位與容量見 [版型說明](references/layouts.md)。

常見骨架是工具箱，不是必填清單：

- 決策型：封面 → 主管摘要 → 現況／需求 → 證據 → 診斷或方案 → 決議事項；無數字時，封面後以帶 `focus` 的 `statement` 開場。每張證據頁都要被摘要或決議採用，孤立頁刪去。
- 說明型：封面 → 重點摘要 → 拆解 → 流程或時程 → 下一步。

## 資料底線

- 不編造數字；沒有可畫的數字就不放定量圖表（概念圖解與純文字表格不需要數字）。無日期的流程用 `process`，不捏造月份。圖解的標籤只濃縮原稿，不補寫原稿沒有的項目。
- 畫面上的順序、期限、負責人與原因取自原稿；推論寫在 `notes`。
- 整份主張、封面、摘要與每頁標題不比原稿說得強：範圍不說窄也不說滿（如把「最明顯」寫成「只有」、「多數」寫成「都」），不只取原句的一半而丟掉轉折或但書，不寫出原稿沒有的關係（因果、回應、對立）。標題放不下時刪細節，不改強度。
- 0 是觀察值。論證需要、讀者會以為有的數字若未給，在原位標「未提供」，並列入當頁來源列；只是版面有那一格而稿子沒提，就整格省略。缺值輸入與各圖處理方式見 [版型說明](references/layouts.md)和[圖表選單](references/charts.md)。
- 每頁填 `sources.source`；單位、期間只填已知內容。虛構稿註明「虛構示意資料」。
- 推導值指原稿沒寫、自己算出的數字，也包括標題或正文用文字寫的倍數與比例（如「幾倍」「過半」）。算法與原始數字放當頁 `notes`，報告寫在同一節；合計、差額、占比與成長率寫成「計算：」算式，由驗收器驗算。驗收器不掃中文數字，「幾倍」「過半」這類說法要自己核對。需要觀眾看見時寫 `sources.more`。`sources.more` 會上投影片，`notes` 不會；格式見 [驗收說明](evals/README.md)。

## 簡報流程

以下指令從 skill 根目錄執行；需要 Node 22 以上，缺少 `node_modules` 時執行 `npm ci`。下文以 `out/` 代稱輸出資料夾：成品放使用者當下的專案資料夾，不放進 skill 自己的資料夾；`script.md` 換成本次原稿。此流程適用於內容可重組的簡報；只換樣式走既有檔案流程。

1. 讀文字稿，確認聽眾及其先備知識、目的、可用數字、來源與資料缺口，依原則 6 決定解釋深度。使用者說明的背景優先；聽眾或目的不明且會改變取捨時，先問一次。
2. 選合適的骨架，寫故事線和每頁一句結論。
   - 原稿是報告、文章、資料或會議紀錄等素材，使用者沒指定要講哪一點：先挑一個讀者在意、原稿本身答得出來的問題，答案就是整份的主張；只留推進這個答案的頁面，其餘不放。答案須是原稿寫出的；要靠原稿沒給的原因或結論才答得出的問題，就換一題。
   - 原稿是已定稿的講稿或大綱：內容照用，不刪減。
   - 使用者已經說了要看什麼：範圍照他說的，不另外選題，也不因此刪減；報告流程也一樣。
3. 依 [版型說明](references/layouts.md)挑支撐結論的版型，並依 [圖表選單](references/charts.md)主動判斷是否適合用圖。
4. 寫 `out/story.json`，每張內容頁在 `notes` 放 1～3 句講稿（要說的話與底氣防線），計算另列；現場上台簡報可直接運用高階主管混合模式（`evidence` 右欄雙層重點 `points: [{lead, body}]`、`panels` 雙視覺並排、`scorecard` 座標判讀、`flow` 雙層遞進卡 `pairs` 與 `build: true` 0.25 秒逐項淡入）；口徑界線收進 `lede`、`sources.more` 或 `footnotes`；閱讀型簡報把完整論述寫在頁面上。執行 `node evals/check.mjs out/story.json script.md` 核對；範例：`node evals/check.mjs examples/story.json evals/fixtures/example-script.md`。
5. 執行 `node scripts/pptx.js out/story.json out/deck.pptx` 建檔；需要上台交付三件組時加 `--variants`，一次產出動畫版、無動畫備援版（`_無動畫.pptx`）與無備忘散發版（`_無備忘稿.pptx`，`Notes=0`）。
6. 用預設設計層時，執行 `node evals/page-audit.mjs out/deck.pptx --story out/story.json --check` 逐頁稽核：字級種類、對齊格線、線寬、用色、去色後的層級任何一項不過就以結束碼 1 結束並列出頁碼，修到通過再往下。判讀與例外見[逐頁稽核](evals/README.md#逐頁稽核)。
7. 依 [預覽與交付](references/layouts.md#預覽與交付)執行 `node scripts/preview.js out/deck.pptx out/preview`；輸出 `page-N.png`、`sheet.png`（整份概覽）、`deck.pdf`。0 項容量警告只代表未偵測到溢出，仍逐頁找孤字與不均勻換行。
8. 依警告和預覽修正最弱的一頁，再重建、重驗。能派 subagent 時，可請不同 subagent 對照原稿與需求，分別檢查數字、版面和敘事（含標題是否比原稿強），再整合修正。交付集中列：核心判斷、第 2 步有選題時選定的問題與未放入的原稿內容、缺資料／未完成頁、最弱頁修改前後及原因、哪些圖為原生可編輯／SVG，再依〈交付證據〉回報。編輯限制見 [設計差異](docs/design-diff.md)。

## 交付證據

簡報、報告與既有檔案都分列兩層結果，寫明完成、未驗或受阻及其依據：

1. **程式核對**：生成、原稿數字對照、容量與警告；通過不代表完整事實查核或實際可讀。
2. **實際預覽**：列出軟體、觀看條件與已查看的頁面；檢查遮擋、換行、來源及同頁／同節限制。現場版記錄顯示尺寸與觀看距離，閱讀版檢查 A4 縮印，HTML 檢查窄螢幕，PDF 檢查圖說與來源小字。未實測的項目標未驗。

原生圖表能否在 PowerPoint 改數值、目標讀者能否說明結論與理由，要有人實際試過才算數。沒人試過時，交付最後用一行請使用者確認這兩件事。

檢查（含 subagent）之後又改過的頁或節，交付前再對照原稿查一次；先前派過 subagent 就交回同一類檢查。交付說明列出這些頁、由誰複查及結果。

外部程式不可用時保留已完成產物，列明受阻原因與未驗項目。密度警告先查該頁內容在原稿已有的理由、定義或限制是否漏寫，再評估併頁、元件拆分或重排；內容完整且留白有助閱讀時記錄理由，維持既有警告，不以補造或重複內容消除提示。量測差異見[簡報填滿](references/layouts.md#填滿與頁數)及 [PDF 警告](references/report.md#警告)。

## 設計層與驗證

預設設計層用色克制：版面結構像黑白印刷，層級靠字級、留白和六階灰；專色只蓋在結論上；顏色只留給需要分辨類別的圖。

- **專色一頁最多 2 處**，像蓋章：用在主張點名的數據、當前步驟或建議選項；沒有焦點可以整頁無藍。`focus`、`recommended`、`kpi` 主數字與圖表焦點都算，超過時建檔警告、`check.mjs` 不通過，算法見[版型說明](references/layouts.md#整份簡報與共通欄位)。
- **類別色只給分辨類別的圖**：比例、組成、多條折線這類圖預設用四個低彩度類別色，超過 4 類併入灰色的「其他」；單一系列、排行、有先後的資料維持灰階。整份要印成黑白時，在該圖加 `"palette": "ink"` 改用灰階加直接標籤。
- **自畫圖只用設計層的顏色**，不用漸層與陰影，否則建檔失敗；圖的顏色本身就是內容時加 `"palette": "source"`。
- 字級只有五級、一頁最多 4 級，線寬三種；這些由引擎處理，放不下時改內容，不調字級。

預覽時將代表頁轉灰階，核對直接標籤、位置與粗細能否保住關鍵差異。規則的理由、切換設計層與檢查自訂配色見 [設計層說明](design/README.md)。逐頁檢查判斷、數字、單位、期間、來源、缺值、遮擋與閱讀順序；也查每張圖比較的是否為同類、可比較的項目，以及同一組數字有沒有在相鄰的段落、圖與表重複。驗收器會對舞台稽核腔、相鄰重複版型、連三頁純文字或概念圖、概念頁超過內容頁三分之一、圖解標籤對不回原稿發出軟警告，語意準確度仍須人工核對。

## 套用到既有檔案

先讀 [格式與保留原則](references/formats.md)，在副本上只換目標圖表或圖片。
Office 檔可用 `node scripts/extract.js 原檔 out.json` 擷取文字、表格與可讀的圖表快取。
交付時說明修改範圍、數據來源、讀不到的部分與實際預覽方式。
