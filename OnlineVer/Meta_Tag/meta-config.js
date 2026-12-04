/* Meta 追蹤設定：只需在這裡調整 Pixel、次數範圍與按鈕位置。 */
window.HaMetaConfig = {
  pixelId: "1656035829601146", // 正式 ID
  oncePer: "session", // session：同一分頁含重整只一次；page：每次載入重新計算
  autoConfig: false, // 官方手動模式，不額外自動收集按鈕事件
  checkoutChannels: ["momo", "shopee", "jpselections", "poya"], // 登記購買事件通路；有效 HTTPS 連結符合下方白名單後，才送 InitiateCheckout

  // 通路網址白名單。momo、Shopee、日本好愛買已啟用；寶雅先登記識別與事件，暫不發送。
  // 寶雅啟用時：將頁面中的佔位元素換成 <a href="https://...">，並在 poya 填入實際連結網域。
  channels: {
    momo: ["www.momoshop.com.tw", "momoshop.com.tw"],
    shopee: ["shopee.tw", "www.shopee.tw"],
    jpselections: ["www.jpselections.com", "jpselections.com"],
    poya: [], // 尚未提供連結與網域，保持空白即不發送寶雅事件
  },

  // area 統一小寫：hp＝首頁、product＝商品、faq＝常見問題、footer＝頁尾導購。
  // selector 是區塊；buttons 是該區塊內各通路的 CSS 選擇器。
  // button_id 自動組成：area + variant（若有）+ 通路；既有 ID 維持不變。
  groups: [
    // 首頁 HP（ID7）
    {
      area: "hp",
      selector: '[data-template="07"] .home-shops',
      buttons: {
        shopee: "> :nth-child(1)",
        momo: "> :nth-child(2)",
        poya: "> :nth-child(3)",
        jpselections: "> :nth-child(4)",
      },
    },
    // 商品：柔軟款（ID9）
    {
      area: "product",
      variant: "soft",
      selector: '[data-template="09"] .product-choice.soft',
      buttons: {
        shopee: ".shop-shopee",
        momo: ".shop-momo",
        poya: ".shop-poya",
        jpselections: ".shop-jpselections",
      },
    },
    // 商品：經典款（ID9）
    {
      area: "product",
      variant: "classic",
      selector: '[data-template="09"] .product-choice.classic',
      buttons: {
        shopee: ".shop-shopee",
        momo: ".shop-momo",
        poya: ".shop-poya",
        jpselections: ".shop-jpselections",
      },
    },
    // 常見問題 FAQ（ID14）
    {
      area: "faq",
      selector: '[data-template="14"] .faq-answer',
      buttons: {
        momo: 'a[href*="momoshop.com.tw/"]',
        shopee: 'a[href*="shopee.tw/"]',
        jpselections: 'a[href*="jpselections.com/"]',
        poya: ".channel-label",
      },
    },
    // 頁尾導購 FOOTER（ID15）
    {
      area: "footer",
      selector: '[data-template="15"]',
      buttons: {
        shopee: ".shop-shopee",
        momo: ".shop-momo",
        poya: ".shop-poya",
        jpselections: ".shop-jpselections",
      },
    },
  ],
};
