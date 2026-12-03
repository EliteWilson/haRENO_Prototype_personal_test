/* Load after meta-config.js. Uses Meta's official fbq base-code loader. */
(() => {
  "use strict";
  const query = new URLSearchParams(location.search);
  const showConsole = query.has("abTest");
  if (window.HaMeta) return;
  const config = window.HaMetaConfig;
  if (!config) {
    if (showConsole) console.error("[Meta] 未觸發：請先載入 meta-config.js。");
    return;
  }
  const dryRun = query.get("metaDryRun") === "true";
  const build = "20261203-abtest-log-1";
  const history = [];
  let callSequence = 0;
  let sdkState = dryRun ? "disabled-dry-run" : "pending";
  const scope = config.oncePer === "page" ? "page" : "session";
  const storageKey = "hareno:meta:once:v2:" + config.pixelId + ":"
    + (dryRun ? "dry:" : "live:")
    + location.pathname.replace(/(?:_test_)?index\.html$/, "");
  let storageAvailable = scope === "session";
  const seen = new Set();
  if (scope === "session") {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) saved.filter(key => typeof key === "string").forEach(key => {
        // Migrate old button IDs without sending a second event for the same button.
        seen.add(key.replace(/^(InitiateCheckout:(?:hp|product_soft|product_classic|faq|footer))_japan$/, "$1_jpselections"));
      });
    } catch { storageAvailable = false; }
  }

  function saveSeen() {
    if (scope !== "session") return;
    try { sessionStorage.setItem(storageKey, JSON.stringify([...seen])); }
    catch { storageAvailable = false; }
  }

  function diagnostics() {
    if (!dryRun && typeof window.fbq?.callMethod === "function") sdkState = "ready";
    return {
      pixel_id: config.pixelId,
      build,
      show_console: showConsole,
      hostname: location.hostname,
      dry_run: dryRun,
      sdk_state: sdkState,
      queue_length: window.fbq?.queue?.length || 0,
      delivery: "unverified",
      once_scope: scope === "session" && storageAvailable ? "session" : "page",
      recorded_targets: [...seen],
      sdk_history_tracking_disabled: window.fbq?.disablePushState === true,
      // An initialized SDK can STILL refuse this hostname via traffic permissions.
      traffic_permissions: "check-meta-events-manager",
    };
  }

  function reportSdkState(state) {
    sdkState = state;
    window.dispatchEvent(new CustomEvent("hareno:meta-sdk", { detail: diagnostics() }));
  }

  function emit(eventName, parameters = {}) {
    let errorMessage = "";
    let status = dryRun ? "dry-run"
      : typeof window.fbq?.callMethod === "function" ? "sdk-called" : "queued";
    if (!dryRun) {
      try {
        if (typeof window.fbq !== "function") throw new Error("fbq unavailable");
        // Official API: only this configured Pixel receives our event.
        window.fbq("trackSingle", config.pixelId, eventName, parameters);
      } catch (error) {
        status = "error";
        errorMessage = String(error.message || error);
      }
    }
    const record = {
      pixel_id: config.pixelId,
      build,
      call_no: ++callSequence,
      source: "hareno-manual",
      method: "trackSingle",
      event_name: eventName,
      parameters,
      status,
      sdk_state: diagnostics().sdk_state,
      delivery: dryRun ? "not-sent" : "unverified",
      timestamp: new Date().toISOString(),
    };
    history.push(record);
    if (history.length > 50) history.shift();
    if (showConsole) {
      const message = {
        "dry-run": "模擬觸發，未傳送",
        "sdk-called": "已觸發，已呼叫 SDK",
        queued: "已觸發，等待 SDK",
        error: "觸發失敗",
      }[status];
      const content = { pixel_id: config.pixelId, ...parameters };
      if (errorMessage) content.error = errorMessage;
      const log = status === "error" ? console.warn : console.info;
      log.call(console, "[Meta] " + eventName + "｜" + message, content);
    }
    window.dispatchEvent(new CustomEvent("hareno:meta", { detail: record }));
    // queued: loader queue; sdk-called: SDK function called. Neither proves receipt.
    return record;
  }

  function trackOnce(eventName, parameters, targetId) {
    const key = eventName + ":" + targetId;
    if (seen.has(key)) {
      // Route notifications are frequent; only report duplicate button attempts.
      if (showConsole && eventName !== "PageView") {
        console.info("[Meta] 未重送 " + eventName + "（" + targetId + " 已觸發過）");
      }
      return null;
    }
    // Reserve before emitting, including synchronous callbacks and rapid clicks.
    seen.add(key);
    const record = emit(eventName, parameters);
    if (record.status === "error") seen.delete(key);
    saveSeen();
    return record;
  }

  function trackPageView(page) {
    return trackOnce("PageView", { page_name: page }, page);
  }

  function resetOnce() {
    seen.clear();
    saveSeen();
  }

  window.HaMeta = Object.freeze({
    pixelId: config.pixelId, dryRun, history, trackOnce, diagnostics, resetOnce,
  });

  if (!dryRun) {
    // Official Meta base-code loader, unchanged in its queue/load behavior.
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window, document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    // Separate from autoConfig: prevent SDK-generated PageViews on pushState /
    // replaceState. Our guarded ha:route handler owns virtual page views.
    // Set this before the asynchronous SDK executes and before Pixel init.
    window.fbq.disablePushState = true;
    const sdk = [...document.scripts].find(script =>
      script.src === "https://connect.facebook.net/en_US/fbevents.js");
    sdk?.addEventListener("load", () => {
      reportSdkState(typeof window.fbq?.callMethod === "function" ? "ready" : "loaded-without-api");
    }, { once: true });
    sdk?.addEventListener("error", () => {
      reportSdkState("load-error");
      if (showConsole) console.warn("[Meta] SDK 載入失敗，事件尚未送出。");
    }, { once: true });
    window.fbq("set", "autoConfig", config.autoConfig === true, config.pixelId);
    window.fbq("init", config.pixelId);
  }
  const productRoutes = new Set(["products", "features", "comparison", "usage", "faq", "channels"]);
  const initialPage = productRoutes.has(location.hash.slice(1)) ? "product" : "hp";
  trackPageView(initialPage);
  // ha:route can fire twice per navigation; trackOnce keeps the count at one.
  // Direct product/FAQ entry already counts as product and is not counted twice.
  window.addEventListener("ha:route", () => {
    if (document.body.dataset.page === "product") trackPageView("product");
  });
})();
