// Shared routing. Section interactions live in each template.
(() => {
  "use strict";
  const homeRoutes = new Set(["home", "top", "about"]);
  const routes = new Set([...homeRoutes, "products", "features", "comparison", "usage", "faq", "channels"]);
  let lastHash = "";
  function route(hash, scroll = true) {
    let name = hash.replace(/^#/, "") || "home";
    if (!routes.has(name)) name = "home";
    document.body.dataset.page = homeRoutes.has(name) ? "home" : "product";
    lastHash = name;
    document.querySelectorAll("[data-go]").forEach(link => {
      const current = link.dataset.go === name;
      link.classList.toggle("active", current);
      if (current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    window.dispatchEvent(new Event("ha:route"));
    if (scroll) requestAnimationFrame(() => {
      const target = ["home", "top"].includes(name) ? null : document.getElementById(name);
      const header = document.querySelector(".site-header").offsetHeight;
      const top = target ? target.getBoundingClientRect().top + scrollY - header : 0;
      window.scrollTo({top:Math.max(0,top),behavior:"instant"});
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
    route(hash);
  });
  window.addEventListener("popstate",()=>route(location.hash));
  window.addEventListener("hashchange",()=>{
    if(lastHash!==location.hash.replace(/^#/,""))route(location.hash);
  });
  route(location.hash,Boolean(location.hash));
})();
