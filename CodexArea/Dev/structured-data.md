# 網站結構化資料

位置：`_test_index.html` 的 `<head>`，`id="site-structured-data"` 的 JSON-LD 區塊。直接嵌入 HTML，不需額外 JS，也不影響畫面與 Meta Pixel。

使用正式網址 `https://www.hareno.tw/`，包含：

- `Organization`：頁尾明列的管理公司、電話、Email、地址。
- `Brand`：HaRENO 品牌、Logo、Facebook 與 Instagram。
- `WebSite`／`WebPage`：網站名稱、語言、簡介及內容關聯。
- `ItemList`／`Product`：柔軟款與經典款，使用既有名稱、圖片與刷毛說明。
- `FAQPage`：對應 ID14 的四組問答。

首頁與商品內容使用同一 HTML，透過 hash 切換；因此共用一份資料，以 `@id` 關聯內容，不將 hash 當成獨立可索引網頁。

更新 FAQ、商品或聯絡資料時，請同步更新這段 JSON-LD。`build_beta.py` 會保留它，之後轉 Beta 不需另外掛載。

商品頁沒有售價、庫存及具名評分資料，因此未填入 `offers`、`review` 或 `aggregateRating`。目前產品標記用於描述商品，不符合 Google 商品複合式搜尋結果的完整條件；請勿以虛構價格或評分補齊。

FAQ 標記保留問答語意，不代表會顯示 Google FAQ 複合式搜尋結果。Google 已於 2026 年 5 月停止這項搜尋呈現。

上線後可用 Schema.org Validator 檢查結構，再透過 Search Console 的網址審查確認 Google 可讀取。Basic 驗證尚未解除時，搜尋引擎無法直接抓取受保護頁面。

參考：

- https://developers.google.com/search/docs/appearance/structured-data/organization
- https://developers.google.com/search/docs/appearance/site-names
- https://developers.google.com/search/docs/appearance/structured-data/product-snippet
- https://developers.google.com/search/updates
- https://validator.schema.org/
