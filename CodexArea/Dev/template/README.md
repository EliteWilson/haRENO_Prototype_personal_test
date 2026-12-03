# HaRENO 區塊開發

使用 Live Server 開啟 Dev/_test_index.html。首頁與商品頁透過 hash 導覽，在同一個頁面切換。

每個 HTML 是單檔模板，同層包含 template、style，以及需要的 script。components.js 先載入所有模板與樣式，再初始化模板程式，最後啟動共用 main.js 路由。script 可以使用 root 查詢目前模板。

CSS 用 :where([data-template="03"]) 等標記限定作用範圍。數字 id 會補成兩碼，英文字母維持原樣。圖片路徑以 Dev 入口頁為基準。

## 模板順序

首頁依序為 03-story、a-smile、b-brand-banner、04-about、05-craft、06-life、07-home-products、16-footer。

商品頁依序為 09-products、10-features、11-comparison、12-voices、13-usage、14-faq、15-channels。

00-global-header 與 01-mobile-nav 為共用導覽，02-home-view 與 08-product-view 為兩個頁面容器。

## 素材

網站圖片統一保存在 Dev/assets/image，主要素材分為 home 與 product。兩張使用者頭像由提供的產品 PC 設計稿擷取，保存在 assets/image/design；共用牙刷特效素材與比較影片封面位於 assets/image。原 assets/images 中未使用的舊版圖片已移除。

## 響應式版面

採手機優先，主要在 768、1024、1440px 改變欄位與間距，430px 以流動字級和寬度銜接。三亮點為五張內容的一個 sticky 橫向區塊，黃色標題固定。第5張合併放大照片與兩種刷毛比較圖。滾輪同一段手勢只切換一張，觸控上下／左右滑動與滑鼠拖曳後吸附到相鄰一張；首尾向外滑動可離開區塊。支援分頁按鈕與方向鍵，吸附過渡約420ms，減少動態時直接到位。

首頁頂部首次載入時播放原版白色三角形展開動畫，過程鎖定捲動；以 sessionStorage 的 hareno:opening-seen 記錄本分頁已顯示，重新整理與返回首頁不再播放。商品頁與已恢復捲動位置時略過開場。FV 使用同一支牙刷沿抬升、側移的弧線從橫躺轉為直立，往上捲可回復。牙刷尖端對齊藍色裝飾中心，手機與桌面皆使用抬升與側移軌跡。以 150ms 時間常數平滑追隨捲動，停下後繼續收斂到位，藍色區塊以實際到位為觸發條件。牙刷到終點後，smile-blue 才以 720ms 從左側滑入；每次頁面載入僅進場一次，回捲與路由切換都維持顯示。數字區完整進入視窗並停留 500ms 後播放 1.7 秒計數，每次載入僅播放一次。刷字特效由網址參數 ?contentBrush=true 啟用，未加參數時停用；尚未替現有模板加上 data-brush。比較影片使用 product/video.mp4，隱藏控制列、靜音自動循環播放。FAQ 僅最後一題預設展開，其餘預設收合，可個別切換。

## 版本紀錄

含刷字特效的完整版本已保存於 CodexArea/brush-effects-TestVer。修改前模板位於 forTest/00 至 16，各版本依原先規則遞增。a、b 為本次新增區塊。

後續持續修改 Dev 的同一份模板，使用者說「紀錄」時才建立下一個版本。Demo 由使用者手動更新，首次套用單檔模板需一併同步新版 components.js、main.css、main.js、入口結構與素材。

## 通路連結

通路網址依使用者指定：id9 momo 為15704461商品頁，id15 momo 為15831382商品頁，FAQ momo 為HaRENO品牌搜尋頁（各自保留指定查詢參數）。所有Shopee入口統一為161245235/52418297287商品頁。POYA與日本好買尚未提供上架連結，以不可點擊標示呈現；FAQ上架資訊待公告。


## 內容刷洗效果

網址加上 `?contentBrush=true` 才啟用效果；未帶參數或設為 `false` 時停用，內容保持可見。若已有其他查詢參數，使用 `&contentBrush=true`；參數必須放在 `#products` 等錨點之前。只有帶有 `data-brush="a"` 至 `"e"` 的元素才會套用。現有正式模板尚未加上標記。

```html
<p data-brush="a" data-brush-scope="container"
   data-brush-duration="1.5" data-brush-delay="0.2"
   data-brush-repeat="2">要刷出來的內容</p>
```

- `data-brush`：a 來回、b 短距震動、c 環繞、d 鋸齒、e 自由刷洗。
- `data-brush-scope`：container 整個容器（預設）；lines 逐行。
- `data-brush-duration`：刷洗時間，單位秒，預設 1.5；亦支援 `data-brush-time`，兩者並存時 duration 優先。
- `data-brush-delay`：進入視窗後的延遲秒數，預設 0。
- `data-brush-shine`：none（預設，不閃光）、alpha（文字／圖片遮罩掃光）、container（容器掃光）。
- `data-brush-repeat`：每次效果的刷洗循環數，1～3，預設 2；不是每次捲入都重播。

刷洗結束後預設只播放450ms淡入，不閃光。指定 container 時淡入＋微光約1.25秒，alpha 約1秒，不包含在 duration 裡。每個元素預設播放一次；離開視窗暫停。系統偏好減少動態時直接顯示內容。模板掛載前或停用 JS 時不隱藏內容。

互動參數測試頁：CodexArea/PlayGround/brush-text/container.html。變更參數會重播，也可點「重播」。Dev 與測試頁共用同一份效果程式，皆依各自網址的 contentBrush 參數控制；測試頁上方提供啟用與關閉連結。

Alpha 微光支援圖片與文字＋圖片容器：在 img 或容器本身設定 `data-brush-shine="alpha"`，搭配 `data-brush-scope="container"`，微光與亮星會依圖片的 Alpha 遮罩限制在不透明像素內；牙刷移動與泡泡仍使用容器範圍。未設定或設為 `none` 時不播放微光；`container` 保留容器掃光。

刷字特效層為 z-index 50，低於 header 的100及手機選單的90。Alpha 掃光採白色與中性淺銀灰反光，讓白色 logo 也有可辨識的變化，且仍限制在圖片 Alpha 與文字筆畫內。

商品卡使用原有 li::before 的 ✓，不加入 SVG、不改版面。依左1、左2、右1、右2順序，每項間隔500ms顯示；方框保持可見。下一項尚未進入視窗時等待捲入，減少動態或未啟用JS時全部顯示。

Alpha 四款獨立展示頁：CodexArea/PlayGround/alpha-shine/index.html，可切換白色 PNG、灰色 PNG、文字＋圖片及背景，逐款重播比較。展示樣式尚未取代 Dev 的效果，選定後再整合。

id7 通路依新版設計：PC 左側為四個圖標2×2，置於商品標題上方；手機橫排。id9 PC與手機均顯示 Shopee、momo、POYA、日本好買四個通路，順序一致。

id15 PC與手機皆顯示四個通路（Shopee、momo、POYA、日本好買）；PC為2×2。按鈕內通路標示置中、右側固定箭頭欄，箭頭每1.8秒輕移3px並回位；減少動態時停用循環動畫。

刷字小牙刷素材：_test_index.html 以 link rel="preload" as="image" 提前載入 assets/image/hero-toothbrush.png。引擎共用已解碼的圖片快取，準備好才開始動畫；載入失敗或等待超過10秒時直接顯示內容，避免文字持續隱藏。

id10 觸控接管條件：區塊完整貼齊header下方並能完整容納於視窗後，新的拖曳手勢才啟用磁吸。尚未抵達時使用原生垂直捲動；從外部開始並跨入區塊的手勢不會中途被接管。不再於一般scrollend時自動跳到分頁。
