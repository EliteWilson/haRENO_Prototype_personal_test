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
    "assets/images/hero-toothbrush.png",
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
