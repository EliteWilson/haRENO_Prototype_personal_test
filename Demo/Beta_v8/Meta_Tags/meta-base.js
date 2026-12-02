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

  function emit(eventName, parameters = {}) {
    let status = dryRun ? "dry-run" : "queued";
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
      timestamp: new Date().toISOString(),
    };
    history.push(record);
    if (history.length > 50) history.shift();
    if (debug) console.info("[HaMeta]", record);
    window.dispatchEvent(new CustomEvent("hareno:meta", { detail: record }));
    // queued means fbq was called; it is NOT confirmation of Meta receipt.
    return record;
  }

  window.HaMeta = Object.freeze({
    pixelId: config.pixelId, dryRun, history, emit,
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
    window.fbq("init", config.pixelId);
  }
  // One PageView per document load; hash navigation does not duplicate it.
  emit("PageView");
})();
