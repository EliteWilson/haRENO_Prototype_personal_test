(() => {
  "use strict";
  const story = document.querySelector(".story"),
    product = document.getElementById("product"),
    yellow = document.getElementById("yellow"),
    triangle = document.getElementById("triangle"),
    heroCopy = document.getElementById("heroCopy"),
    secondCopy = document.getElementById("secondCopy"),
    scrollPrompt = document.getElementById("scrollPrompt"),
    opening = document.getElementById("opening");
  // The real home page is visible through the expanding SVG mask.
  // No cloned navigation, typography, or duplicate PNG is rendered.

  let revealCharIndex = 0;
  secondCopy.querySelectorAll(".reveal-text").forEach((line) => {
    const text = line.textContent;
    line.setAttribute("aria-label", text);
    line.replaceChildren(...Array.from(text, (value) => {
      const char = document.createElement("span");
      char.className = "reveal-char";
      char.setAttribute("aria-hidden", "true");
      char.style.setProperty("--direction", revealCharIndex % 2 ? 1 : -1);
      char.style.setProperty("--char", revealCharIndex++);
      char.textContent = value;
      return char;
    }));
  });
  secondCopy.classList.add("text-ready");

  // Decide after layout/scroll restoration whether the story opening is in view.
  let openingLocked = false;
  let openingInitialized = false;
  const scrollSnapshotKey = "hareno:scroll:" + location.pathname;
  let reloadPosition = null;
  try {
    if (performance.getEntriesByType("navigation")[0]?.type === "reload") {
      const saved = JSON.parse(sessionStorage.getItem(scrollSnapshotKey) || "null");
      if (saved?.hash === location.hash && Number.isFinite(saved.y)) reloadPosition = saved.y;
    }
  } catch { /* Native scroll restoration remains the fallback. */ }
  window.addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(scrollSnapshotKey, JSON.stringify({ hash: location.hash, y: window.scrollY }));
    } catch { /* Storage may be unavailable in private/local contexts. */ }
  });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function stopScroll(e) {
    if (openingLocked) e.preventDefault();
  }
  function stopKeys(e) {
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
        "Spacebar",
      ].includes(e.key)
    )
      e.preventDefault();
  }
  window.addEventListener("wheel", stopScroll, { passive: false });
  window.addEventListener("touchmove", stopScroll, { passive: false });
  window.addEventListener("keydown", stopKeys, { passive: false });
  function unlockOpening() {
    openingInitialized = true;
    openingLocked = false;
    document.documentElement.classList.remove("opening-locked", "opening-pending");
    opening.classList.add("done");
    schedule();
  }
  window.__harenoUnlockOpening = unlockOpening;
  function lockOpening() {
    openingInitialized = true;
    openingLocked = true;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.classList.add("opening-locked");
    document.documentElement.classList.remove("opening-pending");
    opening.classList.remove("done");
  }
  opening.addEventListener("animationend", (e) => {
    if (
      e.animationName === "openingUnlockCue" ||
      (e.target === opening && e.animationName === "openingOff")
    )
      unlockOpening();
  });
  function initializeOpening() {
    if (reloadPosition !== null) {
      window.scrollTo({ top: reloadPosition, behavior: "instant" });
      reloadPosition = null;
    }
    if (openingInitialized) return;
    const rect = story.getBoundingClientRect();
    const storyVisible = document.body.dataset.page === "home" && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
    if (storyVisible && !reducedMotion.matches) lockOpening();
    else unlockOpening();
  }

  let request = 0;
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  const smooth = (t) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  let mobileArrowShoulder = .7;
  function updateStoryGeometry() {
    if (innerWidth > 700) return;
    const height = product.parentElement.clientHeight;
    const width = triangle.offsetWidth;
    // 120-degree apex: horizontal run = height / (2 * tan(60deg)).
    mobileArrowShoulder = Math.max(0, 1 - height / (2 * Math.sqrt(3) * Math.max(1, width)));
    triangle.style.setProperty("--arrow-shoulder", `${mobileArrowShoulder * 100}%`);
  }
  // Complete the brush earlier, leaving more scroll distance for the timed reveal.
  const brushScrollStart = 0.055;
  const brushScrollEnd = 0.56;
  let revealPhase = "brush";
  let triangleAnimation = null;
  function resetSecondReveal() {
    triangleAnimation?.cancel();
    triangleAnimation = null;
    triangle.style.transform = "translate3d(-104%,0,0)";
    secondCopy.classList.remove("is-playing");
    revealPhase = "brush";
  }
  function startTriangle() {
    if (revealPhase !== "brush") return;
    revealPhase = "triangle";
    triangleAnimation = triangle.animate(
      [{ transform: "translate3d(-104%,0,0)" }, { transform: "translate3d(0,0,0)" }],
      { duration: reducedMotion.matches ? 0 : 720, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" },
    );
    triangleAnimation.onfinish = () => {
      triangle.style.transform = "translate3d(0,0,0)";
      triangleAnimation.cancel();
      triangleAnimation = null;
      revealPhase = "paste";
      secondCopy.classList.add("is-playing");
      schedule();
    };
  }
  function positionCopy(w, h, mobile, height, centerX, centerY, angle) {
    const image = product.querySelector("img");
    const width = height * (image.naturalWidth || 231) / (image.naturalHeight || 2048);
    const radians = angle * Math.PI / 180;
    const cos = Math.cos(radians), sin = Math.sin(radians);
    // Alpha-weighted bristle center: approximately (84,132) in the 231 x 2048 PNG.
    // The image is mirrored by scaleX(-1) before the product rotates.
    const project = (x, y) => {
      const dx = (1 - x / 231 - .5) * width;
      const dy = (y / 2048 - .5) * height;
      return { x: centerX + dx * cos - dy * sin, y: centerY + dx * sin + dy * cos };
    };
    const bristle = project(84, 132);
    const brushRight = Math.max(...[[0,10],[180,10],[0,260],[180,260]].map(([x,y]) => project(x,y).x));
    const stage = product.parentElement.getBoundingClientRect();
    const availableWidth = product.parentElement.clientWidth;
    const blue = triangle.getBoundingClientRect();
    const yFraction = Math.min(1, Math.max(0, bristle.y / product.parentElement.clientHeight));
    const shoulder = mobile ? mobileArrowShoulder : .72;
    const blueEdge = Math.max(0, blue.left - stage.left + blue.width * (shoulder + (1 - shoulder) * (1 - Math.abs(2 * yFraction - 1))));
    const gap = mobile ? 12 : Math.max(24, w * .02);
    const margin = mobile ? 12 : 24;
    let left;
    if (mobile) {
      left = Math.max(availableWidth * .48, brushRight + gap);
      secondCopy.style.maxWidth = `${Math.max(1, availableWidth - margin - left)}px`;
    } else {
      secondCopy.style.maxWidth = `${Math.max(1, availableWidth - blueEdge - margin * 2)}px`;
      left = (blueEdge + availableWidth) / 2 - secondCopy.offsetWidth / 2;
      left = Math.max(left, brushRight + gap);
    }
    left = Math.min(left, availableWidth - margin - secondCopy.offsetWidth);
    const top = Math.max(76, Math.min(h - secondCopy.offsetHeight - 24, bristle.y - secondCopy.offsetHeight / 2));
    secondCopy.style.left = `${left}px`;
    secondCopy.style.top = `${top}px`;
  }
  function render() {
    request = 0;
    const w = window.innerWidth,
      h = window.innerHeight,
      mobile = w <= 700;
    const distance = Math.max(1, story.offsetHeight - h);
    const raw = clamp(-story.getBoundingClientRect().top / distance);
    // Begin after the home composition is fully visible; animate continuously with scroll.
    const t = smooth(clamp((raw - brushScrollStart) / (brushScrollEnd - brushScrollStart)));
    yellow.style.opacity = "1";
    heroCopy.style.opacity = String(1 - smooth(clamp(t / 0.43)));
    heroCopy.style.transform = `translate3d(0,${-32 * t}px,0)`;
    if (t < .98) resetSecondReveal();
    else if (t >= 1) startTriangle();
    scrollPrompt.style.opacity = String(1 - smooth(clamp(t / 0.3)));
    // One persistent PNG travels from the first panel into the second (no crossfade or redraw).
    const h0 = mobile ? w * 2.5 : w * 2.5;
    const h1 = mobile ? h * 2.8 : h * 4.4;
    const x0 = mobile ? w * 1.3 : w * 1.3,
      y0 = mobile ? h * 0.56 : h * 0.56;
    const x1 = mobile ? w * 0.18 : w * 0.2;
    // Put the bristle center at the blue arrow's apex (half the stage height).
    const y1 = product.parentElement.clientHeight * .5 + (.5 - 132 / 2048) * h1;

    const move = smooth(clamp(t));
    product.style.height = `${mix(h0, h1, move)}px`;
    product.style.left = `${mix(x0, x1, move)}px`;
    product.style.top = `${mix(y0, y1, move)}px`;
    product.style.transform = `translate3d(-50%,-50%,0) rotate(${mix(-90, 0, move)}deg)`;
    positionCopy(w, h, mobile, mix(h0, h1, move), mix(x0, x1, move), mix(y0, y1, move), mix(-90, 0, move));
  }
  function schedule() {
    if (!request) request = requestAnimationFrame(render);
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", () => { updateStoryGeometry(); schedule(); });
  window.addEventListener("load", () => { updateStoryGeometry(); schedule(); });
  product.querySelector("img").addEventListener("load", schedule);
  updateStoryGeometry();
  render();
  requestAnimationFrame(() => requestAnimationFrame(initializeOpening));
  const replay = document.getElementById("replay");
  replay.addEventListener("click", () => {
    lockOpening();
    opening.style.animation = "none";
    opening.querySelectorAll("*").forEach((n) => (n.style.animation = "none"));
    void opening.offsetWidth;
    opening.style.animation = "";
    opening.querySelectorAll("*").forEach((n) => (n.style.animation = ""));
    if (reducedMotion.matches) unlockOpening();
    schedule();
  });
})();

(() => {
  "use strict";
  const home = document.getElementById("homeView"),
    productView = document.getElementById("productView"),
    globalBar = document.getElementById("globalBar"),
    mobileNav = document.getElementById("mobileNav"),
    menuToggle = document.getElementById("menuToggle"),
    storyMenuToggle = document.getElementById("storyMenuToggle");
  const homeHashes = new Set(["", "home", "top", "about"]);
  const allHashes = new Set([
    "home",
    "top",
    "about",
    "products",
    "features",
    "comparison",
    "usage",
    "faq",
    "channels",
  ]);
  let currentPage = "",
    lastHash = "",
    rAF = 0,
    statsStarted = false,
    ignoreHashChange = false;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  function setMenuOpen(open) {
    mobileNav.classList.toggle("open", open);
    mobileNav.inert = !open;
    mobileNav.setAttribute("aria-hidden", String(!open));
    [menuToggle, storyMenuToggle].forEach((button) => {
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "關閉選單" : "開啟選單");
    });
    document.body.classList.toggle("menu-locked", open);
  }
  function closeMenu() {
    setMenuOpen(false);
  }
  menuToggle.addEventListener("click", () =>
    setMenuOpen(!mobileNav.classList.contains("open")),
  );
  storyMenuToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    menuToggle.click();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && mobileNav.classList.contains("open")) {
      closeMenu();
      (document.body.classList.contains("at-intro")
        ? storyMenuToggle
        : menuToggle
      ).focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (
      !mobileNav.contains(e.target) &&
      !menuToggle.contains(e.target) &&
      !storyMenuToggle.contains(e.target)
    )
      closeMenu();
  });
  window.addEventListener("resize", () => {
    if (innerWidth > 700) closeMenu();
  });
  function route(hash, scroll = true) {
    hash = hash.replace(/^#/, "");
    if (!allHashes.has(hash)) hash = "home";
    const nextPage = homeHashes.has(hash) ? "home" : "product";
    const changed = currentPage !== nextPage;
    if (
      nextPage === "product" &&
      typeof window.__harenoUnlockOpening === "function"
    )
      window.__harenoUnlockOpening();
    document.body.classList.add("route-ready");
    document.body.dataset.page = nextPage;
    currentPage = nextPage;
    lastHash = hash;
    closeMenu();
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
        queueScroll();
      });
    } else queueScroll();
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
  const feature = document.getElementById("features"),
    track = document.getElementById("featureTrack"),
    buttons = Array.from(document.querySelectorAll("[data-slide]")),
    featureCounter = document.getElementById("featureCounter");
  function clamp(n, a = 0, b = 1) {
    return Math.max(a, Math.min(b, n));
  }
  function smooth(t) {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  }
  function staged(x) {
    const whole = Math.min(1, Math.floor(x)),
      local = x - whole;
    return whole + smooth((local - 0.18) / 0.64);
  }
  function renderFeature() {
    const rect = feature.getBoundingClientRect(),
      denom = feature.offsetHeight - innerHeight,
      raw = clamp(-rect.top / Math.max(1, denom));
    const move = staged(raw * 2);
    track.style.transform = `translate3d(${-move * innerWidth}px,0,0)`;
    const active = Math.round(move);
    buttons.forEach((b, i) => {
      b.classList.toggle("active", i === active);
      b.setAttribute("aria-current", String(i === active));
    });
    featureCounter.textContent = String(active + 1).padStart(2, "0") + " / 03";
  }
  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      const idx = +b.dataset.slide;
      const absoluteTop = feature.getBoundingClientRect().top + window.scrollY;
      const travel = feature.offsetHeight - innerHeight;
      window.scrollTo({
        top: absoluteTop + (travel * idx) / 2,
        behavior: reduced ? "instant" : "smooth",
      });
    }),
  );
  function updateBar() {
    const onHome = currentPage === "home";
    const story = document.querySelector(".story");
    const rect = story.getBoundingClientRect();
    const inStory = onHome && rect.bottom > Math.min(innerHeight * 0.85, 720);
    document.body.classList.toggle("at-intro", inStory);
    const mobile = innerWidth <= 700;
    globalBar.classList.toggle("is-hidden", inStory && !mobile);
    globalBar.classList.toggle("at-hero", inStory && mobile);
    if (currentPage === "product") globalBar.classList.remove("is-hidden");
  }
  function queueScroll() {
    if (!rAF)
      rAF = requestAnimationFrame(() => {
        rAF = 0;
        renderFeature();
        updateBar();
        checkStatsVisibility();
      });
  }
  window.addEventListener("scroll", queueScroll, { passive: true });
  window.addEventListener("resize", queueScroll);
  // Count once, after all three number rows stay fully visible for 500ms.
  const statsNumbers = Array.from(document.querySelectorAll("#about .stats-grid .stat-num"));
  let statsStartTimer = null;
  function statsFullyVisible() {
    if (currentPage !== "home" || !statsNumbers.length) return false;
    const header = globalBar.getBoundingClientRect();
    const safeTop = getComputedStyle(globalBar).visibility !== "hidden" ? Math.max(0, header.bottom) : 0;
    const viewportWidth = document.documentElement.clientWidth;
    return statsNumbers.every((number) => {
      const rect = number.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.top >= safeTop &&
        rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= viewportWidth;
    });
  }
  function checkStatsVisibility() {
    if (statsStarted) return;
    if (!statsFullyVisible()) {
      clearTimeout(statsStartTimer);
      statsStartTimer = null;
      return;
    }
    if (statsStartTimer !== null) return;
    statsStartTimer = setTimeout(() => {
      statsStartTimer = null;
      if (statsFullyVisible()) startCounters();
    }, 500);
  }
  function startCounters() {
    if (statsStarted) return;
    statsStarted = true;
    clearTimeout(statsStartTimer);
    statsStartTimer = null;
    statsObserver.disconnect();
    const els = Array.from(document.querySelectorAll("[data-counter]"));
    if (reduced) {
      els.forEach(
        (e) =>
          (e.textContent = Number(e.dataset.counter).toLocaleString("en-US")),
      );
      return;
    }
    const start = performance.now(),
      duration = 1700;
    function frame(t) {
      const eased = 1 - Math.pow(1 - clamp((t - start) / duration), 3);
      els.forEach((el) => {
        el.textContent = Math.floor(
          Number(el.dataset.counter) * eased,
        ).toLocaleString("en-US");
      });
      if (eased < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  const statsObserver = new IntersectionObserver(
    checkStatsVisibility,
    { threshold: [0, 1] },
  );
  statsNumbers.forEach((number) => statsObserver.observe(number));
  const revealObserver = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-shown");
          revealObserver.unobserve(e.target);
        }
      }),
    { threshold: 0.1, rootMargin: "0px 0px 25px 0px" },
  );
  document
    .querySelectorAll(".reveal")
    .forEach((el) => revealObserver.observe(el));
  // Accordion: one FAQ open at a time.
  document.querySelectorAll(".faq-item button").forEach((btn) =>
    btn.addEventListener("click", () => {
      const item = btn.closest(".faq-item");
      const wasOpen = item.classList.contains("open");
      document.querySelectorAll(".faq-item").forEach((q) => {
        q.classList.remove("open");
        q.querySelector("button").setAttribute("aria-expanded", "false");
      });
      if (!wasOpen) {
        item.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
      }
    }),
  );
  route(
    location.hash || "#home",
    Boolean(location.hash && location.hash !== "#home"),
  );
  setTimeout(queueScroll, 70);
})();
