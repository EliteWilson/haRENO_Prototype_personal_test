# HaRENO 區塊元件

模板檔名以 `00`–`16` 排列，對應 `_test_index.html` 中 `<ha-template>` 的數字 `id="0"`–`id="16"`。

圖片已抽出為 `../assets/images/` 中的獨立檔案。模板中的 `src="assets/images/..."` 是以 `_test_index.html` 所在的 `Dev` 資料夾為基準解析，不是以模板檔自身為基準。

`_test_index.html` 用 `<ha-template>` 與內層的 `<template data-src="...">` 引用本資料夾的 HTML 片段。每個片段都有一個原生 `<template>` 根節點；可直接編輯對應區塊的內容。`02-home-view.html` 和 `08-product-view.html` 的 `<slot>` 代表其下方各區塊的插入位置。

首頁順序：`03-story.html`、`04-about.html`、`05-craft.html`、`06-life.html`、`07-home-products.html`。

商品頁順序：`09-products.html`、`10-features.html`、`11-comparison.html`、`12-voices.html`、`13-usage.html`、`14-faq.html`、`15-channels.html`、`16-footer.html`。導覽另外放在 `00-global-header.html` 和 `01-mobile-nav.html`。

CSS 維持在 `../main.css`。原樣式的通用變數、排版與響應式規則有跨區塊依賴，拆入各元件會增加覆蓋順序和重複規則的維護成本。JavaScript 維持在 `../main.js`，其中路由、捲動動畫、觀察器及事件處理橫跨多個區塊。`components.js` 只負責載入模板，並在所有元件插入 DOM 後才載入 `main.js`。

手機選單的專用樣式在 `../mobile-menu.css`，只於 700px 以下生效。開場區由 `03-story.html` 的主選單品牌與漢堡按鈕控制；離開開場區後改由 `00-global-header.html` 接手。兩個按鈕共用 `01-mobile-nav.html` 的黃色圓形擴散選單，開關狀態由 `../main.js` 同步。桌面版仍使用原本的主選單。

手機選單開啟且已離開 story 時，固定導覽列改為左藍右黃的斜切背景。選單主要文字對齊當前 Logo 的左側位置，標題使用 16–24px 的 clamp 字級，選單頂部內距為 12px。手機 story 箭頭以實際高度計算約 120° 尖角；視窗尺寸變化時才重新計算裁切參數。

`05-craft.html` 的兩張工廠圖片個別使用原有 reveal 觀察器，進入視窗後分別延後 0.5 秒、1 秒顯示，避免手機版尚未看到圖片就先播完。

`second-copy` 的動畫在 `../second-copy.css`：白色膏體先鋪開，文字再從上下交錯入場，不使用模糊或淡入。白底內距為上下 12px、左右 16px。`../main.js` 會將文案垂直中心對齊原圖刷毛中心，桌面放在右側黃色區域中央，手機保留至少 12px 刷毛間距。播放順序為牙刷擺正、三角形進場、牙膏與文字；回捲到前段會重設，因此可以再次觸發。

開場的 `.arc-copy` 在桌面與平板使用流動的字級與定位：依視窗寬高、初始刷頭上緣與文字字級計算 top，移除 900px 處的固定百分比切換。牙刷擺正後，其刷毛中心與白色文案中心均對齊藍色箭頭尖端（stage 高度的 50%），不再分別寫死手機與桌面的最終 top。

牙刷在故事有效捲動距離約 56% 時完成擺正，比原先的 72% 提前，為後續三角形與牙膏動畫保留更多捲動空間。牙膏播放期間維持自由捲動；觸發點可在 `../main.js` 的 `brushScrollEnd` 調整。

`04-about.html` 的三個數字區塊完整進入視窗、且未被固定導覽列遮住後，持續停留 500ms 才開始計數。等待期間任一數字捲出視窗會取消延遲，重新完整進入時再計時；計數完成後不重播。

頁面以 `opening-pending` 暫停開場關鍵影格，待模板與初始路由完成後再決定是否播放。重新整理時透過 pagehide 保存的同頁捲動位置輔助瀏覽器恢復；只有 story 與視窗相交時才鎖定並播放開場，已離開 story 或商品頁則直接略過。捲動位置僅在離頁時寫入 sessionStorage，不在每次捲動時寫入。

由於瀏覽器對 `file://` 的 `fetch` 有限制，請在 `Dev` 資料夾執行 `python -m http.server 8000`，然後開啟 `http://localhost:8000/_test_index.html`。原本的 `index.html` 可獨立使用。
