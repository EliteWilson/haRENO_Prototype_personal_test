# HaRENO Meta Pixel 測試規格

此資料夾記錄 Dev 的追蹤套件與規則。Dev `_test_index.html` 已引入三支 JS；本次未修改 Beta_v8。Beta_v8 保留其既有 `Meta_Tags` 三支 JS。

- 測試 Pixel ID：`348512552851895`（使用者提供）。
- 客戶正式 Pixel ID：`1656035829601146`，此套件尚未使用正式 ID。
- 唯一設定來源：`meta-config.js`。正式切換時更改 `pixelId`、`environment`，並同步 noscript ID。
- 此處 `environment: test` 只是標記；使用有效測試 Pixel 仍會送出真實事件。

## 檔案

- `meta-config.js`：Pixel ID、通路白名單、20 個固定位置識別與觸發規則。
- `meta-base.js`：官方 SDK loader、init、每次載入一次 PageView；重複引入會防重複初始化。
- `meta-events.js`：點擊委派、動態 template 支援、按鈕 data 屬性標記、事件 payload。
- `install-snippet.html`：可拷貝到 Dev 入口的引入範例；noscript 放在 body。
- `test.html`：以實際 Dev templates 的內容驗證 selector 與事件，預設 dry-run，不載入 Meta SDK。

## 觸發規則

1. 每次文件載入記錄一筆 `PageView`。首頁／商品頁是同一文件的 hash 切換，不額外重送。
2. 僅 momo 與 Shopee 的有效 HTTPS 購買連結，在滑鼠主鍵、觸控、鍵盤 Enter、或滑鼠中鍵開啟時送出 `InitiateCheckout`。
3. `content_name` 固定小寫 `momo`／`shopee`。
4. `location` 為小寫 `hp`、`faq`、`product`、`footer`；footer 指 ID15 商品頁尾導購，不是 ID16 公司資訊 footer。
5. 同通路不同位置有獨立 `button_id`；ID9 再分 `soft`／`classic`。同一個 DOM 按鈕在 PC/SP 共用相同 ID。
6. 附帶 `template_id`、`product_variant`、`destination_url`，URL 取自實際被點擊的連結，不改寫原網址。
7. 日本好愛買、POYA／poyabuy 也保留固定 ID；依先前客戶範圍，不替它們送出 `InitiateCheckout`。其中尚未上架的 span 不是可點擊購買按鈕，不會誤計。FAQ 的 POYA 實體門市純文字不是連結，不建立虛假按鈕。
8. 程式透過 DOM 位置與樣式 selector 分辨來源；不只靠目的 URL，所以柔軟款／經典款使用相同 URL 仍可分開。

## 按鈕識別表

| button_id | 位置／款式 | 通路 | 事件 |
|---|---|---|---|
| `hp_shopee` | hp / none | shopee | InitiateCheckout |
| `hp_momo` | hp / none | momo | InitiateCheckout |
| `hp_poya` | hp / none | poya | 保留識別，不送出事件 |
| `hp_japan` | hp / none | japan | 保留識別，不送出事件 |
| `product_soft_shopee` | product / soft | shopee | InitiateCheckout |
| `product_soft_momo` | product / soft | momo | InitiateCheckout |
| `product_soft_poya` | product / soft | poya | 保留識別，不送出事件 |
| `product_soft_japan` | product / soft | japan | 保留識別，不送出事件 |
| `product_classic_shopee` | product / classic | shopee | InitiateCheckout |
| `product_classic_momo` | product / classic | momo | InitiateCheckout |
| `product_classic_poya` | product / classic | poya | 保留識別，不送出事件 |
| `product_classic_japan` | product / classic | japan | 保留識別，不送出事件 |
| `faq_momo` | faq / none | momo | InitiateCheckout |
| `faq_shopee` | faq / none | shopee | InitiateCheckout |
| `faq_japan` | faq / none | japan | 保留識別，不送出事件 |
| `faq_poya` | faq / none | poya | 保留識別，不送出事件 |
| `footer_shopee` | footer / none | shopee | InitiateCheckout |
| `footer_momo` | footer / none | momo | InitiateCheckout |
| `footer_poya` | footer / none | poya | 保留識別，不送出事件 |
| `footer_japan` | footer / none | japan | 保留識別，不送出事件 |

10 個 momo／Shopee 可點擊連結送出事件；共 20 個通路位置保留識別，其中日本好愛買有 5 個有效連結，其餘為待上架標示。

## Event code 範例

```js
fbq('track', 'InitiateCheckout', {
  content_name: 'momo',
  button_id: 'product_soft_momo',
  location: 'product',
  template_id: '09',
  product_variant: 'soft',
  destination_url: 'https://www.momoshop.com.tw/product/15704461?...'
});
```

`button_id` 是自訂的「按鈕位置」參數，不是每次點擊的 eventID，不作使用者識別或去重。
不送 Purchase、金額或訂單資料：目前只知道使用者離站點擊，並不知道外站是否成交。

## 引入與開啟測試

Dev 入口可依 `install-snippet.html` 在 head 依序載入 config → base → events，三者均用 defer，順序不可打亂。
Dev 已引入這三支 JS，並在 body 加上 noscript PageView 備援。Beta 打包工具目前不會自動合併或複製這三個檔案；未來產出新 Beta 時仍須處理套件複製與路徑，避免 404。

Live Server：
- 本機 dry-run：`http://127.0.0.1:5500/CodexArea/Dev/Meta_Tag/test.html`
- 實際送至測試 Pixel：同頁 `?metaLive=true`；這個選項只由展示頁解讀。
- Dev：`?metaDryRun=true` 僅在本機紀錄，不載入 Meta、不傳送事件。
- Dev：`?metaDebug=true` 正常傳送並在 console 顯示參數。

dry-run 測試頁攔截外站導向以便連續檢查；實際傳送模式及正式 event code 保留原本 _blank 連結行為。

在真實傳送模式，使用 Meta Events Manager 的測試事件／Pixel 檢查工具確認 ID、PageView、InitiateCheckout 與各參數。`queued` 表示在 loader 佇列等待 SDK；`sdk-called` 表示已呼叫 SDK。兩者均不能當成 Meta 已收到的證明。需有測試 Pixel 的 Events Manager 權限才能確認後台收件；本次未登入 Meta 或驗證該 ID 的歸屬。

## 導向前的發送順序與限制

使用 document capture click listener，在瀏覽器執行連結預設開啟動作前先呼叫官方 fbq。現有購買連結均為 target=_blank，原頁面可繼續執行 SDK。保留 Ctrl/Cmd、中鍵和鍵盤的原生行為，不加入會阻塞導向的假完成回呼或固定等待時間。

不以任意 sendBeacon 取代 Meta Pixel。不保證瀏覽器關閉、網路中斷或廣告阻擋時事件一定送達。SDK 失敗也不阻止購物連結開啟。

## 官方參考

- [Meta Pixel Base Code](https://developers.facebook.com/documentation/meta-pixel/get-started)
- [Conversion Tracking / Standard Events 與參數](https://developers.facebook.com/documentation/meta-pixel/implementation/conversion-tracking)

## 本機驗證紀錄（2026-12-02）

已執行 `node --check` 檢查三支 JS，並以 Edge／Playwright 執行 `test_meta.py`：
- 實際四份 Dev template 的 20 個 selector 均精確命中一個通路標示。
- 15 個有效通路連結中，10 個 momo／Shopee 點擊各送一筆含獨立 button_id 的事件。
- 日本好愛買不誤送 InitiateCheckout；非白名單網址不送出。
- 支援中鍵點擊；重複引入 base／events 不重複初始化或綁定。
- 模擬 SDK 驗證 init → PageView → InitiateCheckout 順序，事件呼叫在預設導向前。
- dry-run 沒有 Meta 網路請求；瀏覽器 JS 錯誤 0。

可在 Live Server 開啟時，以 Python／Playwright 重跑 `python CodexArea/Dev/Meta_Tag/test_meta.py`。驗證時阻擋或模擬外部 SDK，沒有真的向 Meta 傳送事件。尚未驗證 Meta Events Manager 實際收件。

## Dev 診斷與流量權限（2026-12-02 更新）

Console 可輸入：

```js
window.HaMeta.diagnostics()
window.HaMeta.history
```

SDK 狀態分為 `pending`、`ready`、`load-error`、`loaded-without-api`、`disabled-dry-run`。
事件紀錄另有 `sdk_state` 與 `delivery`：dry-run 是 not-sent，其餘均是 unverified，不宣稱傳送成功。SDK 無法載入時會顯示警告，不攔截購物導向。

本次載入真正的官方 SDK（事件收集請求設為攔截、不傳送）檢查既有 Beta_v8，發現 SDK 與 Pixel config 均回應 HTTP 200，卻沒有 PageView／InitiateCheckout 收集請求；SDK Console 顯示：

> [Meta pixel] 348512552851895 is unavailable on this website due to it's traffic permission settings.

測試 hostname 是 `127.0.0.1`。這表示官方 SDK 因該 Pixel 的流量權限拒絕目前網站，並非點擊 selector 未命中。程式不能繞過這項設定，也不應偽造來源網域。

請有管理權限的人在該測試 Pixel 的 Events Manager → Settings → Traffic permissions，檢查實際測試網域是否允許。GitHub Pages 預計 hostname 為 `elitewilson.github.io`；正式站請依實際 `hareno.tw`／`www.hareno.tw` 使用狀態檢查。不能以 og:url 或網域驗證 meta 標籤代替流量權限。

[SDK 提供的 Meta 流量權限說明](https://www.facebook.com/business/help/572690630080597)

`ready` 只確認 SDK API 可用，不代表 hostname 已獲准，也不能證明後台收件。實際收件仍需 Events Manager 的測試事件確認。

### Dev 入口回歸驗證

已重跑 `test_meta.py` 全部案例：展示頁、Dev 真實入口的非同步 template、10 個購買按鈕的個別參數、Enter 鍵啟動、SDK 呼叫先於導向、SDK 被阻擋時的 load-error、dry-run 無外部請求，全部通過。測試沒有向 Meta 傳送實際事件；本機 SDK 流量權限限制仍須由 Meta 後台處理。
