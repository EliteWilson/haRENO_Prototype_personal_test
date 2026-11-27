// Static Beta_v1: content is already present in index.html.
document.body.classList.add("js-enabled");

// template/01-mobile-nav.html
(() => {
"use strict";
const root = document.getElementById('1');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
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

// template/03-story.html
(() => {
"use strict";
const root = document.getElementById('3');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const hero = root.querySelector(".home-hero");
  const smile = document.querySelector(".smile-scene");
  const blue = smile.querySelector(".smile-blue");
  blue.loading = "eager";
  const opening = root.querySelector("#fv-opening");
  let openingLocked = false;
  let openingInitialized = false;
  const openingSessionKey = "hareno:opening-seen";
  function hasSeenOpening() {
    try {
      return sessionStorage.getItem(openingSessionKey) === "1";
    } catch {
      return false;
    }
  }
  let openingTimer = 0;
  let revealState = "waiting";
  let revealToken = 0;
  let blueAnimation = null;
  let lastProgress = 0;

  function closeOpening() {
    openingLocked = false;
    opening.hidden = true;
    clearTimeout(openingTimer);
    document.documentElement.classList.remove("fv-opening-locked");
  }
  function initializeOpening() {
    if (openingInitialized) return;
    openingInitialized = true;
    const header = document.querySelector(".site-header").offsetHeight;
    if (
      hasSeenOpening() ||
      motion.matches ||
      document.body.dataset.page !== "home" ||
      scrollY > header
    ) {
      closeOpening();
      return;
    }
    try {
      sessionStorage.setItem(openingSessionKey, "1");
    } catch {
      /* Storage may be blocked. */
    }
    opening.hidden = false;
    openingLocked = true;
    document.documentElement.classList.add("fv-opening-locked");
    openingTimer = setTimeout(closeOpening, 4300);
  }
  opening.addEventListener("animationend", (event) => {
    if (
      event.animationName === "fvUnlock" ||
      event.animationName === "openingOff"
    )
      closeOpening();
  });
  window.addEventListener(
    "wheel",
    (event) => {
      if (openingLocked) event.preventDefault();
    },
    { passive: false },
  );
  window.addEventListener(
    "touchmove",
    (event) => {
      if (openingLocked) event.preventDefault();
    },
    { passive: false },
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        openingLocked &&
        [
          "ArrowDown",
          "ArrowUp",
          "PageDown",
          "PageUp",
          "Home",
          "End",
          " ",
        ].includes(event.key)
      )
        event.preventDefault();
    },
    { passive: false },
  );

  function revealBlue() {
    if (revealState !== "waiting") return;
    revealState = "loading";
    const token = ++revealToken;
    blue
      .decode()
      .catch(() => {})
      .then(() => {
        if (token !== revealToken) return;
        if (lastProgress < 1 || document.body.dataset.page !== "home") {
          revealState = "waiting";
          return;
        }
        revealState = "entering";
        smile.dataset.blueState = "entering";
        blueAnimation = blue.animate(
          [
            { transform: "translate3d(-105%,0,0)" },
            { transform: "translate3d(0,0,0)" },
          ],
          {
            duration: motion.matches ? 0 : 720,
            easing: "cubic-bezier(.22,1,.36,1)",
            fill: "forwards",
          },
        );
        blueAnimation.onfinish = () => {
          blue.style.transform = "translate3d(0,0,0)";
          blueAnimation.cancel();
          blueAnimation = null;
          revealState = "shown";
          smile.dataset.blueState = "shown";
        };
      });
  }
  const windowLayer = document.createElement("div");
  windowLayer.className = "fv-travel-window";
  windowLayer.setAttribute("aria-hidden", "true");
  const brush = document.createElement("img");
  brush.className = "fv-travel-brush";
  brush.src = "assets/image/home/toothbrush_1.png";
  brush.alt = "";
  windowLayer.append(brush);
  document.body.append(windowLayer);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let displayedMove = null;
  let previousFrameTime = null;
  const followTimeMs = 150;
  function render(now) {
    frame = 0;
    if (document.body.dataset.page !== "home") {
      displayedMove = null;
      previousFrameTime = null;
      windowLayer.hidden = true;
      closeOpening();
      return;
    }
    windowLayer.hidden = false;
    const first = hero.getBoundingClientRect();
    const second = smile.getBoundingClientRect();
    const header = document.querySelector(".site-header").offsetHeight;
    const mobile = innerWidth < 768;
    const raw = Math.min(1, Math.max(0, (header - first.top) / first.height));
    const progress = Math.min(1, Math.max(0, (raw - 0.055) / 0.795));
    const smooth = (value) => value * value * (3 - 2 * value);
    const targetMove = motion.matches
      ? Number(progress >= 0.5)
      : smooth(smooth(progress));
    if (displayedMove === null || motion.matches) {
      displayedMove = targetMove;
    } else {
      const delta =
        previousFrameTime === null
          ? 1000 / 60
          : Math.max(0, now - previousFrameTime);
      const follow = 1 - Math.exp(-delta / followTimeMs);
      displayedMove += (targetMove - displayedMove) * follow;
      if (Math.abs(targetMove - displayedMove) < 0.001)
        displayedMove = targetMove;
    }
    previousFrameTime = now;
    const move = displayedMove;
    const mix = (a, b) => a + (b - a) * move;
    const startLength = innerWidth * (mobile ? 4.35 : 2.3);
    // Keep the upright brush within the left column on tall tablet viewports.
    const endLength = mobile
      ? second.height * 2.5
      : Math.min(second.height * 4.2, innerWidth * 2.3625);
    const length = mix(startLength, endLength);
    const width = (length * 554) / 4901;
    const arc = move > 0 && move < 1 ? Math.sin(Math.PI * move) : 0;
    const sway = move > 0 && move < 1 ? Math.sin(2 * Math.PI * move) : 0;
    // Lift the head through a shallow arc and add a restrained sideways turn.
    const angle =
      mix(-90, 0) - (mobile ? 12 : 18) * arc + (mobile ? 6 : 10) * sway;
    const radians = (angle * Math.PI) / 180;
    const endWidth = (endLength * 554) / 4901;
    const chevron = hero.querySelector(".hero-chevron").getBoundingClientRect();
    // Anchor the pyramid tip itself, rather than the image's transparent bounds.
    const tipX = 550 / 554;
    const tipY = 305.5 / 4901;
    const startX =
      chevron.left + chevron.width / 2 - (mobile ? innerWidth * 0.012 : 5);
    const startY =
      chevron.top -
      first.top +
      chevron.height * 0.35 +
      (mobile ? innerWidth * 0.025 : 30);
    const endX = innerWidth * (mobile ? 0.04 : 0.185) + endWidth * tipX;
    const endY = first.height + second.height * 0.5;
    const x =
      innerWidth *
        ((mobile ? 0.07 : 0.12) * arc * arc +
          (mobile ? 0.035 : 0.055) * arc * sway) +
      mix(startX, endX);
    const y =
      -Math.min(190, first.height * (mobile ? 0.13 : 0.19)) * arc +
      first.height * 0.025 * sway +
      mix(startY, endY);
    const dx = width * tipX;
    const dy = length * tipY;
    const left = x - dx * Math.cos(radians) + dy * Math.sin(radians);
    const top = y - dx * Math.sin(radians) - dy * Math.cos(radians);
    windowLayer.style.top = first.top + scrollY + "px";
    windowLayer.style.height = first.height + second.height + "px";
    brush.style.width = width + "px";
    brush.style.height = length + "px";
    brush.style.transform =
      "translate3d(" + left + "px," + top + "px,0) rotate(" + angle + "deg)";
    windowLayer.dataset.progress = String(move);
    windowLayer.dataset.targetProgress = String(progress);
    windowLayer.dataset.angle = String(angle);
    windowLayer.dataset.tipX = String(x);
    windowLayer.dataset.tipY = String(y);
    lastProgress = move === 1 && progress >= 1 ? 1 : 0;
    if (lastProgress === 1) revealBlue();
    if (displayedMove !== targetMove) schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  brush.addEventListener("load", () => {
    document.body.classList.add("fv-ready");
    schedule();
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", () => {
    displayedMove = null;
    previousFrameTime = null;
    schedule();
  });
  document.addEventListener("visibilitychange", () => {
    previousFrameTime = null;
    if (!document.hidden) schedule();
  });
  window.addEventListener("ha:route", schedule);
  motion.addEventListener("change", () => {
    if (motion.matches) closeOpening();
    schedule();
  });
  window.addEventListener("ha:ready", () => {
    brush
      .decode()
      .catch(() => {})
      .then(() =>
        requestAnimationFrame(() => requestAnimationFrame(initializeOpening)),
      );
  });
  new ResizeObserver(schedule).observe(hero);
  new ResizeObserver(schedule).observe(smile);
  if (brush.complete && brush.naturalWidth)
    document.body.classList.add("fv-ready");
  schedule();
})();

// template/04-about.html
(() => {
"use strict";
const root = document.getElementById('4');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const numbers = [...root.querySelectorAll("[data-counter]")];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let completed = reducedMotion.matches;
let timer = 0;
if(!completed)numbers.forEach(number=>number.textContent="0");
function visible() {
  const header = document.querySelector(".site-header").getBoundingClientRect().bottom;
  return document.body.dataset.page==="home" && numbers.every(number=>{
    const rect=number.getBoundingClientRect();
    return rect.width>0 && rect.top>=header && rect.bottom<=innerHeight;
  });
}
function check() {
  if(completed)return;
  if(!visible()){clearTimeout(timer);timer=0;return;}
  if(timer)return;
  timer=setTimeout(()=>{
    timer=0;
    if(!visible())return;
    completed=true;
    const start=performance.now();
    function count(now) {
      const progress=Math.min(1,(now-start)/1700);
      const eased=1-Math.pow(1-progress,3);
      numbers.forEach(number=>number.textContent=String(Math.floor(Number(number.dataset.counter)*eased)));
      if(progress<1)requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  },500);
}
const observer=new IntersectionObserver(check,{threshold:[0,1]});
numbers.forEach(number=>observer.observe(number));
window.addEventListener("scroll",check,{passive:true});
window.addEventListener("resize",check);
window.addEventListener("ha:route",check);
reducedMotion.addEventListener("change",()=>{
  if(!reducedMotion.matches)return;
  completed=true;clearTimeout(timer);
  numbers.forEach(number=>number.textContent=number.dataset.counter);
});
})();

// template/10-features.html
(() => {
"use strict";
const root = document.getElementById('10');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const section = root.querySelector("#features");
const pin = root.querySelector(".feature-pin");
const viewport = root.querySelector(".feature-viewport");
const track = root.querySelector(".feature-track");
const panels = [...root.querySelectorAll(".feature-panel")];
const buttons = [...root.querySelectorAll("[data-slide]")];
const live = root.querySelector(".feature-live");
let frame = 0;
let active = -1;
let drag = null;
const clamp = value => Math.min(1,Math.max(0,value));
function geometry() {
  return {top: section.getBoundingClientRect().top + scrollY - document.querySelector(".site-header").offsetHeight,
    travel: Math.max(1,section.offsetHeight-pin.offsetHeight)};
}
function render() {
  frame = 0;
  if (document.body.dataset.page !== "product") return;
  const {top,travel} = geometry();
  const position = clamp((scrollY-top)/travel)*(panels.length-1);
  track.style.transform = "translate3d(" + (-position*viewport.clientWidth) + "px,0,0)";
  const next = Math.round(position);
  pin.dataset.group = panels[next].dataset.group;
  if (next !== active) {
    active = next;
    buttons.forEach((button,index) => button.setAttribute("aria-current",String(index===active)));
    panels.forEach((panel,index) => panel.setAttribute("aria-hidden",String(index!==active)));
    live.textContent = "第"+(active+1)+"張，共"+panels.length+"張："+panels[active].querySelector("h3").textContent;
  }
}
function schedule() { if (!frame) frame=requestAnimationFrame(render); }
function go(index) {
  const {top,travel} = geometry();
  window.scrollTo({top:top+clamp(index/(panels.length-1))*travel,behavior:"instant"});
  render();
}
buttons.forEach((button,index)=>button.addEventListener("click",()=>go(index)));
viewport.addEventListener("keydown",event=>{
  if (event.key==="ArrowRight"||event.key==="ArrowLeft") {
    event.preventDefault();
    go(Math.max(0,Math.min(panels.length-1,active+(event.key==="ArrowRight"?1:-1))));
  }
});
viewport.addEventListener("pointerdown",event=>{
  if (event.button!==0) return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,scroll:scrollY,horizontal:false};
});
viewport.addEventListener("pointermove",event=>{
  if (!drag || event.pointerId!==drag.id) return;
  const dx=event.clientX-drag.x;
  const dy=event.clientY-drag.y;
  if (!drag.horizontal && Math.abs(dx)>8 && Math.abs(dx)>Math.abs(dy)) {
    drag.horizontal=true;
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add("dragging");
  }
  if (!drag.horizontal) return;
  event.preventDefault();
  const {top,travel}=geometry();
  const position=clamp((drag.scroll-top)/travel-dx/viewport.clientWidth/(panels.length-1));
  window.scrollTo({top:top+position*travel,behavior:"instant"});
  schedule();
});
function endDrag() {
  if (drag?.horizontal) {
    if(viewport.hasPointerCapture(drag.id))viewport.releasePointerCapture(drag.id);
    const {top,travel}=geometry();
    go(Math.round(clamp((scrollY-top)/travel)*(panels.length-1)));
  }
  drag=null;
  viewport.classList.remove("dragging");
}
viewport.addEventListener("pointerup",endDrag);
viewport.addEventListener("pointercancel",endDrag);
window.addEventListener("pointerup",endDrag);
window.addEventListener("scroll",schedule,{passive:true});
window.addEventListener("resize",schedule);
window.addEventListener("ha:route",schedule);
schedule();
})();

// template/11-comparison.html
(() => {
"use strict";
const root = document.getElementById('11');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const video=root.querySelector("video");
video.muted=true;
const observer=new IntersectionObserver(entries=>{
  if(entries[0].isIntersecting && document.body.dataset.page==="product") video.play().catch(()=>{});
  else video.pause();
},{threshold:.15});
observer.observe(video);
window.addEventListener("ha:route",()=>{
  if(document.body.dataset.page!=="product")video.pause();
});
})();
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

document.body.dataset.ready = "true";
window.dispatchEvent(new Event("ha:ready"));
