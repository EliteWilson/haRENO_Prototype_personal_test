// Shared navigation between the home and product views.
(() => {
  "use strict";
  const homeHashes = new Set(["", "home", "top", "about"]);
  const allHashes = new Set(["home", "top", "about", "products", "features", "comparison", "usage", "faq", "channels"]);
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let currentPage = "", lastHash = "";
  function route(hash, scroll = true) {
    hash = hash.replace(/^#/, "");
    if (!allHashes.has(hash)) hash = "home";
    const nextPage = homeHashes.has(hash) ? "home" : "product";
    const changed = currentPage !== nextPage;
    if (nextPage === "product") window.dispatchEvent(new Event("ha:leave-story"));
    document.body.classList.add("route-ready");
    document.body.dataset.page = nextPage;
    currentPage = nextPage;
    lastHash = hash;
    window.dispatchEvent(new Event("ha:route"));
    document
      .querySelectorAll("[data-go]")
      .forEach((a) => a.classList.toggle("active", a.dataset.go === hash));
    if (scroll) {
      // Route first so an anchor on the previously hidden page has a real layout position.
      requestAnimationFrame(() => {
        const target =
          hash === "home" || hash === "top"
            ? null
            : document.getElementById(hash);
        const top = target
          ? target.getBoundingClientRect().top +
            window.scrollY -
            (hash === "about" ? 0 : 60)
          : 0;
        window.scrollTo({
          top: Math.max(0, top),
          behavior: changed || reduced ? "instant" : "smooth",
        });
        window.dispatchEvent(new Event("ha:route"));
      });
    } else window.dispatchEvent(new Event("ha:route"));
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-go]");
    if (!a) return;
    e.preventDefault();
    const hash = a.dataset.go;
    const newHash = "#" + hash;
    if (location.hash !== newHash) {
      history.pushState(null, "", newHash);
    }
    route(hash, true);
  });
  window.addEventListener("popstate", () => route(location.hash, true));
  window.addEventListener("hashchange", () => {
    if (lastHash !== location.hash.replace("#", "")) route(location.hash, true);
  });
  route(location.hash || "#home", Boolean(location.hash && location.hash !== "#home"));
})();
