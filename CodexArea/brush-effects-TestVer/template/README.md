# HaRENO 單檔模板

每份區塊檔案依序包含三個同層節點。

```html
<template>
  <section class="example">區塊內容</section>
</template>

<style>
  :where([data-template="03"]) .example {
    color: var(--blue);
  }
</style>

<script>
  const section = root.querySelector(".example");
  // 在這裡初始化區塊的互動。
</script>
```

沒有互動的區塊可省略 script。模板專用的 CSS 和 JS 直接在對應 HTML 修改。

## 載入與預覽

_test_index.html 引用共用 main.css 和 template/components.js，並排列各個 ha-template。模板編號維持 00–16，對應入口頁的 id 0–16。

components.js 載入各檔案的 template、style、script。所有模板及樣式就緒後，才逐一執行區塊的 script，最後啟動共用路由 main.js。請用 Live Server 開啟 Dev/_test_index.html。

## 樣式與程式作用範圍

載入器在每個 ha-template 設定 data-template="03" 等標記。專用選擇器使用 :where([data-template="03"]) 作為範圍，避免影響其他模板。body、html 的頁面狀態規則保留在負責該狀態的模板。

每份 script 各有獨立函式作用域，載入器提供 root（該模板的 ha-template）和 reduced（使用者是否偏好減少動畫）。用 root.querySelector 查找區塊內元素。跨區塊互動使用下列事件。

- ha:route 由 main.js 在頁面切換及定位後發出，各模板可重新計算顯示狀態。
- ha:leave-story 由 main.js 在進入商品頁時發出，id3 解除開場捲動鎖定。

main.css 保留全站顏色、字型、重設與 ha-template 的 display: contents。main.js 負責首頁／商品頁切換與共用錨點導向。

## 圖片與版本紀錄

圖片維持共用 Dev/assets/images/。模板內 src 與背景圖 url 都以入口頁所在的 Dev 為基準。

持續編輯 Dev/template 內的原檔，使用者說「紀錄」時才複製到 CodexArea/forTest。以 id3 為例，依序使用 03/03-story.html、03/03_1-story.html、03/03_2-story.html。

搬移到 Demo 時，先讓 Demo 具備相同的新版載入器、共用檔案、入口結構與素材路徑。完成這次基礎同步後，各模板的 HTML、專用 CSS 與 JS 可隨單一 HTML 一起替換。

## 共用牙刷文字效果

在文字元素設定 `data-brush="a"` 即可使用共用刷字效果。a 為來回刷洗，b 為細緻短刷，c 為繞圈拋光，d 為斜向交叉，e 為自由泡泡舞。標記保存在模板 HTML，實作共用 Dev/brush-effects.js、Dev/brush-effects.css 和牙刷圖片。

`data-brush-duration="1.5"` 以秒設定牙刷進場、刷洗與離場的總時間，預設 1.5 秒。`data-brush-time` 為相容別名，同時設定時以 duration 為準。支援正數與小數，無效值回到預設。刷洗結束後，文字另外以 0.45 秒淡入，再播放 0.7 秒微光。

`data-brush-delay="0.2"` 設定進入視窗後的等待秒數，預設 0。`data-brush-repeat="2"` 設定刷動循環次數，預設 2，範圍 1–3。重播時重新讀取設定，捲出視窗的暫停時間不計入播放時間。

載入器在模板與路由就緒後發出 ha:ready，刷字引擎才開始觀察文字。文字進入視窗、原有進場動畫穩定後播放，離開視窗暫停。

`data-brush-scope="container"` 使用整個元素的矩形範圍，這也是預設模式。可以將屬性加在包含標題與段落的 div，整組內容會一起刷洗及淡入。`data-brush-scope="lines"` 則逐行刷洗。刷毛會縮放及限制在所選範圍內。

多行測試頁位於 CodexArea/PlayGround/brush-text/container.html，提供四份 template 範例及範圍、時間、延遲、次數的調整控制。

_test_index.html 的 body 帶有 data-brush-debug 時，右下角提供定位線開關與可見文字重播。青框標出文字範圍，紅框標出刷毛範圍，紅點為刷毛中心，框上字母為效果代號。
