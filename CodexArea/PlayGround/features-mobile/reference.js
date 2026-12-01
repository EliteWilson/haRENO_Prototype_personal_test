(()=>{ const root=document.getElementById("1"); const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
const menu = root.querySelector("#mobileNav");
const button = document.getElementById("menuToggle");
function setOpen(open, restoreFocus = false) {
  menu.hidden = !open;
  menu.classList.toggle('open',open);
  document.body.classList.toggle('menu-locked',open);
  menu.inert = !open;
  button.setAttribute("aria-expanded", String(open));
  button.setAttribute("aria-label", open ? "關閉選單" : "開啟選單");
  document.body.classList.toggle("menu-open", open);
  if (open) menu.querySelector("a").focus();
  else if (restoreFocus) button.focus();
}
button.addEventListener("click", () => setOpen(menu.hidden));
window.addEventListener("ha:route", () => setOpen(false));
window.addEventListener("resize", () => { if (innerWidth >= 1024) setOpen(false); });
document.addEventListener("keydown", event => {
  if (menu.hidden) return;
  if (event.key === "Escape") setOpen(false, true);
  if (event.key === "Tab") {
    const links = [...menu.querySelectorAll("a")];
    if (event.shiftKey && document.activeElement === links[0]) { event.preventDefault(); button.focus(); }
    else if (!event.shiftKey && document.activeElement === links.at(-1)) { event.preventDefault(); button.focus(); }
    else if (document.activeElement === button) { event.preventDefault(); (event.shiftKey ? links.at(-1) : links[0]).focus(); }
  }
});
})();

(()=>{ const root=document.getElementById("9"); const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
const section = root.querySelector(".products-intro");
const items = [...section.querySelectorAll(".choice-qualities li")];
const preference = matchMedia("(prefers-reduced-motion: reduce)");
if (!preference.matches) {
  section.classList.add("checks-sequence");
  let index = 0;
  let nextAt = 0;
  let timer = 0;
  function visible(item) {
    if (document.hidden || document.body.dataset.page !== "product" || document.body.classList.contains("menu-open")) return false;
    const rect = item.getBoundingClientRect();
    const header = document.querySelector(".site-header").getBoundingClientRect().bottom;
    return rect.width > 0 && rect.top >= header && rect.bottom <= innerHeight;
  }
  function update() {
    clearTimeout(timer);
    if (index >= items.length || !visible(items[index])) return;
    const remaining = nextAt - performance.now();
    if (remaining > 0) { timer = setTimeout(update, remaining); return; }
    items[index].classList.add("check-visible");
    index++;
    nextAt = performance.now() + 500;
    if (index < items.length) timer = setTimeout(update, 500);
    else cleanup();
  }
  const observer = new IntersectionObserver(update, { threshold: [0, 1] });
  const menuObserver = new MutationObserver(update);
  function cleanup() {
    clearTimeout(timer);
    observer.disconnect();
    menuObserver.disconnect();
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    window.removeEventListener("ha:route", update);
    window.removeEventListener("ha:ready", update);
    document.removeEventListener("visibilitychange", update);
    preference.removeEventListener("change", reduce);
  }
  function reduce() {
    if (!preference.matches) return;
    section.classList.remove("checks-sequence");
    cleanup();
  }
  items.forEach(item => observer.observe(item));
  menuObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  window.addEventListener("ha:route", update);
  window.addEventListener("ha:ready", update);
  document.addEventListener("visibilitychange", update);
  preference.addEventListener("change", reduce);
  update();
}
})();

function initializeDesktopFeatures() {
  if (initializeDesktopFeatures.done || innerWidth < 768) return;
  initializeDesktopFeatures.done = true;
  (() => { const root=document.getElementById("10"); const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
const section = root.querySelector("#features");
  const pin = root.querySelector(".feature-pin");
  const viewport = root.querySelector(".feature-viewport");
  const track = root.querySelector(".feature-track");
  const panels = [...root.querySelectorAll(".feature-panel")];
  const buttons = [...root.querySelectorAll("[data-slide]")];
  const live = root.querySelector(".feature-live");
  const conicalMedia = root.querySelector(".conical-media");
  let conicalFitKey = "";
  function fitConicalMedia() {
    if (innerWidth < 768) {
      conicalMedia.style.width = "";
      conicalFitKey = "";
      return;
    }
    const container = conicalMedia.closest(".feature-inner");
    const key = innerWidth + ":" + innerHeight + ":" + container.clientWidth;
    if (key === conicalFitKey || !container.clientHeight) return;
    conicalFitKey = key;
    conicalMedia.style.width = "";
    const style = getComputedStyle(container);
    const available =
      container.clientHeight -
      parseFloat(style.paddingTop) -
      parseFloat(style.paddingBottom);
    const rect = conicalMedia.getBoundingClientRect();
    if (rect.height <= available) return;
    const caption = conicalMedia.querySelector("figcaption");
    const fixed =
      parseFloat(getComputedStyle(conicalMedia).rowGap) +
      caption.offsetHeight +
      parseFloat(getComputedStyle(caption).marginTop);
    // Both image rows share one width; their natural aspect ratios stay unchanged.
    conicalMedia.style.width =
      Math.max(1, (rect.width * (available - fixed)) / (rect.height - fixed)) +
      "px";
  }
  let frame = 0;
  let active = -1;
  let drag = null;
  const clamp = (value) => Math.min(1, Math.max(0, value));
  function geometry() {
    return {
      top:
        section.getBoundingClientRect().top +
        scrollY -
        document.querySelector(".site-header").offsetHeight,
      travel: Math.max(1, section.offsetHeight - pin.offsetHeight),
    };
  }
  function render() {
    frame = 0;
    if (innerWidth < 768 || document.body.dataset.page !== "product") {
      pin.classList.remove("touch-locked");
      return;
    }
    pin.classList.toggle("touch-locked", pinned());
    fitConicalMedia();
    const { top, travel } = geometry();
    const position = clamp((scrollY - top) / travel) * (panels.length - 1);
    track.style.transform =
      "translate3d(" + -position * viewport.clientWidth + "px,0,0)";
    const next = Math.round(position);
    pin.dataset.group = panels[next].dataset.group;
    if (next !== active) {
      active = next;
      buttons.forEach((button, index) =>
        button.setAttribute("aria-current", String(index === active)),
      );
      panels.forEach((panel, index) =>
        panel.setAttribute("aria-hidden", String(index !== active)),
      );
      live.textContent =
        "第" +
        (active + 1) +
        "張，共" +
        panels.length +
        "張：" +
        panels[active].querySelector("h3").textContent;
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  let snapFrame = 0;
  let wheelGesture = false;
  let wheelTimer = 0;
  let wheelDelta = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function stopSnap() {
    cancelAnimationFrame(snapFrame);
    snapFrame = 0;
  }
  function animateTo(target) {
    stopSnap();
    const from = scrollY;
    if (motion.matches || Math.abs(target - from) < 1) {
      window.scrollTo({ top: target, behavior: "instant" });
      render();
      return;
    }
    const start = performance.now();
    function step(now) {
      const progress = clamp((now - start) / 420);
      const eased = 1 - Math.pow(1 - progress, 3);
      window.scrollTo({
        top: from + (target - from) * eased,
        behavior: "instant",
      });
      render();
      snapFrame = progress < 1 ? requestAnimationFrame(step) : 0;
    }
    snapFrame = requestAnimationFrame(step);
  }
  function go(index) {
    const { top, travel } = geometry();
    animateTo(top + clamp(index / (panels.length - 1)) * travel);
  }
  function currentIndex() {
    const { top, travel } = geometry();
    return Math.round(clamp((scrollY - top) / travel) * (panels.length - 1));
  }
  function enabled() {
    return (
      innerWidth >= 768 && document.body.dataset.page === "product" &&
      !document.body.classList.contains("menu-open")
    );
  }
  function pinned() {
    const { top, travel } = geometry();
    const rect = pin.getBoundingClientRect();
    const header = document
      .querySelector(".site-header")
      .getBoundingClientRect().bottom;
    return (
      enabled() &&
      scrollY >= top - 2 &&
      scrollY <= top + travel + 2 &&
      rect.top >= header - 2 &&
      rect.top <= header + 2 &&
      rect.bottom <= innerHeight + 2
    );
  }
  buttons.forEach((button, index) =>
    button.addEventListener("click", () => go(index)),
  );
  viewport.addEventListener("keydown", (event) => {
    if (
      ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)
    ) {
      event.preventDefault();
      if (event.repeat || snapFrame) return;
      const direction = ["ArrowRight", "ArrowDown"].includes(event.key)
        ? 1
        : -1;
      const next = currentIndex() + direction;
      if (next < 0 || next >= panels.length) {
        const { top, travel } = geometry();
        animateTo(
          next < 0
            ? Math.max(0, top - pin.offsetHeight)
            : top + travel + pin.offsetHeight,
        );
      } else go(next);
    }
  });
  window.addEventListener(
    "wheel",
    (event) => {
      if (
        event.ctrlKey ||
        !pinned() ||
        event.target.closest("input,select,textarea")
      )
        return;
      const delta =
        (Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY) *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      if (!delta) return;
      const index = currentIndex(),
        direction = Math.sign(delta);
      // Let a new outward gesture leave the first/last panel normally.
      if (
        !wheelGesture &&
        !snapFrame &&
        ((index === 0 && direction < 0) ||
          (index === panels.length - 1 && direction > 0))
      )
        return;
      event.preventDefault();
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        wheelGesture = false;
        wheelDelta = 0;
      }, 200);
      if (wheelGesture || snapFrame) return;
      wheelDelta += delta;
      if (Math.abs(wheelDelta) < 10) return;
      wheelGesture = true;
      go(index + Math.sign(wheelDelta));
    },
    { passive: false },
  );
  pin.addEventListener("pointerdown", (event) => {
    if (
      event.button !== 0 ||
      !event.isPrimary ||
      !pinned() ||
      event.target.closest("button,a")
    )
      return;
    stopSnap();
    const { top, travel } = geometry();
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dx: 0,
      dy: 0,
      index: currentIndex(),
      position: clamp((scrollY - top) / travel) * (panels.length - 1),
      axis: null,
      touch: event.pointerType !== "mouse",
    };
    if (drag.touch) pin.setPointerCapture(event.pointerId);
  });
  pin.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag.dx = event.clientX - drag.x;
    drag.dy = event.clientY - drag.y;
    if (!drag.axis && Math.max(Math.abs(drag.dx), Math.abs(drag.dy)) > 8) {
      if (Math.abs(drag.dx) > Math.abs(drag.dy)) drag.axis = "x";
      else if (drag.touch) drag.axis = "y";
      if (drag.axis) {
        pin.setPointerCapture(event.pointerId);
        viewport.classList.add("dragging");
      }
    }
    if (!drag.axis) return;
    event.preventDefault();
    const { top, travel } = geometry();
    const displacement =
      drag.axis === "x"
        ? -drag.dx / viewport.clientWidth
        : -drag.dy / viewport.clientHeight;
    const position = clamp(
      (drag.position + Math.max(-1, Math.min(1, displacement))) /
        (panels.length - 1),
    );
    window.scrollTo({ top: top + position * travel, behavior: "instant" });
    render();
  });
  function endDrag(event) {
    if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.id))
      return;
    const gesture = drag;
    drag = null;
    if (pin.hasPointerCapture(gesture.id))
      pin.releasePointerCapture(gesture.id);
    viewport.classList.remove("dragging");
    if (!gesture.axis) return;
    const distance = gesture.axis === "x" ? gesture.dx : gesture.dy;
    const direction =
      event.type === "pointercancel" || Math.abs(distance) < 35
        ? 0
        : -Math.sign(distance);
    const next = gesture.index + direction;
    if (gesture.axis === "y" && (next < 0 || next >= panels.length)) {
      const { top, travel } = geometry();
      animateTo(
        next < 0
          ? Math.max(0, top - pin.offsetHeight)
          : top + travel + pin.offsetHeight,
      );
    } else go(next);
  }
  pin.addEventListener("pointerup", endDrag);
  pin.addEventListener("pointercancel", endDrag);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("ha:route", () => {
    stopSnap();
    drag = null;
    wheelGesture = false;
    wheelDelta = 0;
  });
  window.addEventListener("resize", () => {
    stopSnap();
    if (pinned()) go(currentIndex());
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("ha:route", schedule);
  schedule();
})();
}
initializeDesktopFeatures();
window.addEventListener("resize",initializeDesktopFeatures);

(()=>{ const root=document.getElementById("11"); const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
const video = root.querySelector("video");
  video.muted = true;
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting && document.body.dataset.page === "product")
        video.play().catch(() => {});
      else video.pause();
    },
    { threshold: 0.15 },
  );
  observer.observe(video);
  window.addEventListener("ha:route", () => {
    if (document.body.dataset.page !== "product") video.pause();
  });
})();