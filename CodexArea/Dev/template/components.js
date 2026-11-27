// Each file contains <template>, optional <style>, and optional <script>.
// Keep light DOM for the shared typography and navigation.
customElements.define("ha-template", class extends HTMLElement {});

async function loadComponents() {
  const hosts = [...document.querySelectorAll("ha-template")];
  const sources = await Promise.all(
    hosts.map(async (host) => {
      const path = host.querySelector(":scope > template[data-src]")?.dataset
        .src;
      if (!path) throw new Error("Missing component template path");
      const response = await fetch(new URL(path, document.baseURI));
      if (!response.ok)
        throw new Error(`Cannot load ${path}: ${response.status}`);
      const documentFragment = document.createElement("template");
      documentFragment.innerHTML = await response.text();
      const sourceTemplate = documentFragment.content.querySelector("template");
      if (!sourceTemplate) throw new Error(`Missing <template> in ${path}`);
      return {
        path,
        fragment: sourceTemplate.content.cloneNode(true),
        styles: [...documentFragment.content.children].filter((node) => node.localName === "style"),
        scripts: [...documentFragment.content.children].filter((node) => node.localName === "script"),
      };
    }),
  );

  // Parents are processed first; nested components are then moved into the view slot.
  hosts.forEach((host, index) => {
    const children = [...host.children].filter(
      (child) => child.localName === "ha-template",
    );
    const { fragment, styles } = sources[index];
    host.dataset.template = /^\d+$/.test(host.id) ? host.id.padStart(2, "0") : host.id;
    styles.forEach((source) => {
      const style = source.cloneNode(true);
      style.dataset.template = host.dataset.template;
      document.head.append(style);
    });
    const slot = fragment.querySelector("slot");
    if (slot) slot.replaceWith(...children);
    host.replaceChildren(fragment);
  });

  // All DOM and styles must be ready before any template initializes.
  for (const [index, source] of sources.entries()) {
    for (const componentScript of source.scripts) {
      const rootId = JSON.stringify(hosts[index].id);
      const script = document.createElement("script");
      script.textContent = `(() => {
        "use strict";
        const root = document.getElementById(${rootId});
        const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
        ${componentScript.textContent}
      })();\n//# sourceURL=${source.path}.js`;
      document.body.append(script);
    }
  }

  // Start shared routing after every template has registered its listeners.
  const script = document.createElement("script");
  script.src = "main.js";
  script.addEventListener("error", () => { window.haOpeningGate?.release(); });
  script.addEventListener("load", () => { document.body.dataset.ready = "true"; window.dispatchEvent(new Event("ha:ready")); });
  document.body.append(script);
}

loadComponents().catch((error) => {
  window.haOpeningGate?.release();
  document.documentElement.classList.remove("opening-locked", "opening-pending");
  console.error(error);
  const message = document.createElement("p");
  message.textContent = `元件載入失敗：${error.message}。請透過本機 HTTP 伺服器開啟此頁。`;
  message.style.cssText = "padding:24px;font:16px/1.6 sans-serif";
  document.body.prepend(message);
});
