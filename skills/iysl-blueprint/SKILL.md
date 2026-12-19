---
name: iysl-blueprint
description: Create finished PowerPoint decks with editable charts and HTML/PDF reports from scripts, outlines or meeting notes. Use Blueprint style for these deliverables or to restyle specified charts or images in PowerPoint, Word, Excel, HTML or SVG; Blueprint is the default style when the user names no other style. Also use when supplied data should become a finished standalone SVG evidence chart for a presentation or report, with a clear takeaway and source. General charting, exploratory analysis, software or architecture blueprints, design-system maintenance, outlines and image-prompt decks are outside scope.
metadata:
  compatibility: PPTX assembly requires Node.js 22 or later and npm (run npm ci once in the skill folder); the SVG chart renderer alone needs only Node.js. LibreOffice or PowerPoint (Mac or Windows) is optional for page previews; report PDFs need Chrome, Edge, Chromium or Brave.
---

# Blueprint

先確認讀者要理解什麼或做什麼決定。沿用已知的讀者背景、目的與交付格式，只有缺口會實質改變取捨時才集中詢問。

## 先分流

- **只換樣式**時依[既有檔案流程](references/formats.md)在副本上修改指定圖表或圖片，保留原文、頁序、公式與可編輯內容。Office 擷取可能只有快取，無法靠它還原整份檔案。
- **簡報**有人上台講用現場版 `present`，內容頁的 `notes` 寫講稿。會前寄出、讓人逐頁比較證據時，用[閱讀型簡報](references/layouts.md#閱讀型簡報)，在 `story.json` 根層填 `"mode": "read"`，完整論述放在頁面上。
- **主管簡報**給總經理、高階主管、經營會議或董事會的新稿與內容重整，先讀[主管簡報的規劃與審查](references/executive.md)，再寫故事稿。架構未定時推演不同講法，交付最適合這位讀者的版本；已定案就沿用。只換樣式或局部改字時不重做規劃。
- **報告**適合連續閱讀與轉寄。沒指定格式也看不出有上台需求時，依[報告流程](references/report.md)做 `"layout": "web"` 的 HTML。要列印或 PDF 時用預設報告版型。
- **單張圖**依[圖表選單](references/charts.md)交付獨立 SVG 和可重產的圖表 JSON，保留已知單位、期間、來源與判讀限制。

## 讓讀者帶走什麼

想像散會後，有人拿這份簡報轉述給沒到場的同事。他最容易說錯哪一句？先把能防止誤讀的那個比較、例外或原件放到眼前。從內容決定怎麼講，再用下方規格製作，讓讀者看到完整的故事。推演過的備選架構、版型名稱與檢查過程留在製作端。

**先決定要說什麼。** 定稿講稿、大綱與使用者指定的範圍照用，不擅自刪減。可重組的素材若未指定主題，就選一個讀者在意、原稿答得出的問題，只留推進答案的內容。連讀各頁標題，確認論點一路接得起來。在需要 `claim` 的版型寫下這頁最值得知道的事。懸而未決的問題可以直接問，別把未知寫成定論。主題可放 `kicker`。

**讓讀者看得懂證據。** 依先備知識決定解釋深度，陌生概念在第一次需要時就說清楚。會改變判斷的前提（如試算、小樣本或不同統計範圍）緊鄰結論。細節視需要放在 `lede`、來源列、註腳或講稿。

**讓內容決定構圖。** 依[版型說明](references/layouts.md)和[圖表選單](references/charts.md)選擇。看趨勢或差距用圖，查數值用表，位置、連線或層級本身能解釋關係時用[概念圖解](references/charts.md#概念圖解)。一句話能講清楚就用文字。跨頁比較同一問題時，沿用名稱、順序、單位、尺度與圖型。

**先想好第一眼該看哪裡。** 保留企業配色，封面與章節、內頁標題與一句話頁沿用全球藍，小標與正文用墨黑，色值以設計層為準。用黑灰、字級和留白建立層次，需要讀者停下來看的證據才加深藍強調。寫故事稿時，若讀者需要先找到某條線或某個項目，在支援的圖上明填 `visual.focus`。如果要追蹤多條交錯的線，保留各系列的辨識度。圖上難以強調的關鍵數字可放右欄 `metric`。未決的選項不要標成建議。

## 資料底線

- 標題和圖解都要有原稿依據。保留範圍、轉折和不確定性，不補造數字、因果、順序、期限或負責人。沒有數據就不用定量圖。每頁填 `sources.source`，虛構稿註明「虛構示意資料」。
- 0 是觀察值。論證需要但原稿沒給的數字用 `null`，在來源列說明缺口。須原位標「未提供」時，選表格或支援缺值標記的版型。無關的選填格直接省略。
- 自行推導的數字與文字比例都要能重算。簡報在當頁 `notes` 列原值與算法，要讓讀者看到就用 `sources.more`。報告放在同一節。合計、差額、占比和成長率依[驗收說明](evals/README.md)寫明算式，如「計算：1,200 − 800 = 400」。中文數詞、倍數和「過半」等說法自行核對。
- 差額預設墨色。只有好壞方向明確才填 `better: "higher"` 或 `"lower"`，純比較可填 `"neutral"`。比例圖超過四個類別時，依原稿決定是否合併並命名，或換圖保留全部資料。

## 簡報流程

從 skill 根目錄執行，需 Node.js 22 以上，缺少相依套件時執行 `npm ci`。把 `out/` 換成使用者專案的輸出資料夾，`script.md` 換成本次原稿。

1. 寫 `out/story.json`，執行 `node evals/check.mjs out/story.json script.md`。對照原稿逐項核對數字對應的指標、期間、系列、單位與分母。驗收器能查數字是否出現及部分算式，抓不到兩組數字對調。
2. 用 `node scripts/pptx.js out/story.json out/deck.pptx` 建檔。查看落版表，[自動落版](references/layouts.md#自動落版)的選擇不適合時明填 `side` 或 `palette`。需要動畫、無動畫備援與無備忘散發三件組時加 `--variants`。
3. 依[預覽與交付](references/layouts.md#預覽與交付)執行 `node scripts/preview.js out/deck.pptx out/preview`。先看 `sheet.png`，再逐頁看 `page-N.png`。有問題才修改，改過的頁面重建、重驗並對照原稿。
4. 主管簡報交付前，依[三個審查角度](references/executive.md)分別檢查理解、專業正確性與表達。先只看投影片，確認不聽講稿也能掌握結論和限制，再修正並重驗。

預覽時問三件事。

- 第一眼落在哪裡？標題點名的項目與數字能在當頁找到，證據撐得起結論嗎？
- 顏色與刻度有沒有誤導？核對跨頁顏色、單位及橫軸間距。等距折線只放等距觀測點。深藍同時代表類別與結論時，可用 `"palette": "ink"`。
- 版面好讀嗎？檢查標籤壓線、換行、遮擋、留白與閱讀順序。放不下先重排或拆頁，保留必要前提，不逐頁縮字或為填滿而補字。

## 交付證據

交付成品與可重產的原稿（簡報附 `story.json`），簡述重要取捨、材料中未納入的重要內容、缺口與影響使用的限制。若用原生圖表，提醒在 PowerPoint 改數值時標題、右欄和差額不會同步，應修改故事稿重產。詳見[編輯限制](docs/design-diff.md)。

區分程式核對與實際預覽，說明用什麼軟體看過哪些頁面。簡報只認 PowerPoint 或 LibreOffice 真實算繪，沒跑的頁面標「未經真實算繪驗證」。HTML 檢查窄螢幕，PDF 檢查分頁與小字。外部工具受阻時保留已完成產物並說明未驗範圍。未經實測，別宣稱讀者理解或原生編輯已驗證。

[設計層說明](design/README.md)列出各媒介字級、配色與自訂方式。自畫圖只用設計層顏色，不加漸層或陰影。顏色本身就是資料時用 `"palette": "source"`。
