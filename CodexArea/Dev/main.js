// Shared routing. Section interactions live in each template.
(() => {
  "use strict";
  const homeRoutes = new Set(["home", "top", "about"]);
  const routes = new Set([...homeRoutes, "products", "features", "comparison", "usage", "faq", "channels"]);
  let lastHash = "";
  let routeFrame = 0;
  let viewAnimation = null;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function route(hash, scroll = true, animate = false) {
    cancelAnimationFrame(routeFrame);
    viewAnimation?.cancel();
    viewAnimation = null;
    let name = hash.replace(/^#/, "") || "home";
    if (!routes.has(name)) name = "home";
    const page = homeRoutes.has(name) ? "home" : "product";
    const changedView = document.body.dataset.page !== page;
    document.body.dataset.page = page;
    lastHash = name;
    document.querySelectorAll("[data-go]").forEach(link => {
      const current = link.dataset.go === name;
      link.classList.toggle("active", current);
      if (current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    window.dispatchEvent(new Event("ha:route"));
    if (scroll) routeFrame = requestAnimationFrame(() => {
      routeFrame = 0;
      const target = ["home", "top"].includes(name) ? null : document.getElementById(name);
      const header = document.querySelector(".site-header").offsetHeight;
      const top = target ? target.getBoundingClientRect().top + scrollY - header : 0;
      const opening = window.haOpening?.active;
      const smooth = animate && !changedView && !opening && !motion.matches;
      window.scrollTo({top:Math.max(0,top),behavior:smooth ? "smooth" : "instant"});
      if (animate && changedView && !opening && !motion.matches) {
        const view = document.getElementById(page === "home" ? "homeView" : "productView");
        viewAnimation = view.animate([{opacity:0},{opacity:1}], {
          duration: 360, easing: "ease-out",
        });
      }
      window.dispatchEvent(new Event("ha:route"));
    });
  }
  document.addEventListener("click", event => {
    const link = event.target.closest("a[data-go]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.dataset.go === "products") window.haOpening?.playProducts();
    const hash = "#" + link.dataset.go;
    if (location.hash !== hash) history.pushState(null,"",hash);
    route(hash, true, true);
  });
  window.addEventListener("popstate",()=>route(location.hash));
  window.addEventListener("hashchange",()=>{
    if(lastHash!==location.hash.replace(/^#/,""))route(location.hash);
  });
  route(location.hash,Boolean(location.hash));
})();
