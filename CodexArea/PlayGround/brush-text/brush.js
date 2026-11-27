(() => {
  "use strict";

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const mix = (from, to, progress) => from + (to - from) * progress;
  const smooth = (value) => {
    const progress = clamp(value);
    return progress * progress * (3 - 2 * progress);
  };
  const triangle = (value) => 1 - Math.abs((value % 2) - 1);
  const durations = { sweep: 3400, bass: 3900, loops: 3800, zigzag: 3400, freestyle: 4200 };

  function brushPath(effect, progress, bounds) {
    const { left, right, center, amplitude } = bounds;
    const width = right - left;
    const turn = Math.PI * 2;
    switch (effect) {
      case "sweep": {
        const pass = progress * 5;
        return {
          x: mix(left, right, smooth(triangle(pass))),
          y: center + Math.sin(pass * Math.PI * .5) * amplitude * .65,
          angle: -66 + Math.cos(pass * Math.PI) * 17,
        };
      }
      case "bass":
        return {
          x: mix(left, right, progress) + Math.sin(progress * turn * 25) * Math.min(14, width * .04),
          y: center + Math.sin(progress * turn * 2) * amplitude * .55 + Math.cos(progress * turn * 25) * 4,
          angle: -45 + Math.sin(progress * turn * 25) * 8,
        };
      case "loops":
        return {
          x: mix(left + 18, right - 18, progress) + Math.cos(progress * turn * 6) * 21,
          y: center + Math.sin(progress * turn * 6) * amplitude,
          angle: -68 + Math.sin(progress * turn * 6) * 27,
        };
      case "zigzag":
        return {
          x: mix(left, right, triangle(progress * 6)),
          y: center + (triangle(progress * 3 + .5) * 2 - 1) * amplitude * 1.35,
          angle: -90 + Math.sin(progress * turn * 3) * 35,
        };
      default:
        return {
          x: mix(left, right, .5 - .44 * Math.cos(progress * turn * 2.5)) + Math.sin(progress * turn * 11) * 9,
          y: center + (Math.sin(progress * turn * 4) * .7 + Math.sin(progress * turn * 9) * .3) * amplitude * 1.2,
          angle: -65 + Math.sin(progress * turn * 3.5) * 48,
        };
    }
  }

  class BrushText {
    constructor(text) {
      this.text = text;
      this.stage = text.closest(".brush-stage");
      this.card = text.closest(".experiment");
      this.effect = ({ a: "sweep", b: "bass", c: "loops", d: "zigzag", e: "freestyle" })[text.dataset.brush] || this.card.dataset.effect;
      this.brush = this.stage.querySelector(".toothbrush");
      this.canvas = this.stage.querySelector("canvas");
      this.context = this.canvas.getContext("2d");
      this.status = this.stage.querySelector(".stage-status");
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
      this.card.querySelector(".replay").addEventListener("click", () => this.replay());
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.stage);
      this.resize();
    }

    resize() {
      this.width = this.stage.clientWidth;
      this.height = this.stage.clientHeight;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * ratio);
      this.canvas.height = Math.round(this.height * ratio);
      this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const length = this.width < 500 ? 245 : 330;
      this.brush.style.setProperty("--brush-length", length + "px");
      this.brush.style.setProperty("--brush-width", length * 231 / 2048 + "px");
      const stageRect = this.stage.getBoundingClientRect();
      const textRect = this.text.getBoundingClientRect();
      this.bounds = {
        left: Math.max(30, textRect.left - stageRect.left - 12),
        right: Math.min(this.width - 30, textRect.right - stageRect.left + 12),
        center: textRect.top - stageRect.top + textRect.height / 2,
        amplitude: Math.max(20, textRect.height * .48),
      };
    }

    setVisible(visible) {
      this.visible = visible;
      if (visible && !this.started) this.start();
      if (visible && this.running && !this.frame) {
        this.previousTime = null;
        this.frame = requestAnimationFrame((now) => this.tick(now));
      }
      if (!visible && this.frame) {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.previousTime = null;
      }
    }

    start() {
      this.started = true;
      const seconds = Number(this.text.dataset.brushTime);
      const scale = (this.duration + 380) / (seconds * 1000);
      this.timeScale = seconds > 0 && Number.isFinite(scale) && scale > 0 ? scale : 1;
      this.resize();
      if (reducedMotion.matches) {
        this.finish();
        return;
      }
      this.running = true;
      this.status.textContent = "正在刷出文字";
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
      this.text.classList.remove("is-revealed");
      this.brush.style.opacity = 0;
      this.context.clearRect(0, 0, this.width, this.height);
      this.status.textContent = "等待進入視窗";
      if (this.visible) this.start();
    }

    emit(point) {
      const count = this.effect === "bass" ? 4 : 3;
      for (let index = 0; index < count; index++) {
        const large = this.effect === "freestyle" && Math.random() > .65;
        this.particles.push({
          x: point.x + (Math.random() - .5) * 32,
          y: point.y + (Math.random() - .5) * 26,
          radius: large ? 10 + Math.random() * 12 : 2.5 + Math.random() * (this.effect === "bass" ? 5 : 9),
          vx: (Math.random() - .5) * (large ? 55 : 22),
          vy: -(14 + Math.random() * 30),
          age: 0,
          life: .5 + Math.random() * 1,
          ring: large || Math.random() > .65,
        });
      }
      if (this.particles.length > 160) this.particles.splice(0, this.particles.length - 160);
    }

    drawParticles(seconds) {
      const ctx = this.context;
      ctx.clearRect(0, 0, this.width, this.height);
      this.particles = this.particles.filter((particle) => particle.age < particle.life);
      for (const bubble of this.particles) {
        bubble.age += seconds;
        bubble.x += bubble.vx * seconds;
        bubble.y += bubble.vy * seconds;
        const remaining = clamp(1 - bubble.age / bubble.life);
        ctx.globalAlpha = remaining * .85;
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.radius * (.7 + remaining * .3), 0, Math.PI * 2);
        ctx.fillStyle = bubble.ring ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.92)";
        ctx.fill();
        ctx.lineWidth = bubble.ring ? 1.3 : .6;
        ctx.strokeStyle = "rgba(255,255,255,.9)";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bubble.x - bubble.radius * .26, bubble.y - bubble.radius * .3, Math.max(1, bubble.radius * .18), 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    tick(now) {
      this.frame = 0;
      if (!this.visible || !this.running) return;
      const delta = this.previousTime === null ? 0 : Math.max(0, now - this.previousTime);
      this.previousTime = now;
      this.elapsed += delta * this.timeScale;
      const progress = clamp(this.elapsed / this.duration);
      const point = brushPath(this.effect, progress, this.bounds);
      // The PNG is anchored at its bristle center, so bubbles follow the contact point.
      const entry = smooth(this.elapsed / 320);
      const exit = smooth((this.elapsed - this.duration) / 380);
      const x = mix(-70, point.x, entry) + exit * (this.width + 100 - point.x);
      const y = mix(point.y + 80, point.y, entry) - exit * 90;
      this.brush.style.transform = "translate3d(" + x + "px," + y + "px,0) rotate(" + point.angle + "deg)";
      this.brush.style.opacity = entry * (1 - exit);
      if (this.elapsed > 260 && this.elapsed < this.duration) {
        this.emitTime += delta;
        while (this.emitTime >= 28) {
          this.emit(point);
          this.emitTime -= 28;
        }
      }
      this.drawParticles(delta / 1000);
      if (this.elapsed >= this.duration + 380) {
        this.text.classList.add("is-revealed");
        this.status.textContent = "完成 · 可重播";
      }
      if (this.elapsed >= this.duration + 1600) {
        this.finish();
        return;
      }
      this.frame = requestAnimationFrame((time) => this.tick(time));
    }

    finish() {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.running = false;
      this.brush.style.opacity = 0;
      this.text.classList.add("is-revealed");
      this.context.clearRect(0, 0, this.width, this.height);
      this.status.textContent = "完成 · 可重播";
    }
  }

  const experiments = [...document.querySelectorAll(".data-brush")].map((text) => new BrushText(text));
  const instances = new Map(experiments.map((experiment) => [experiment.text, experiment]));
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      instances.get(entry.target).setVisible(entry.isIntersecting && entry.intersectionRatio >= .8);
    }
  }, { threshold: [0, .8, 1], rootMargin: "-24px 0px -24px 0px" });
  experiments.forEach((experiment) => observer.observe(experiment.text));
  document.querySelector(".replay-all").addEventListener("click", () => {
    experiments.forEach((experiment) => experiment.replay());
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) experiments.filter((experiment) => experiment.running).forEach((experiment) => experiment.finish());
  });
})();
