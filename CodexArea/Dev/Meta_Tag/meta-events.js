/* Delegation supports Dev's asynchronous templates and future static Beta HTML. */
(() => {
  "use strict";
  if (window.HaMetaEvents) return;
  const config = window.HaMetaConfig;
  const base = window.HaMeta;
  if (!config || !base) {
    console.error("[HaMeta] Load config, base, then events in that order.");
    return;
  }

  function resolve(element) {
    const explicit = element.getAttribute("data-meta-link-id");
    return config.links.find(rule => rule.id === explicit)
      || config.links.find(rule => element.matches(rule.selector));
  }

  function annotate() {
    config.links.forEach(rule => {
      document.querySelectorAll(rule.selector).forEach(element => {
        element.dataset.metaLinkId = rule.id;
        element.dataset.metaChannel = rule.channel;
        element.dataset.metaLocation = rule.location;
      });
    });
  }

  function handleActivation(event) {
    if (event.type === "click" && event.button !== 0) return;
    if (event.type === "auxclick" && event.button !== 1) return;
    const anchor = event.target instanceof Element
      ? event.target.closest("a[href]") : null;
    if (!anchor || anchor.hasAttribute("download")
      || anchor.getAttribute("aria-disabled") === "true") return;
    const rule = resolve(anchor);
    if (!rule || !rule.event) return;
    let destination;
    try { destination = new URL(anchor.href, document.baseURI); }
    catch { return; }
    const allowedHosts = config.channelHosts[rule.channel] || [];
    if (destination.protocol !== "https:"
      || !allowedHosts.includes(destination.hostname)) return;

    base.emit(rule.event, {
      content_name: rule.channel,
      button_id: rule.id,
      location: rule.location,
      template_id: rule.templateId,
      product_variant: rule.variant,
      destination_url: destination.href,
    });
    // Capture phase calls fbq BEFORE the browser's default link navigation.
    // Keep native _blank / Ctrl / Cmd / keyboard behavior, including blockers.
    // Do not preventDefault, delay navigation, or claim a delivery callback.
  }

  document.addEventListener("click", handleActivation, true);
  document.addEventListener("auxclick", handleActivation, true);
  let annotationPending = false;
  const observer = new MutationObserver(() => {
    if (annotationPending) return;
    annotationPending = true;
    queueMicrotask(() => { annotationPending = false; annotate(); });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  annotate();
  window.HaMetaEvents = Object.freeze({
    annotate,
    resolve,
    stop() {
      observer.disconnect();
      document.removeEventListener("click", handleActivation, true);
      document.removeEventListener("auxclick", handleActivation, true);
    },
  });
})();
