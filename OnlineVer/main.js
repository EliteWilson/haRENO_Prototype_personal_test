// Static Beta_v14: content is already present in index.html.
document.body.classList.add("js-enabled");
(() => {
  "use strict";

  // Opt in through the page URL, e.g. _test_index.html?contentBrush=true.
  if (
    new URLSearchParams(window.location.search).get("contentBrush") !== "true"
  )
    return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, min = 0, max = 1) =>
    Math.max(min, Math.min(max, value));
  const mix = (from, to, progress) => from + (to - from) * progress;
  const smooth = (value) => {
    const progress = clamp(value);
    return progress * progress * (3 - 2 * progress);
  };
  const triangle = (value) => 1 - Math.abs((value % 2) - 1);
  const durations = {
    sweep: 3400,
    bass: 3900,
    loops: 3800,
    zigzag: 3400,
    freestyle: 4200,
  };

  const effects = {
    a: "sweep",
    b: "bass",
    c: "loops",
    d: "zigzag",
    e: "freestyle",
  };
  const imageURL = new URL(
    "assets/image/hero-toothbrush.png",
    document.currentScript.src,
  );
  const instances = new Map();
  const candidates = new Set();
  let debug = document.body?.hasAttribute("data-brush-debug") || false;
  let pending = 0;
  const brushAsset = new Image();
  brushAsset.decoding = "async";
  brushAsset.fetchPriority = "high";
  let brushAssetState = "loading";
  function settleBrushAsset(ready) {
    if (brushAssetState !== "loading") return;
    clearTimeout(brushAssetTimer);
    brushAssetState = ready ? "ready" : "failed";
    if (!pending) pending = requestAnimationFrame(checkCandidates);
  }
  const brushAssetTimer = setTimeout(() => settleBrushAsset(false), 10000);
  brushAsset.src = imageURL.href;
  brushAsset.decode().then(() => settleBrushAsset(true), () => settleBrushAsset(false));
  function brushPath(effect, progress, bounds, repeat = 2) {
    const { left, right, center, amplitude } = bounds;
    const width = right - left;
    const turn = Math.PI * 2;
    switch (effect) {
      case "sweep": {
        const pass = progress * repeat * 2;
        return {
          x: mix(left, right, smooth(triangle(pass))),
          y: center + Math.sin(pass * Math.PI * 0.5) * amplitude * 0.65,
          angle: -66 + Math.cos(pass * Math.PI) * 17,
        };
      }
      case "bass":
        return {
          x:
            mix(left, right, progress) +
            Math.sin(progress * turn * repeat * 8) * Math.min(14, width * 0.04),
          y:
            center +
            Math.sin(progress * turn * repeat) * amplitude * 0.8 +
            Math.cos(progress * turn * repeat * 8) * 4,
          angle: -45 + Math.sin(progress * turn * repeat * 8) * 8,
        };
      case "loops":
        return {
          x:
            mix(left + 18, right - 18, progress) +
            Math.cos(progress * turn * repeat) * Math.min(21, width * 0.2),
          y: center + Math.sin(progress * turn * repeat) * amplitude,
          angle: -68 + Math.sin(progress * turn * repeat) * 27,
        };
      case "zigzag":
        return {
          x: mix(left, right, triangle(progress * repeat * 2)),
          y:
            center +
            (triangle(progress * repeat + 0.5) * 2 - 1) * amplitude * 1.35,
          angle: -90 + Math.sin(progress * turn * repeat) * 35,
        };
      default:
        return {
          x:
            mix(left, right, 0.5 - 0.44 * Math.cos(progress * turn * repeat)) +
            Math.sin(progress * turn * repeat * 4) * 9,
          y:
            center +
            (Math.sin(progress * turn * repeat * 2) * 0.7 +
              Math.sin(progress * turn * repeat * 4.5) * 0.3) *
              amplitude *
              1.2,
          angle: -65 + Math.sin(progress * turn * repeat * 1.75) * 48,
        };
    }
  }

  class BrushText {
    constructor(text) {
      this.text = text;
      this.effect = effects[text.dataset.brush];
      this.duration = durations[this.effect];
      this.timeScale = 1;
      this.elapsed = 0;
      this.previousTime = null;
      this.particles = [];
      this.frame = 0;
      this.running = false;
      this.visible = false;
      this.started = false;
      this.emitTime = 0;
    }

    createLayer() {
      if (this.layer) return;
      this.layer = document.createElement("div");
      this.layer.className = "brush-effect-layer";
      this.layer.setAttribute("aria-hidden", "true");
      this.canvas = document.createElement("canvas");
      this.context = this.canvas.getContext("2d");
      this.brush = document.createElement("div");
      this.brush.className = "brush-effect-toothbrush";
      const image = brushAsset.cloneNode(false);
      this.brushImage = image;
      image.alt = "";
      image.draggable = false;
      this.brush.append(image);
      this.layer.append(this.canvas, this.brush);
      document.body.append(this.layer);
    }

    measure() {
      const range = document.createRange();
      range.selectNodeContents(this.text);
      const rectangles = [...range.getClientRects()].filter(
        (rect) => rect.width > 1 && rect.height > 1,
      );
      const lines = [];
      for (const rect of rectangles) {
        const line = lines.find(
          (item) =>
            Math.abs(item.top - rect.top) <
            Math.min(item.height, rect.height) * 0.5,
        );
        if (line) {
          line.left = Math.min(line.left, rect.left);
          line.right = Math.max(line.right, rect.right);
          line.bottom = Math.max(line.bottom, rect.bottom);
          line.height = line.bottom - line.top;
        } else {
          lines.push({
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            height: rect.height,
          });
        }
      }
      const elementRect = this.text.getBoundingClientRect();
      if (this.scope === "container") {
        lines.splice(0, lines.length, {
          left: elementRect.left,
          right: elementRect.right,
          top: elementRect.top,
          bottom: elementRect.bottom,
          height: elementRect.height,
        });
      }
      for (const line of lines) {
        // Font glyph bounds can extend beyond a tight CSS line-height.
        line.left = Math.max(line.left, elementRect.left);
        line.right = Math.min(line.right, elementRect.right);
        line.top = Math.max(line.top, elementRect.top);
        line.bottom = Math.min(line.bottom, elementRect.bottom);
        line.height = line.bottom - line.top;
      }
      this.lines = lines.sort((a, b) => a.top - b.top);
      if (!lines.length) return false;
      const margin = 45;
      this.originX = Math.max(
        0,
        Math.min(...lines.map((line) => line.left)) - margin,
      );
      this.originY = Math.min(...lines.map((line) => line.top)) - margin;
      const width = Math.max(
        1,
        Math.ceil(
          Math.min(
            innerWidth,
            Math.max(...lines.map((line) => line.right)) + margin,
          ) - this.originX,
        ),
      );
      const height = Math.ceil(
        Math.max(...lines.map((line) => line.bottom)) - this.originY + margin,
      );
      const ratio = Math.min(devicePixelRatio || 1, 2);
      if (
        this.width !== width ||
        this.height !== height ||
        this.ratio !== ratio
      ) {
        this.width = width;
        this.height = height;
        this.ratio = ratio;
        this.canvas.width = Math.ceil(width * ratio);
        this.canvas.height = Math.ceil(height * ratio);
        this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      this.layer.style.transform =
        "translate3d(" +
        (this.originX + scrollX) +
        "px," +
        (this.originY + scrollY) +
        "px,0)";
      this.layer.style.width = width + "px";
      this.layer.style.height = height + "px";
      return true;
    }

    canPlay() {
      if (document.hidden) return false;
      if (document.documentElement.classList.contains("fv-opening-locked"))
        return false;
      if (document.body.classList.contains("menu-locked")) return false;
      if (this.text.closest(".reveal:not(.is-shown)")) return false;
      if (
        !this.revealing &&
        this.text
          .getAnimations()
          .some(
            (animation) =>
              animation !== this.revealAnimation &&
              animation.playState === "running",
          )
      )
        return false;
      for (
        let parent = this.text.parentElement;
        parent;
        parent = parent.parentElement
      ) {
        const style = getComputedStyle(parent);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          Number(style.opacity) < 0.999
        )
          return false;
        if (
          parent
            .getAnimations()
            .some((animation) => animation.playState === "running")
        )
          return false;
      }
      return true;
    }

    setVisible(visible) {
      this.visible = visible && this.canPlay();
      if (this.visible && !this.started) this.start();
      if (this.visible && this.running && !this.frame) {
        this.previousTime = null;
        this.frame = requestAnimationFrame((now) => this.tick(now));
      }
      if (!this.visible && this.frame) {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.previousTime = null;
      }
      if (this.layer) this.layer.hidden = !this.visible;
    }

    start() {
      if (!reducedMotion.matches && brushAssetState === "loading") return;
      this.started = true;
      if (brushAssetState === "failed") { this.finish(); return; }
      this.effect = effects[this.text.dataset.brush] || "sweep";
      this.duration = durations[this.effect];
      const specified = Number(
        this.text.dataset.brushDuration || this.text.dataset.brushTime,
      );
      const seconds =
        Number.isFinite(specified) && specified > 0 ? specified : 1.5;
      const scale = (this.duration + 350) / (seconds * 1000);
      this.timeScale =
        seconds > 0 && Number.isFinite(scale) && scale > 0 ? scale : 1;
      this.scope =
        this.text.dataset.brushScope === "lines" ? "lines" : "container";
      const repeat = Number(this.text.dataset.brushRepeat);
      this.repeat =
        Number.isFinite(repeat) && repeat > 0
          ? clamp(Math.round(repeat), 1, 3)
          : 2;
      const delay = Number(this.text.dataset.brushDelay);
      this.delay = Number.isFinite(delay) && delay > 0 ? delay * 1000 : 0;
      this.waited = 0;
      this.revealElapsed = 0;
      this.shineMode = ["alpha", "container"].includes(
        this.text.dataset.brushShine,
      )
        ? this.text.dataset.brushShine
        : "none";
      this.shineDuration = { alpha: 450, container: 700 }[this.shineMode] || 0;
      this.alphaMaskKey = "";
      this.revealing = false;
      if (reducedMotion.matches) {
        this.finish();
        return;
      }
      this.createLayer();
      this.running = true;
      this.text.dataset.brushState = "brushing";
      this.frame = requestAnimationFrame((now) => this.tick(now));
    }

    replay() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.started = false;
      this.running = false;
      this.elapsed = 0;
      this.emitTime = 0;
      this.previousTime = null;
      this.particles = [];
      this.revealAnimation?.cancel();
      this.revealAnimation = null;
      this.text.classList.remove("brush-revealed");
      this.text.dataset.brushState = "waiting";
      if (this.layer) {
        this.brush.style.opacity = 0;
        this.context.clearRect(0, 0, this.width, this.height);
      }
      checkCandidates();
    }
    emit(point) {
      const count = this.effect === "bass" ? 4 : 3;
      for (let index = 0; index < count; index++) {
        const large = this.effect === "freestyle" && Math.random() > 0.65;
        this.particles.push({
          x: point.x + (Math.random() - 0.5) * 32,
          y: point.y + (Math.random() - 0.5) * 26,
          radius: large
            ? 10 + Math.random() * 12
            : 2.5 + Math.random() * (this.effect === "bass" ? 5 : 9),
          vx: (Math.random() - 0.5) * (large ? 55 : 22),
          vy: -(14 + Math.random() * 30),
          age: 0,
          life: 0.5 + Math.random() * 1,
          ring: large || Math.random() > 0.65,
        });
      }
      if (this.particles.length > 160)
        this.particles.splice(0, this.particles.length - 160);
    }

    drawParticles(seconds) {
      const ctx = this.context;
      ctx.clearRect(0, 0, this.width, this.height);
      this.particles = this.particles.filter(
        (particle) => particle.age < particle.life,
      );
      for (const bubble of this.particles) {
        bubble.age += seconds;
        bubble.x += bubble.vx * seconds;
        bubble.y += bubble.vy * seconds;
        const remaining = clamp(1 - bubble.age / bubble.life);
        ctx.globalAlpha = remaining * 0.85;
        ctx.beginPath();
        ctx.arc(
          bubble.x,
          bubble.y,
          bubble.radius * (0.7 + remaining * 0.3),
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = bubble.ring
          ? "rgba(255,255,255,.12)"
          : "rgba(255,255,255,.92)";
        ctx.fill();
        ctx.lineWidth = bubble.ring ? 1.3 : 0.6;
        ctx.strokeStyle = "rgba(255,255,255,.9)";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(
          bubble.x - bubble.radius * 0.26,
          bubble.y - bubble.radius * 0.3,
          Math.max(1, bubble.radius * 0.18),
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    tick(now) {
      this.frame = 0;
      if (!this.visible || !this.running) return;
      if (!this.canPlay()) {
        this.setVisible(false);
        return;
      }
      if (!this.brushImage.complete) {
        this.previousTime = null;
        this.frame = requestAnimationFrame((time) => this.tick(time));
        return;
      }
      if (!this.brushImage.naturalWidth) { this.finish(); return; }
      if (!this.measure()) return;
      const delta =
        this.previousTime === null ? 0 : Math.max(0, now - this.previousTime);
      this.previousTime = now;
      if (this.waited < this.delay) {
        this.waited += delta;
        this.frame = requestAnimationFrame((time) => this.tick(time));
        return;
      }
      if (this.revealing) {
        this.revealElapsed += delta;
        this.drawParticles(Math.min(delta / 1000, 0.05));
        if (this.shineDuration && this.revealElapsed > 450)
          this.drawShine(
            clamp((this.revealElapsed - 450) / this.shineDuration),
          );
        if (
          this.revealElapsed >=
          450 + this.shineDuration + (this.shineDuration ? 100 : 0)
        ) {
          this.finish();
          return;
        }
        this.frame = requestAnimationFrame((time) => this.tick(time));
        return;
      }
      this.elapsed += delta * this.timeScale;
      const progress = clamp(this.elapsed / this.duration);
      const lineIndex = Math.min(
        this.lines.length - 1,
        Math.floor(progress * this.lines.length),
      );
      const line = this.lines[lineIndex];
      const localProgress = Math.min(
        1,
        progress * this.lines.length - lineIndex,
      );
      const bounds = {
        left: line.left - this.originX,
        right: line.right - this.originX,
        center: (line.top + line.bottom) / 2 - this.originY,
        amplitude: line.height * 0.3,
      };
      const point = brushPath(this.effect, localProgress, bounds, this.repeat);
      // Fit the entire bristle rectangle inside the current text line, even while rotating.
      const brushSizeScale = innerWidth >= 768 ? 1.2 : 0.85;
      const length =
        Math.min(
          320,
          (line.height * 0.72 * 2048) / 320,
          ((line.right - line.left) * 0.7 * 2048) / 320,
        ) * brushSizeScale;
      const scale = length / 2048;
      const radians = (point.angle * Math.PI) / 180;
      const corners = [
        [0, 0],
        [180, 0],
        [180, 260],
        [0, 260],
      ].map(([x, y]) => ({
        x:
          ((x - 84) * Math.cos(radians) - (y - 132) * Math.sin(radians)) *
          scale,
        y:
          ((x - 84) * Math.sin(radians) + (y - 132) * Math.cos(radians)) *
          scale,
      }));
      const minX = Math.min(...corners.map((p) => p.x));
      const maxX = Math.max(...corners.map((p) => p.x));
      const minY = Math.min(...corners.map((p) => p.y));
      const maxY = Math.max(...corners.map((p) => p.y));
      point.x = clamp(point.x, bounds.left - minX, bounds.right - maxX);
      point.y = clamp(
        point.y,
        line.top - this.originY - minY,
        line.bottom - this.originY - maxY,
      );
      this.brush.style.setProperty("--brush-length", length + "px");
      this.brush.style.setProperty(
        "--brush-width",
        (length * 231) / 2048 + "px",
      );
      const entry = smooth(this.elapsed / 300);
      const exit = smooth((this.elapsed - this.duration) / 350);
      const x = point.x - (1 - entry) * 80 + exit * 110;
      const y = point.y + (1 - entry) * 65 - exit * 80;
      this.brush.style.transform =
        "translate3d(" + x + "px," + y + "px,0) rotate(" + point.angle + "deg)";
      this.brush.style.opacity = entry * (1 - exit);
      this.layer.dataset.effect = this.text.dataset.brush;
      this.layer.dataset.scope = this.scope;
      this.layer.dataset.phase =
        this.elapsed < 300
          ? "enter"
          : this.elapsed < this.duration
            ? "brush"
            : "leave";
      this.layer.dataset.contactX = this.originX + point.x;
      this.layer.dataset.contactY = this.originY + point.y;
      this.layer.dataset.inBounds = corners.every(
        (p) =>
          point.x + this.originX + p.x >= line.left - 0.01 &&
          point.x + this.originX + p.x <= line.right + 0.01 &&
          point.y + this.originY + p.y >= line.top - 0.01 &&
          point.y + this.originY + p.y <= line.bottom + 0.01,
      );
      if (this.elapsed > 300 && this.elapsed < this.duration) {
        this.emitTime += delta;
        while (this.emitTime >= 35) {
          this.emit(point);
          this.emitTime -= 35;
        }
      }
      this.drawParticles(Math.min(delta / 1000, 0.05));
      if (debug && !exit) this.drawGuide(line, point, corners);
      if (this.elapsed >= this.duration + 350) {
        this.revealing = true;
        this.text.classList.add("brush-revealed");
        this.text.dataset.brushState = "revealing";
        this.revealAnimation = this.text.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 450, easing: "ease-out" },
        );
      }
      this.frame = requestAnimationFrame((time) => this.tick(time));
    }

    updateAlphaMask() {
      const target = this.text.getBoundingClientRect();
      const images =
        this.text.tagName === "IMG"
          ? [this.text]
          : [...this.text.querySelectorAll("img")];
      const key = [
        this.width,
        this.height,
        this.ratio,
        innerWidth,
        target.width,
        target.height,
        target.left - this.originX,
        target.top - this.originY,
        this.text.textContent,
        ...images.map((img) => img.currentSrc + ":" + img.naturalWidth),
      ].join("|");
      if (key === this.alphaMaskKey) return;
      this.alphaMaskKey = key;
      this.alphaMaskCanvas ||= document.createElement("canvas");
      const mask = this.alphaMaskCanvas;
      mask.width = this.canvas.width;
      mask.height = this.canvas.height;
      const ctx = mask.getContext("2d");
      ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
      // Transparent images retain their real pixel alpha, including nested logos.
      for (const img of images) {
        if (!img.complete || !img.naturalWidth) continue;
        const rect = img.getBoundingClientRect();
        const style = getComputedStyle(img);
        if (!rect.width || !rect.height || style.visibility === "hidden")
          continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(
          rect.left - this.originX,
          rect.top - this.originY,
          rect.width,
          rect.height,
        );
        ctx.clip();
        let width = rect.width,
          height = rect.height;
        if (
          ["contain", "cover", "scale-down", "none"].includes(style.objectFit)
        ) {
          let scale =
            style.objectFit === "cover"
              ? Math.max(width / img.naturalWidth, height / img.naturalHeight)
              : Math.min(width / img.naturalWidth, height / img.naturalHeight);
          if (style.objectFit === "none") scale = 1;
          if (style.objectFit === "scale-down") scale = Math.min(1, scale);
          width = img.naturalWidth * scale;
          height = img.naturalHeight * scale;
        }
        const position = style.objectPosition.split(" ");
        const offset = (value, space) =>
          value?.endsWith("%")
            ? (space * parseFloat(value)) / 100
            : parseFloat(value) || 0;
        ctx.drawImage(
          img,
          rect.left - this.originX + offset(position[0], rect.width - width),
          rect.top -
            this.originY +
            offset(position[1] || position[0], rect.height - height),
          width,
          height,
        );
        ctx.restore();
      }
      // Use the browser's actual glyph positions, including line wrapping and letter spacing.
      const walker = document.createTreeWalker(this.text, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const segmenter = new Intl.Segmenter(undefined, {
        granularity: "grapheme",
      });
      ctx.fillStyle = "white";
      ctx.textBaseline = "alphabetic";
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (parent.closest("script,style,svg")) continue;
        const style = getComputedStyle(parent);
        if (style.visibility === "hidden" || !parent.getClientRects().length)
          continue;
        ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        ctx.direction = style.direction;
        ctx.textAlign = "left";
        const metrics = ctx.measureText("Mg");
        const ascent =
          metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize) * 0.8;
        const descent =
          metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize) * 0.2;
        for (const { segment, index } of segmenter.segment(node.data)) {
          if (!segment.trim()) continue;
          range.setStart(node, index);
          range.setEnd(node, index + segment.length);
          const rect = range.getBoundingClientRect();
          if (!rect.width || !rect.height) continue;
          const glyph =
            style.textTransform === "uppercase"
              ? segment.toUpperCase()
              : style.textTransform === "lowercase"
                ? segment.toLowerCase()
                : segment;
          ctx.fillText(
            glyph,
            rect.left - this.originX,
            rect.top -
              this.originY +
              (rect.height - ascent - descent) / 2 +
              ascent,
          );
        }
      }
    }

    drawShine(progress) {
      if (this.shineMode === "none" || !progress || progress >= 1) return;
      const alpha = this.shineMode === "alpha";
      // Draw the shine separately so the image mask never clips the bubbles.
      if (alpha) {
        this.updateAlphaMask();
        if (!this.shineCanvas) {
          this.shineCanvas = document.createElement("canvas");
          this.shineContext = this.shineCanvas.getContext("2d");
        }
        if (
          this.shineCanvas.width !== this.canvas.width ||
          this.shineCanvas.height !== this.canvas.height
        ) {
          this.shineCanvas.width = this.canvas.width;
          this.shineCanvas.height = this.canvas.height;
        }
        this.shineContext.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
        this.shineContext.clearRect(0, 0, this.width, this.height);
      }
      const ctx = alpha ? this.shineContext : this.context;
      const left =
        Math.min(...this.lines.map((line) => line.left)) - this.originX;
      const right =
        Math.max(...this.lines.map((line) => line.right)) - this.originX;
      const top =
        Math.min(...this.lines.map((line) => line.top)) - this.originY;
      const bottom =
        Math.max(...this.lines.map((line) => line.bottom)) - this.originY;
      const band = Math.max(
        alpha ? 14 : 22,
        (right - left) * (alpha ? 0.08 : 0.15),
      );
      const x = mix(
        left - band - (bottom - top) * 0.35,
        right + band,
        progress,
      );
      ctx.save();
      ctx.beginPath();
      for (const rect of this.lines)
        ctx.rect(
          rect.left - this.originX,
          rect.top - this.originY,
          rect.right - rect.left,
          rect.height,
        );
      ctx.clip();
      ctx.transform(1, 0, -0.35, 1, x, top);
      const gradient = ctx.createLinearGradient(-band, 0, band, 0);
      gradient.addColorStop(0, "#ffffff00");
      if (alpha) {
        // Neutral silver edges keep a white sweep visible on white artwork.
        gradient.addColorStop(0.22, "#6f6f6f33");
        gradient.addColorStop(0.43, "#ffffff80");
        gradient.addColorStop(0.5, "#ffffffb3");
        gradient.addColorStop(0.57, "#ffffff80");
        gradient.addColorStop(0.78, "#6f6f6f33");
      } else {
        gradient.addColorStop(0.5, "#ffffffbb");
      }
      gradient.addColorStop(1, "#ffffff00");
      ctx.fillStyle = gradient;
      ctx.fillRect(-band, 0, band * 2, bottom - top);
      ctx.restore();
      const glow = Math.sin(progress * Math.PI);
      for (const [fraction, y, size] of [
        [0.3, top + 8, 10],
        [0.76, bottom - 10, 15],
      ]) {
        const sx = mix(left, right, fraction);
        ctx.save();
        ctx.translate(sx, y);
        if (alpha) ctx.globalAlpha = 0.55;
        ctx.scale(glow, glow);
        ctx.fillStyle = "#fff";
        ctx.shadowColor = alpha ? "#ffffff" : "#ffffff";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.quadraticCurveTo(2, -2, size, 0);
        ctx.quadraticCurveTo(2, 2, 0, size);
        ctx.quadraticCurveTo(-2, 2, -size, 0);
        ctx.quadraticCurveTo(-2, -2, 0, -size);
        ctx.fill();
        ctx.restore();
      }
      if (alpha) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(this.alphaMaskCanvas, 0, 0, this.width, this.height);
        ctx.restore();
        this.context.drawImage(this.shineCanvas, 0, 0, this.width, this.height);
      }
      this.layer.dataset.shineMode = alpha ? "alpha" : "container";
      this.layer.dataset.phase = "shine";
    }

    drawGuide(line, point, corners) {
      const ctx = this.context;
      ctx.strokeStyle = "#0073bd";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      for (const rect of this.lines)
        ctx.strokeRect(
          rect.left - this.originX,
          rect.top - this.originY,
          rect.right - rect.left,
          rect.height,
        );
      ctx.setLineDash([]);
      ctx.fillStyle = "#0073bd";
      ctx.font = "12px sans-serif";
      ctx.fillText(
        this.text.dataset.brush,
        line.left - this.originX,
        line.top - this.originY - 7,
      );
      ctx.strokeStyle = "#ff7212";
      ctx.beginPath();
      corners.forEach((corner, index) => {
        if (index) ctx.lineTo(point.x + corner.x, point.y + corner.y);
        else ctx.moveTo(point.x + corner.x, point.y + corner.y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#ff7212";
      ctx.fill();
    }

    finish() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.running = false;
      this.revealAnimation?.cancel();
      this.revealAnimation = null;
      this.text.classList.add("brush-revealed");
      this.text.dataset.brushState = "revealed";
      if (this.layer) {
        this.layer.remove();
        this.layer = null;
      }
    }
  }

  function checkCandidates() {
    pending = 0;
    let waiting = false;
    for (const instance of candidates) {
      instance.setVisible(true);
      if (!instance.started || (instance.running && !instance.visible))
        waiting = true;
    }
    if (waiting) pending = requestAnimationFrame(checkCandidates);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const instance = instances.get(entry.target);
        if (entry.isIntersecting && entry.intersectionRatio >= 0.25)
          candidates.add(instance);
        else {
          candidates.delete(instance);
          instance.setVisible(false);
        }
      }
      if (!pending) pending = requestAnimationFrame(checkCandidates);
    },
    { threshold: [0, 0.25, 1] },
  );

  function mount() {
    debug = document.body.hasAttribute("data-brush-debug");
    for (const text of document.querySelectorAll("[data-brush]")) {
      if (!effects[text.dataset.brush] || instances.has(text)) continue;
      const instance = new BrushText(text);
      instances.set(text, instance);
      text.classList.add("data-brush");
      text.dataset.brushState = "waiting";
      observer.observe(text);
    }
    if (debug && !document.querySelector(".brush-test-controls")) {
      const panel = document.createElement("div");
      panel.className = "brush-test-controls";
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.textContent = "定位線 開";
      toggle.setAttribute("aria-pressed", "true");
      toggle.addEventListener("click", () => {
        debug = !debug;
        toggle.textContent = "定位線 " + (debug ? "開" : "關");
        toggle.setAttribute("aria-pressed", String(debug));
      });
      const replay = document.createElement("button");
      replay.type = "button";
      replay.textContent = "重播可見文字";
      replay.addEventListener("click", () =>
        candidates.forEach((instance) => instance.replay()),
      );
      const label = document.createElement("span");
      label.textContent = "青框 文字範圍 · 紅框 刷毛範圍 · 紅點 接觸中心";
      panel.append(label, toggle, replay);
      document.body.append(panel);
    }
  }
  window.addEventListener("ha:ready", mount);
  document.addEventListener("brush:replay", (event) => {
    const text = event.target.closest("[data-brush]");
    instances.get(text)?.replay();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden)
      candidates.forEach((instance) => instance.setVisible(false));
    else if (!pending) pending = requestAnimationFrame(checkCandidates);
  });
  window.addEventListener(
    "scroll",
    () => {
      for (const instance of candidates) {
        if (!instance.running || !instance.layer) continue;
        const rect = instance.text.getBoundingClientRect();
        if (
          rect.bottom <= 0 ||
          rect.top >= innerHeight ||
          rect.right <= 0 ||
          rect.left >= innerWidth
        ) {
          instance.setVisible(false);
        } else {
          instance.measure();
        }
      }
    },
    { passive: true },
  );
  window.addEventListener("ha:route", () => {
    if (!pending) pending = requestAnimationFrame(checkCandidates);
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches)
      instances.forEach((instance) => {
        if (instance.running) instance.finish();
      });
  });
  mount();
})();


// template/01-mobile-nav.html
(() => {
"use strict";
const root = document.getElementById('1');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const menu = root.querySelector("#mobileNav");
  const button = document.getElementById("menuToggle");
  let isOpen = false;
  let hideTimer;
  function setOpen(open, restoreFocus = false) {
    clearTimeout(hideTimer);
    isOpen = open;
    if (open && menu.hidden) {
      menu.hidden = false;
      // Establish the closed frame before starting the transition from display:none.
      menu.getBoundingClientRect();
    }
    if (!open && (restoreFocus || menu.contains(document.activeElement))) {
      button.focus({ preventScroll: true });
    }
    menu.classList.toggle("open", open);
    document.body.classList.toggle("menu-locked", open);
    menu.inert = !open;
    menu.setAttribute("aria-hidden", String(!open));
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "關閉選單" : "開啟選單");
    document.body.classList.toggle("menu-open", open);
    if (open) menu.querySelector("a").focus({ preventScroll: true });
    else if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      innerWidth >= 1024
    )
      menu.hidden = true;
    else
      hideTimer = setTimeout(() => {
        if (!isOpen) menu.hidden = true;
      }, 280);
  }
  button.addEventListener("click", () => setOpen(!isOpen));
  window.addEventListener("ha:route", () => setOpen(false));
  window.addEventListener("resize", () => {
    if (innerWidth >= 1024) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (!isOpen) return;
    if (event.key === "Escape") setOpen(false, true);
    if (event.key === "Tab") {
      const links = [...menu.querySelectorAll("a")];
      if (event.shiftKey && document.activeElement === links[0]) {
        event.preventDefault();
        button.focus();
      } else if (!event.shiftKey && document.activeElement === links.at(-1)) {
        event.preventDefault();
        button.focus();
      } else if (document.activeElement === button) {
        event.preventDefault();
        (event.shiftKey ? links.at(-1) : links[0]).focus();
      }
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
  // Share the same overlay across home and product routes without duplicating SVG IDs.
  const openingHost = document.createElement("div");
  openingHost.dataset.template = "03";
  openingHost.append(opening);
  document.body.append(openingHost);
  let openingLocked = false;
  let openingRoute = "home";
  let openingInitialized = false;
  const openingSessionKey = "hareno:opening-seen";
  const replayAnimations = new URLSearchParams(location.search).get("ani") === "true";
  function hasSeenOpening() {
    if (replayAnimations) return false;
    try {
      return sessionStorage.getItem(openingSessionKey) === "1";
    } catch {
      return false;
    }
  }
  let openingTimer = 0;
  let revealState = "waiting";
  let blueAnimation = null;
  let lastProgress = 0;
  function closeOpening() {
    const wasActive = openingLocked;
    window.haOpeningGate?.release();
    openingLocked = false;
    opening.hidden = true;
    clearTimeout(openingTimer);
    document.documentElement.classList.remove("fv-opening-locked");
    if (wasActive) window.dispatchEvent(new Event("ha:opening-end"));
  }
  function playOpening(route = "home") {
    if (motion.matches || openingLocked) return false;
    opening.hidden = true;
    // Flush the hidden state so the original CSS animations restart on entry.
    void opening.offsetWidth;
    opening.dataset.openingRoute = route;
    opening.hidden = false;
    openingRoute = route;
    openingLocked = true;
    document.documentElement.classList.add("fv-opening-locked");
    window.haOpeningGate?.release();
    window.dispatchEvent(new Event("ha:opening-start"));
    openingTimer = setTimeout(closeOpening, route === "products" ? 2300 : 4300);
    return true;
  }
  function initializeOpening() {
    if (openingInitialized) return;
    openingInitialized = true;
    if (openingLocked) return;
    const header = document.querySelector(".site-header").offsetHeight;
    if (
      hasSeenOpening() ||
      window.haOpeningGate?.expired ||
      motion.matches ||
      document.body.dataset.page !== "home" ||
      scrollY > header
    ) {
      closeOpening();
      return;
    }
    try {
      if (!replayAnimations) sessionStorage.setItem(openingSessionKey, "1");
    } catch {
      /* Storage may be blocked. */
    }
    playOpening();
  }
  let productsOpeningSeen = false;
  try {
    productsOpeningSeen = sessionStorage.getItem("hareno:products-opening-seen") === "1";
  } catch {}
  window.haOpening = {
    get active() { return openingLocked; },
    playProducts() {
      if ((productsOpeningSeen && !replayAnimations) || motion.matches) return;
      productsOpeningSeen = true;
      openingInitialized = true;
      try { if (!replayAnimations) sessionStorage.setItem("hareno:products-opening-seen", "1"); } catch {}
      playOpening("products");
    },
  };
  opening.addEventListener("animationend", (event) => {
    if (
      event.animationName === "fvUnlock" ||
      event.animationName === "openingOff" ||
      (event.target === opening && event.animationName === "productOpeningOff")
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

  let bluePrepared = false;
  // Prepare the arrow while the user is still in the hero, not after brush arrival.
  blue.decode().catch(() => {}).then(() => {
    bluePrepared = true;
    schedule();
  });
  function revealBlue() {
    if (revealState !== "waiting" || !bluePrepared || lastProgress < 1 ||
        document.body.dataset.page !== "home") return;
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
      schedule();
    };
  }
  const windowLayer = document.createElement("div");
  windowLayer.className = "fv-travel-window";
  windowLayer.setAttribute("aria-hidden", "true");
  const brush = document.createElement("img");
  brush.className = "fv-travel-brush";
  brush.src = "assets/image/home/toothbrush_1.png";
  brush.alt = "";
  // Keep one raster size; translate/rotate/scale on the compositor instead of resizing each frame.
  brush.style.width = "554px";
  brush.style.height = "4901px";
  brush.style.willChange = "transform";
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
      if (openingRoute === "home") closeOpening();
      return;
    }
    windowLayer.hidden = false;
    if (openingRoute === "products" && openingLocked) closeOpening();
    const first = hero.getBoundingClientRect();
    const second = smile.getBoundingClientRect();
    const header = document.querySelector(".site-header").offsetHeight;
    const mobile = innerWidth < 768;
    const clamp = (value) => Math.min(1, Math.max(0, value));
    const raw = clamp((header - first.top) / first.height);
    const progress = raw >= 1 - 1e-6 ? 1 : clamp((raw - 0.04) / 0.96);
    const smooth = (value) => value * value * (3 - 2 * value);
    const targetMove = motion.matches
      ? Number(progress >= 0.5)
      : smooth(progress);
    const frameDelta = previousFrameTime === null
      ? 1000 / 60
      : Math.min(50, Math.max(0, now - previousFrameTime));
    if (displayedMove === null || motion.matches) {
      displayedMove = targetMove;
    } else {
      const follow = 1 - Math.exp(-frameDelta / followTimeMs);
      displayedMove += (targetMove - displayedMove) * follow;
      if (Math.abs(targetMove - displayedMove) < 0.001)
        displayedMove = targetMove;
    }
    previousFrameTime = now;
    const startLength = innerWidth * (mobile ? 4.35 : 2.3);
    const endLength = mobile
      ? second.height * 2.5
      : Math.min(second.height * 4.2, innerWidth * 2.3625);
    const endWidth = (endLength * 554) / 4901;
    const chevron = hero.querySelector(".hero-chevron").getBoundingClientRect();
    const tipX = 550 / 554;
    const tipY = 305.5 / 4901;
    // Preserve Dev's original endpoints, image lengths and head anchors.
    const startX =
      chevron.left + chevron.width / 2 - (mobile ? innerWidth * 0.012 : 5);
    const startY =
      chevron.top - first.top + chevron.height * 0.35 +
      (mobile ? innerWidth * 0.025 : 30);
    const endX = innerWidth * (mobile ? 0.04 : 0.185) + endWidth * tipX;
    const endLocalY = second.height * 0.5;
    // Finish imperceptible easing residue instead of waiting for a long asymptotic tail.
    // Only snap at the final scroll target, within 0.75px / 0.15deg of the endpoint.
    if (!motion.matches && targetMove === 1 && displayedMove < 1) {
      const value = displayedMove;
      const lateral = smooth(clamp((value - 0.25) / 0.75));
      const remainingX = Math.abs(endX - startX) * (1 - lateral);
      const remainingY = Math.abs(endLocalY - startY) * (1 - smooth(value));
      const remainingHeadSize = Math.abs(endLength - startLength) * (1 - value) * 620 / 4901;
      const remainingAngle = 90 * (1 - smooth(value));
      if (Math.max(remainingX, remainingY, remainingHeadSize) <= 0.75 && remainingAngle <= 0.15)
        displayedMove = 1;
    }
    const move = displayedMove;
    function positionBrush(image, x, y, length, angle) {
      const width = (length * 554) / 4901;
      const radians = (angle * Math.PI) / 180;
      const dx = width * tipX;
      const dy = length * tipY;
      image.style.transform =
        "translate3d(" + (x - dx * Math.cos(radians) + dy * Math.sin(radians)) +
        "px," + (y - dx * Math.sin(radians) - dy * Math.cos(radians)) +
        "px,0) rotate(" + angle + "deg) scale(" + (length / 4901) + ")";
      image.dataset.tipX = String(x);
      image.dataset.tipY = String(y);
      image.dataset.angle = String(angle);
      image.dataset.length = String(length);
    }
    // One continuous take. Follow the same smooth phase on PC and SP.
    // Hold horizontal movement at the start, then stay between the two endpoint columns.
    const lateral = smooth(clamp((move - 0.25) / 0.75));
    const x = startX + (endX - startX) * lateral;
    // Compensate actual page scroll so the tip stays in a narrow viewport focus corridor.
    // Compensation ends at the scene boundary; the upright brush then scrolls away normally.
    const scrollCompensation = Math.min(first.height, Math.max(0, header - first.top));
    const focus = smooth(move);
    const y = scrollCompensation + startY + (endLocalY - startY) * focus;
    const length = startLength + (endLength - startLength) * move;
    const angle = -90 + 90 * smooth(move);
    windowLayer.style.top = first.top + scrollY + "px";
    windowLayer.style.height = first.height + second.height + "px";
    positionBrush(brush, x, y, length, angle);
    windowLayer.dataset.progress = String(move);
    windowLayer.dataset.targetProgress = String(progress);
    windowLayer.dataset.path = "continuous-focus";
    windowLayer.dataset.angle = String(angle);
    windowLayer.dataset.tipX = String(x);
    windowLayer.dataset.tipY = String(y);
    windowLayer.dataset.viewportTipY = String(first.top + y);
    windowLayer.dataset.focusStartY = String(header + startY);
    windowLayer.dataset.focusEndY = String(header + endLocalY);
    // Reveal only after the brush itself has settled; keep the blue entrance one-shot.
    lastProgress = move === 1 && progress === 1 ? 1 : 0;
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
function renderCounter(number, value) {
  const text = value.toLocaleString("en-US");
  if (number.textContent === text) return;
  // Only formatted numeric values enter this markup; keep punctuation independently sized.
  number.innerHTML = text.replaceAll(",", '<span class="counter-comma">,</span>');
}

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
      numbers.forEach(number=>renderCounter(number, Math.floor(Number(number.dataset.counter)*eased)));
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
  numbers.forEach(number=>renderCounter(number, Number(number.dataset.counter)));
});
})();

// template/09-products.html
(() => {
"use strict";
const root = document.getElementById('9');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const section = root.querySelector(".products-intro");
  const items = [...section.querySelectorAll(".choice-qualities li")];
  const labels = [...section.querySelectorAll(".choice-label-text")];
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const replayAnimations =
    new URLSearchParams(location.search).get("ani") === "true";
  if (!preference.matches) {
    section.classList.add("checks-sequence");
    let index = 0;
    let nextAt = 0;
    let timer = 0;
    let sequenceStarted = false;
    function visible(item) {
      if (
        document.hidden ||
        window.haOpening?.active ||
        document.body.dataset.page !== "product" ||
        document.body.classList.contains("menu-open")
      )
        return false;
      const rect = item.getBoundingClientRect();
      const header = document
        .querySelector(".site-header")
        .getBoundingClientRect().bottom;
      return rect.width > 0 && rect.top >= header && rect.bottom <= innerHeight;
    }
    function update() {
      clearTimeout(timer);
      if (index >= items.length) return;
      if (!sequenceStarted) {
        if (!visible(labels[0])) return;
        sequenceStarted = true;
        nextAt = performance.now() + 1000;
      }
      const remaining = nextAt - performance.now();
      if (remaining > 0) {
        timer = setTimeout(update, remaining);
        return;
      }
      const label = items[index]
        .closest(".product-choice")
        .querySelector(".choice-label-text");
      if (!label.classList.contains("label-visible") && visible(label))
        label.classList.add("label-visible");
      if (!label.classList.contains("label-ready") || !visible(items[index])) return;
      items[index].classList.add("check-visible");
      index++;
      nextAt = performance.now() + 500;
      if (index < items.length) timer = setTimeout(update, 500);
      else if (!replayAnimations) cleanup();
    }
    function openingStarted() {
      if (
        replayAnimations &&
        document.querySelector("#fv-opening")?.dataset.openingRoute ===
          "products"
      ) {
        clearTimeout(timer);
        index = 0;
        nextAt = 0;
        sequenceStarted = false;
        items.forEach((item) => item.classList.remove("check-visible"));
        labels.forEach((label) =>
          label.classList.remove("label-visible", "label-ready"),
        );
      }
      update();
    }
    const observer = new IntersectionObserver(update, { threshold: [0, 1] });
    const menuObserver = new MutationObserver(update);
    function labelFinished(event) {
      if (
        event.animationName !== "choice-label-in" ||
        !labels.includes(event.target)
      )
        return;
      event.target.classList.add("label-ready");
      update();
    }
    section.addEventListener("animationend", labelFinished);
    function cleanup() {
      clearTimeout(timer);
      observer.disconnect();
      menuObserver.disconnect();
      section.removeEventListener("animationend", labelFinished);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("ha:route", update);
      window.removeEventListener("ha:ready", update);
      window.removeEventListener("ha:opening-start", openingStarted);
      window.removeEventListener("ha:opening-end", update);
      document.removeEventListener("visibilitychange", update);
      preference.removeEventListener("change", reduce);
    }
    function reduce() {
      if (!preference.matches) return;
      section.classList.remove("checks-sequence");
      cleanup();
    }
    items.forEach((item) => observer.observe(item));
    labels.forEach((label) => observer.observe(label));
    menuObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("ha:route", update);
    window.addEventListener("ha:ready", update);
    window.addEventListener("ha:opening-start", openingStarted);
    window.addEventListener("ha:opening-end", update);
    document.addEventListener("visibilitychange", update);
    preference.addEventListener("change", reduce);
    update();
  }
})();

// template/10-features.html
(() => {
"use strict";
const root = document.getElementById('10');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
(() => {
    const desktopLayout = matchMedia("(min-width: 768px)");
    const section = root.querySelector("#features-desktop");
    const pin = root.querySelector(".feature-pin");
    const viewport = root.querySelector(".feature-viewport");
    const track = root.querySelector(".feature-track");
    const panels = [...root.querySelectorAll(".feature-panel")];
    const buttons = [...root.querySelectorAll("[data-slide]")];
    const live = root.querySelector(".feature-live");
    const conicalMedia = root.querySelector(".conical-media");
    let conicalFitKey = "";
    function fitConicalMedia() {
      if (!desktopLayout.matches) {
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
        Math.max(
          1,
          (rect.width * (available - fixed)) / (rect.height - fixed),
        ) + "px";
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
      if (!desktopLayout.matches || document.body.dataset.page !== "product") {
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
        desktopLayout.matches &&
        document.body.dataset.page === "product" &&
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
          (event.deltaMode === 1
            ? 16
            : event.deltaMode === 2
              ? innerHeight
              : 1);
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
      if (
        !drag ||
        (event.pointerId !== undefined && event.pointerId !== drag.id)
      )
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
  (() => {
    "use strict";
    const mobile = root.querySelector("#features-sp");
    const pin = mobile.querySelector(".m-feature-pin");
    const viewport = mobile.querySelector(".m-viewport");
    const track = mobile.querySelector(".m-track");
    const roof = mobile.querySelector(".m-roof");
    const header = document.querySelector(".site-header");
    const panels = [...mobile.querySelectorAll(".m-panel")];
    const buttons = [...mobile.querySelectorAll("[data-mobile-slide]")];
    const pagination = mobile.querySelector(".m-pagination");
    const preference = matchMedia("not all and (min-width: 768px)");
    const reduced = matchMedia("(prefers-reduced-motion:reduce)");
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const smooth = (v) => {
      v = clamp(v);
      return v * v * (3 - 2 * v);
    };
    let frame = 0,
      lastY = scrollY,
      down = 0,
      hideRequested = false,
      lastSettledSlide = -1;
    let introShown = false,
      introReady = false,
      introRevealTimer = 0,
      active = -1,
      drag = null,
      navigationFrame = 0;
    const introArt = mobile.querySelector(".m-intro-art");
    let wheelUsed = false,
      wheelDirection = 0,
      wheelDistance = 0,
      wheelTimer = 0;
    let displayedNavHide = 0,
      previousNavFrame = null;
    function geometry() {
      const headerHeight = header.offsetHeight;
      const step = innerHeight;
      const turnEnd = step * 0.45;
      const hold = step * 0.7;
      return {
        headerHeight,
        step,
        hold,
        turnEnd,
        entry: step * 0.55,
        start: mobile.getBoundingClientRect().top + scrollY - headerHeight,
        travel: hold + step * 3,
      };
    }
    function fullyPinned() {
      if (
        !preference.matches ||
        document.body.dataset.page !== "product" ||
        document.body.classList.contains("menu-open")
      )
        return false;
      const g = geometry(),
        rect = pin.getBoundingClientRect(),
        top = parseFloat(getComputedStyle(pin).top) || 0;
      return (
        scrollY >= g.start - 2 &&
        scrollY <= g.start + g.travel + g.headerHeight + 1 &&
        Math.abs(rect.top - top) <= 2 &&
        rect.bottom <= innerHeight + 2
      );
    }
    function showHeader() {
      displayedNavHide = 0;
      previousNavFrame = null;
      document.documentElement.style.removeProperty("--feature-nav-hide");
      document.body.classList.remove("feature-nav-hidden");
      header.inert = false;
      header.removeAttribute("aria-hidden");
    }
    function fitMedia() {
      const sizes = [...mobile.querySelectorAll(".m-media")].map((media) => ({
        media,
        w: media.clientWidth,
        h: media.clientHeight,
      }));
      sizes.forEach(({ media, w, h }, index) => {
        const ratio = [345 / 700 + 449 / 723, 437 / 723 + 287 / 669, 0.79][
          index
        ];
        const note = media.querySelector(".areas-note");
        const stack = media.querySelector(".m-stack");
        const gap = parseFloat(getComputedStyle(stack).rowGap) || 12;
        const extra =
          (index === 1
            ? 34 + 2 * (parseFloat(getComputedStyle(note).lineHeight) || 12)
            : [12, 0, 38][index]) +
          (gap - 12) * (stack.children.length - 1);
        const width = Math.max(1, Math.floor(Math.min(w, (h - extra) / ratio)));
        if (stack.style.width !== width + "px")
          stack.style.width = width + "px";
      });
    }
    function render(now) {
      frame = 0;
      if (!preference.matches || document.body.dataset.page !== "product") {
        showHeader();
        pin.classList.remove("m-touch-locked");
        return;
      }
      const g = geometry();
      const distance = scrollY - g.start;
      const inside =
        distance >= -1 && distance <= g.travel + g.headerHeight + 1;
      const position = clamp((distance - g.hold) / g.step, 0, 3);
      const index = Math.round(position);
      const collapse = smooth(position / 0.85);
      // Reveal only after returning to a previous card, not during small reverse drags.
      if (!inside) lastSettledSlide = -1;
      else if (!drag && Math.abs(position - index) < 0.002) {
        if (lastSettledSlide >= 0 && index < lastSettledSlide)
          hideRequested = false;
        lastSettledSlide = index;
      }
      if (!inside || position < 0.025) hideRequested = false;
      if (document.body.classList.contains("menu-open")) hideRequested = false;
      const targetHidden = inside && hideRequested ? collapse : 0;
      const navDelta =
        previousNavFrame === null
          ? 1000 / 60
          : Math.min(50, Math.max(0, now - previousNavFrame));
      if (reduced.matches) displayedNavHide = targetHidden;
      else
        displayedNavHide +=
          (targetHidden - displayedNavHide) * (1 - Math.exp(-navDelta / 75));
      if (Math.abs(targetHidden - displayedNavHide) < 0.001)
        displayedNavHide = targetHidden;
      const navAnimating = displayedNavHide !== targetHidden;
      previousNavFrame = navAnimating ? now : null;
      const hidden = displayedNavHide;
      document.documentElement.style.setProperty(
        "--feature-nav-hide",
        String(hidden),
      );
      document.body.classList.toggle("feature-nav-hidden", hidden > 0.995);
      header.inert = hidden > 0.995;
      if (header.inert) header.setAttribute("aria-hidden", "true");
      else header.removeAttribute("aria-hidden");
      pin.style.setProperty(
        "--nav-space",
        g.headerHeight * (1 - hidden) + "px",
      );
      const expanded = innerWidth * 0.378,
        compact = innerWidth * 0.21;
      pin.style.setProperty(
        "--roof-height",
        expanded + (compact - expanded) * collapse + "px",
      );
      pin.style.setProperty("--roof-shoulder", "0%");
      pin.style.setProperty("--roof-label-top", 24 - 19 * collapse + "px");
      pin.style.setProperty("--roof-title-opacity", 1 - collapse);
      roof
        .querySelector("h2")
        .setAttribute("aria-hidden", String(collapse > 0.99));
      track.style.transform = `translate3d(${-position * viewport.clientWidth}px,0,0)`;
      pagination.hidden = inside && index > 0 && hidden < 0.995;
      pin.dataset.group = panels[index].dataset.group;
      mobile.dataset.slidePosition = position.toFixed(4);
      mobile.dataset.inside = String(inside);
      mobile.dataset.roofCollapse = collapse.toFixed(4);
      if (index !== active) {
        active = index;
        panels.forEach((panel, i) => {
          panel.inert = i !== index;
          panel.setAttribute("aria-hidden", String(i !== index));
        });
        buttons.forEach((button, i) =>
          button.setAttribute("aria-current", String(i === index)),
        );
        mobile.querySelector(".m-live").textContent =
          index === 0
            ? "刷頭前導，第1張，共4張"
            : `亮點0${index}，第${index + 1}張，共4張`;
      }
      // Once the chevron has finished entering, keep the final pose on return visits.
      const entry = introReady ? 1 : smooth((distance + g.entry) / g.entry);
      const turn = introReady ? 1 : smooth(distance / g.turnEnd);
      introArt.style.setProperty(
        "--intro-enter-x",
        innerWidth * (1 - entry) + "px",
      );
      introArt.style.setProperty(
        "--intro-turn-angle",
        -90 * (1 - turn) + "deg",
      );
      mobile.dataset.introEntry = entry.toFixed(4);
      mobile.dataset.introTurn = turn.toFixed(4);
      if (turn >= 0.9999 && !introShown) {
        introShown = true;
        introArt.classList.add("revealed");
        if (reduced.matches) introReady = true;
        else
          introRevealTimer = setTimeout(() => {
            introReady = true;
            schedule();
          }, 700);
      } else if (turn < 0.9999 && introShown) {
        introShown = false;
        introReady = false;
        clearTimeout(introRevealTimer);
        introArt.classList.remove("revealed");
      }
      mobile.dataset.introReady = String(introReady);
      pin.classList.toggle("m-touch-locked", fullyPinned());
      fitMedia();
      if (navAnimating) schedule();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(render);
    }
    function resize() {
      if (preference.matches) {
        const g = geometry();
        mobile.style.height = innerHeight + g.travel + "px";
      } else mobile.style.height = "";
      drag = null;
      schedule();
    }
    function animateTo(target) {
      cancelAnimationFrame(navigationFrame);
      const from = scrollY;
      if (reduced.matches || Math.abs(target - from) < 1) {
        scrollTo({ top: target, behavior: "instant" });
        navigationFrame = 0;
        schedule();
        return;
      }
      const started = performance.now();
      function tick(now) {
        const p = clamp((now - started) / 420);
        scrollTo({
          top: from + (target - from) * (1 - Math.pow(1 - p, 3)),
          behavior: "instant",
        });
        if (p < 1) navigationFrame = requestAnimationFrame(tick);
        else navigationFrame = 0;
      }
      navigationFrame = requestAnimationFrame(tick);
    }
    function navigate(index) {
      const g = geometry();
      // Complete the intro turn and chevron before a forward gesture can change cards.
      if (index > 0 && scrollY < g.start + g.hold && !introReady) {
        if (scrollY < g.start + g.turnEnd - 1) animateTo(g.start + g.turnEnd);
        return;
      }
      if (index < 0) {
        animateTo(Math.max(0, g.start - 90));
        return;
      }
      if (index > 3) {
        animateTo(g.start + g.travel + g.headerHeight + 90);
        return;
      }
      animateTo(g.start + (index === 0 ? 0 : g.hold + index * g.step));
    }
    function stopNavigation() {
      cancelAnimationFrame(navigationFrame);
      navigationFrame = 0;
    }
    window.addEventListener(
      "wheel",
      (event) => {
        if (!fullyPinned()) return;
        const delta =
          Math.abs(event.deltaY) >= Math.abs(event.deltaX)
            ? event.deltaY
            : event.deltaX;
        if (!delta) return;
        const direction = Math.sign(delta),
          index = Math.max(0, active);
        if ((index === 0 && direction < 0) || (index === 3 && direction > 0)) {
          if (!wheelUsed) {
            stopNavigation();
            return;
          }
        }
        event.preventDefault();
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => {
          wheelUsed = false;
          wheelDirection = 0;
          wheelDistance = 0;
        }, 200);
        if (wheelDirection && wheelDirection !== direction) {
          wheelUsed = false;
          wheelDistance = 0;
          stopNavigation();
        }
        wheelDirection = direction;
        if (wheelUsed) return;
        wheelDistance +=
          Math.abs(delta) *
          (event.deltaMode === 1
            ? 16
            : event.deltaMode === 2
              ? innerHeight
              : 1);
        if (wheelDistance < 12) return;
        wheelUsed = true;
        navigate(clamp(index + direction, 0, 3));
      },
      { passive: false },
    );
    window.addEventListener("touchstart", stopNavigation, { passive: true });
    window.addEventListener("pointerdown", stopNavigation, { passive: true });
    window.addEventListener("keydown", (event) => {
      if (
        !event.defaultPrevented &&
        [
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          " ",
        ].includes(event.key)
      )
        stopNavigation();
    });
    buttons.forEach((button, i) =>
      button.addEventListener("click", () => navigate(i)),
    );
    viewport.addEventListener("keydown", (event) => {
      if (
        !preference.matches ||
        !["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)
      )
        return;
      const next =
        active + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1);
      if (
        (next < 0 || next > 3) &&
        ["ArrowDown", "ArrowUp"].includes(event.key)
      )
        return;
      event.preventDefault();
      navigate(clamp(next, 0, 3));
    });
    pin.addEventListener("pointerdown", (event) => {
      if (!preference.matches || !event.isPrimary || event.button !== 0) return;
      if (event.target.closest("button,a") || !fullyPinned()) return;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        scroll: scrollY,
        index: Math.max(0, active),
        dx: 0,
        dy: 0,
        axis: null,
      };
    });
    pin.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      drag.dx = dx;
      drag.dy = dy;
      if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 10) {
        drag.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? "x" : "y";
        pin.setPointerCapture(event.pointerId);
        viewport.classList.add("dragging");
      }
      if (drag.axis) {
        event.preventDefault();
        const g = geometry(),
          distance =
            drag.axis === "x"
              ? dx / viewport.clientWidth
              : dy / pin.clientHeight;
        const max =
          drag.index === 0 && !introReady
            ? g.start + g.turnEnd
            : g.start + g.travel;
        scrollTo({
          top: clamp(
            drag.scroll - distance * (g.step + (drag.index === 0 ? g.hold : 0)),
            g.start,
            max,
          ),
          behavior: "instant",
        });
      }
    });
    function endDrag(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const gesture = drag;
      drag = null;
      viewport.classList.remove("dragging");
      if (pin.hasPointerCapture(event.pointerId))
        pin.releasePointerCapture(event.pointerId);
      if (gesture.axis) {
        const distance = gesture.axis === "x" ? gesture.dx : gesture.dy;
        const direction =
          event.type === "pointercancel" || Math.abs(distance) < 35
            ? 0
            : -Math.sign(distance);
        navigate(
          gesture.axis === "x"
            ? clamp(gesture.index + direction, 0, 3)
            : gesture.index + direction,
        );
      }
    }
    pin.addEventListener("pointerup", endDrag);
    pin.addEventListener("pointercancel", endDrag);
    window.addEventListener(
      "scroll",
      () => {
        const delta = scrollY - lastY;
        lastY = scrollY;
        if (delta < 0) down = 0;
        if (delta > 0) {
          down += delta;
          if (down >= 8) hideRequested = true;
        }
        schedule();
      },
      { passive: true },
    );
    window.addEventListener("resize", resize);
    preference.addEventListener("change", resize);
    new ResizeObserver(schedule).observe(viewport);
    new MutationObserver(schedule).observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });
    window.addEventListener("ha:route", () => {
      stopNavigation();
      drag = null;
      viewport.classList.remove("dragging");
      hideRequested = false;
      down = 0;
      lastY = scrollY;
      lastSettledSlide = -1;
      wheelUsed = false;
      wheelDirection = 0;
      wheelDistance = 0;
      clearTimeout(wheelTimer);
      schedule();
    });
    resize();
    Promise.all(
      [...mobile.querySelectorAll("img")].map((img) =>
        img.decode().catch(() => {}),
      ),
    ).then(resize);
  })();
})();

// template/11-comparison.html
(() => {
"use strict";
const root = document.getElementById('11');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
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

// template/14-faq.html
(() => {
"use strict";
const root = document.getElementById('14');
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const items = [...root.querySelectorAll(".faq-item")].map(details => {
    const summary = details.querySelector("summary");
    const state = {details, summary, animation:null, desiredOpen:details.open};
    summary.setAttribute("aria-expanded", String(details.open));
    function finish() {
      state.animation?.cancel();
      state.animation = null;
      details.open = state.desiredOpen;
      details.style.removeProperty("height");
      details.style.removeProperty("overflow");
    }
    state.finish = finish;
    summary.addEventListener("click", event => {
      event.preventDefault();
      const from = details.getBoundingClientRect().height;
      state.desiredOpen = !state.desiredOpen;
      summary.setAttribute("aria-expanded", String(state.desiredOpen));
      if (state.animation) {
        state.animation.onfinish = null;
        state.animation.cancel();
        state.animation = null;
      }
      if (motion.matches) { finish(); return; }
      // Keep the answer in layout during closing; restore native details at the end.
      details.open = true;
      details.style.removeProperty("height");
      const to = state.desiredOpen
        ? details.getBoundingClientRect().height
        : summary.getBoundingClientRect().height;
      details.style.height = from + "px";
      details.style.overflow = "hidden";
      state.animation = details.animate([{height:from+"px"},{height:to+"px"}], {
        duration:300, easing:"cubic-bezier(.22,1,.36,1)", fill:"forwards",
      });
      state.animation.onfinish = finish;
    });
    return state;
  });
  motion.addEventListener("change", () => {
    if (motion.matches) items.forEach(item => item.finish());
  });
})();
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

document.body.dataset.ready = "true";
window.dispatchEvent(new Event("ha:ready"));
