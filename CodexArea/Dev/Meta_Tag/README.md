# Meta 追蹤設定（Dev）

測試 Pixel：`348512552851895`。正式 Pixel：`1656035829601146`，尚未切換。
Dev 已引入 config → base → events。Beta_v9 不包含本次調整；Beta_v10 已同步路由 PageView 修正與 Console 診斷。

## 三個檔案

- `meta-config.js`：Pixel ID、只觸發一次的範圍、通路白名單、五組按鈕位置。
- `meta-base.js`：官方 SDK、PageView、共用防重複紀錄及載入診斷。
- `meta-events.js`：辨識按鈕，先呼叫事件再由瀏覽器開啟原連結。

## 次數規則

目前 `oncePer: "session"`：以同一個分頁為範圍，含重新整理；關閉分頁後一般重新計算。瀏覽器復原分頁可能保留 sessionStorage；另開頁面若由 opener 複製 sessionStorage 也可能繼承狀態。
若希望重新整理後可重送，將設定改成 `oncePer: "page"`。
記錄依 Pixel ID、網站路徑及 dry-run／實際傳送分開，避免測試互相干擾。儲存功能不可用時退回該次載入的記憶體紀錄。

- 首次由首頁載入：`PageView { page_name: "hp" }` 一次。
- 首次進入商品頁（含 features／faq／channels 等商品頁錨點）：`PageView { page_name: "product" }` 再一次。
- 兩頁來回、同頁錨點、重複 route 通知都不再重送。
- 直接載入 #products／#faq 等商品頁：只計商品頁一次，不額外計未瀏覽的首頁。
- 每個 button_id 的 InitiateCheckout 只呼叫一次；重複點擊仍正常開啟購物網站。
- 同通路不同位置與不同款式分開計，例如 hp_momo 與 product_soft_momo 各可一次。
- JavaScript 關閉時的 noscript 備援仍是每次文件載入一次，無法使用 JS 的分頁去重。

去重限制的是「程式呼叫次數」，不是後台確認收件。佇列中的事件也占一次；若先前因流量權限被擋，權限修正後請重設測試再重新整理，避免舊紀錄抑制重測。

## config 怎麼讀

- `pixelId`：事件送去哪組 Pixel。
- `oncePer`：session／page，控制重新整理是否重新計算。
- `autoConfig`：預設 false，使用官方手動模式，不額外自動收集按鈕與頁面中繼資料。
- `checkoutChannels`：只有 momo、shopee 發送 InitiateCheckout。
- `channels`：各通路允許的 hostname。
- `groups`：依位置分五組；每組的 selector 指區塊，buttons 指區塊內的通路元素。
- `area`：統一小寫 hp（首頁 HP）、product、faq、footer。
- `variant`：商品組才有，soft／classic。

button_id 自動組成 `area + variant（若有）+ 通路`；既有識別名稱維持不變。
目前 20 個位置、15 個可點擊通路連結，其中 10 個 momo／Shopee 按鈕會送出購買事件；日本好愛買與 POYA 保留識別但不送此事件。
footer 指 ID15 頁尾導購，不是 ID16 公司資訊。

## 送出的資料

```js
fbq("trackSingle", "348512552851895", "InitiateCheckout", {
  content_name: "momo",
  button_id: "product_soft_momo",
  location: "product",
  template_id: "09",
  product_variant: "soft",
  destination_url: "https://www.momoshop.com.tw/product/15704461?..."
});
```

使用官方 trackSingle 只送至設定的 Pixel；不是任意 Beacon。按鈕識別不等於使用者識別、每次事件的 eventID 或實際成交。

## 測試與診斷

- Dev：`http://127.0.0.1:5500/CodexArea/Dev/_test_index.html?metaDryRun=true`
- `?metaDryRun=true`：只在本機紀錄，不載入 SDK，不向 Meta 傳送。
- `?metaDebug=true`：正常呼叫 SDK 並顯示紀錄。
- `Meta_Tag/test.html`：簡化測試頁，預設 dry-run，提供明確的重設測試按鈕。

```js
HaMeta.history             // 實際呼叫紀錄，不記錄被去重擋下的點擊
HaMeta.diagnostics()       // SDK 狀態與已計算的目標
HaMetaEvents.links         // 由簡潔 config 展開的完整識別表
HaMeta.resetOnce(); location.reload(); // 手動清除本分頁／此模式的去重紀錄後重測
```

queued＝等待 SDK；sdk-called＝已呼叫 SDK；兩者都不代表 Meta 已收到。
SDK 狀態有 pending、ready、load-error、loaded-without-api、disabled-dry-run。
自動配置關閉不會限制別的外掛／GTM／後台額外安裝碼；若仍有額外 PageView，需檢查事件來源。Live Server 重新載入時，以目前 session 規則不再重送相同目標。

Meta 流量權限必須允許實際測試網域。曾在官方 SDK 看到測試 Pixel 對 127.0.0.1 的 traffic permission 警告；不應偽造來源或用 Beacon 繞過。後台實際收件仍需 Events Manager 確認。

## 打包

`build_beta.py` 會帶入三支 runtime JS 與 noscript，測試頁／測試程式／本文不會放進 Beta。

## 官方參考

- [Base code](https://developers.facebook.com/documentation/meta-pixel/get-started)
- [trackSingle 與手動模式 autoConfig](https://developers.facebook.com/documentation/meta-pixel/advanced)
- [Meta 流量權限](https://www.facebook.com/business/help/572690630080597)

## 本機驗證紀錄（2026-12-02）

`test_meta.py` 已通過：首頁→商品頁各一次、錨點／重複 route 不重送、10 個按鈕各一次、重複點擊／鍵盤／中鍵不重送但保留導向、重整保留 session 狀態、手動重設、直接商品／FAQ 進入、page 模式重整可重送、dry-run 與 live 記錄隔離、官方手動模式設定先於 init、trackSingle 指向正確 Pixel、SDK 載入失敗與 sessionStorage 不可用時的處理。
驗證使用模擬 SDK／阻擋外部請求，沒有傳送真實 Meta 事件，瀏覽器 JS 錯誤 0。

## PageView 路由修正與固定 Console 紀錄

`autoConfig: false` 與 SDK 的 history PageView 追蹤是不同設定。網站會使用 pushState／replaceState；已在 SDK 初始化前加上 `fbq.disablePushState = true`，虛擬頁面只由手動去重規則送出。

前一版測試只計算手動呼叫，漏了 SDK 自動路由來源。現在測試 SDK 另模擬 history 行為：移除這個設定會重現「手動只有兩筆，但 SDK 有額外 PageView」；加回設定後 40 次路由切換與 History API／返回事件測試只保留兩筆。

Console 不需加參數即會顯示：
- `[HaMeta][init]`：版本、SDK 狀態、同分頁已記錄的目標。
- `[HaMeta][request]`：每次申請追蹤的目標與參數。
- `[HaMeta][skip]`：已記錄，所以不送出；不是事件已傳送。
- `[HaMeta][call]`：實際呼叫 SDK／dry-run 模擬，含事件、完整參數與編號。
- `[HaMeta][stack]`：該次呼叫堆疊。
- `[HaMeta][sdk]`／`[HaMeta][error]`：SDK 狀態更新／呼叫錯誤。

版本標記為 `20261202-history-log-1`。Beta_v10 的 index 對三支 JS 加上版本參數以避免舊快取；上傳請同時更新 index.html 與 Meta_Tag。
舊的 sessionStorage 計數不會因換版本清除；需要從頭重測時，執行 `HaMeta.resetOnce(); location.reload();`。
Console 的 call 與 network 後台收件仍是不同階段；source=hareno-manual 用來區分本程式。外部安裝碼或 SDK 自動事件不會出現在 HaMeta.history。

[Meta 官方 GTM 範本的 Disable History Event Tracking](https://github.com/meta/GoogleTagManager-WebTemplate-For-FacebookPixel/blob/main/template.tpl)
