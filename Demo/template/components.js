// Keep the original HTML in light DOM so main.css and main.js can use their selectors.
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
      return sourceTemplate.content.cloneNode(true);
    }),
  );

  // Parents are processed first; nested components are then moved into the view slot.
  hosts.forEach((host, index) => {
    const children = [...host.children].filter(
      (child) => child.localName === "ha-template",
    );
    const fragment = sources[index];
    const slot = fragment.querySelector("slot");
    if (slot) slot.replaceWith(...children);
    host.replaceChildren(fragment);
  });

  // The existing application script must run after every component is in the DOM.
  const script = document.createElement("script");
  script.src = "main.js";
  document.body.append(script);
}

loadComponents().catch((error) => {
  document.documentElement.classList.remove("opening-locked", "opening-pending");
  console.error(error);
  const message = document.createElement("p");
  message.textContent = `元件載入失敗：${error.message}。請透過本機 HTTP 伺服器開啟此頁。`;
  message.style.cssText = "padding:24px;font:16px/1.6 sans-serif";
  document.body.prepend(message);
});
