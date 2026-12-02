/* Load after meta-config.js. Uses Meta's official fbq base-code loader. */
(() => {
  "use strict";
  if (window.HaMeta) return;
  const config = window.HaMetaConfig;
  if (!config) {
    console.error("[HaMeta] Load meta-config.js before meta-base.js.");
    return;
  }
  const query = new URLSearchParams(location.search);
  const dryRun = query.get("metaDryRun") === "true";
  const debug = dryRun || query.get("metaDebug") === "true";
  const history = [];
  let sdkState = dryRun ? "disabled-dry-run" : "pending";

  function diagnostics() {
    if (!dryRun && typeof window.fbq?.callMethod === "function") sdkState = "ready";
    return {
      pixel_id: config.pixelId,
      hostname: location.hostname,
      dry_run: dryRun,
      sdk_state: sdkState,
      queue_length: window.fbq?.queue?.length || 0,
      delivery: "unverified",
      // An initialized SDK can STILL refuse this hostname via traffic permissions.
      traffic_permissions: "check-meta-events-manager",
    };
  }

  function reportSdkState(state) {
    sdkState = state;
    window.dispatchEvent(new CustomEvent("hareno:meta-sdk", { detail: diagnostics() }));
  }

  function emit(eventName, parameters = {}) {
    let status = dryRun ? "dry-run"
      : typeof window.fbq?.callMethod === "function" ? "sdk-called" : "queued";
    if (!dryRun) {
      try {
        if (typeof window.fbq !== "function") throw new Error("fbq unavailable");
        window.fbq("track", eventName, parameters);
      } catch (error) {
        status = "error";
        if (debug) console.warn("[HaMeta] Event call failed", error);
      }
    }
    const record = {
      pixel_id: config.pixelId,
      event_name: eventName,
      parameters,
      status,
      sdk_state: diagnostics().sdk_state,
      delivery: dryRun ? "not-sent" : "unverified",
      timestamp: new Date().toISOString(),
    };
    history.push(record);
    if (history.length > 50) history.shift();
    if (debug) console.info("[HaMeta]", record);
    window.dispatchEvent(new CustomEvent("hareno:meta", { detail: record }));
    // queued: loader queue; sdk-called: SDK function called. Neither proves receipt.
    return record;
  }

  window.HaMeta = Object.freeze({
    pixelId: config.pixelId, dryRun, history, emit, diagnostics,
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
    const sdk = [...document.scripts].find(script =>
      script.src === "https://connect.facebook.net/en_US/fbevents.js");
    sdk?.addEventListener("load", () => {
      reportSdkState(typeof window.fbq?.callMethod === "function" ? "ready" : "loaded-without-api");
    }, { once: true });
    sdk?.addEventListener("error", () => {
      reportSdkState("load-error");
      console.warn("[HaMeta] Meta SDK failed to load. Check network or ad-blocking; shopping links remain available.");
    }, { once: true });
    window.fbq("init", config.pixelId);
  }
  // One PageView per document load; hash navigation does not duplicate it.
  emit("PageView");
})();
