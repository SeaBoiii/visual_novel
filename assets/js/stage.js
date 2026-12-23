// Draws the picture: scenery in parallax layers, the cast, and the weather.
// Used by the player and by the editor's preview.

import { portrait, hasPortrait } from "./art/portraits.js";
import { scenery, hasScenery, framing } from "./art/scenery.js";
import { h } from "./dom.js";

export const DEFAULT_INKS = { band: "#1d1a33", ink: "#f6f0ff", accent: "#ffb35c", muted: "#a9a2cc" };

export const inksFor = (bg) => (hasScenery(bg) ? scenery(bg).inks : DEFAULT_INKS);

// Where people stand, as fractions of the stage, by how many there are.
const PLACES = {
  wide: { 1: [0.66], 2: [0.3, 0.7], 3: [0.2, 0.5, 0.8], 4: [0.14, 0.38, 0.62, 0.86], 5: [0.1, 0.3, 0.5, 0.7, 0.9] },
  tall: { 1: [0.54], 2: [0.27, 0.74], 3: [0.18, 0.5, 0.82], 4: [0.13, 0.38, 0.63, 0.88], 5: [0.1, 0.3, 0.5, 0.7, 0.9] },
};
const SIZES = {
  wide: [0, 0.94, 0.88, 0.8, 0.72, 0.68],
  tall: [0, 0.86, 0.66, 0.54, 0.46, 0.42],
};

export class Stage {
  /** `lively: false` gives a still picture, for reduced motion and previews. */
  constructor(root, { lively = true } = {}) {
    this.root = root;
    this.lively = lively;
    this.art = h("div.stage__art");
    this.weather = h("canvas.stage__weather");
    this.cast = h("div.stage__cast");
    root.classList.add("stage");
    root.append(this.art, this.weather, this.cast, h("div.stage__grain"));
    this.actors = new Map();
    this.bg = undefined;
    this.sky = new Weather(this.weather);
    new ResizeObserver(() => this.resize()).observe(root);
    this.#blink();
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) this.#parallax();
  }

  setLively(lively) {
    if (this.lively === lively) return;
    this.lively = lively;
    this.root.style.setProperty("--px", 0);
    this.root.style.setProperty("--py", 0);
    this.sky.play(lively && hasScenery(this.bg) ? scenery(this.bg).weather : "");
  }

  resize() {
    const { width, height } = this.root.getBoundingClientRect();
    if (!width || !height) return;
    this.wide = width / height > 1.05;
    for (const layer of this.art.querySelectorAll("svg[data-bg]")) {
      layer.setAttribute("viewBox", framing(layer.dataset.bg, width, height));
    }
    this.sky.resize(width, height);
    this.#arrange();
  }

  /** Show a scene: background, who's there, and who is talking. */
  show({ bg = "", image = "", stage = [], speaker = null, instant = false }) {
    this.#setBackground(bg, image, instant);
    this.#setCast(stage, instant);
    for (const [id, actor] of this.actors) {
      const quiet = speaker && this.actors.has(speaker) && id !== speaker;
      actor.node.classList.toggle("is-quiet", Boolean(quiet));
    }
  }

  #setBackground(bg, image, instant) {
    const key = image || bg;
    if (key === this.bg) return;
    this.bg = key;
    const sheet = h("div.sheet");
    if (image) {
      sheet.append(h("img.sheet__image", { src: image, alt: "" }));
    } else if (hasScenery(bg)) {
      const { layers } = scenery(bg);
      const { width, height } = this.root.getBoundingClientRect();
      const box = framing(bg, width || 16, height || 9);
      const layered = this.lively && matchMedia("(pointer: fine)").matches;
      const groups = layered ? layers : [[0, layers.map(([, svg]) => svg).join("")]];
      sheet.innerHTML = groups
        .map(([depth, svg]) => `<svg data-bg="${bg}" viewBox="${box}" preserveAspectRatio="xMidYMid slice" style="--d:${depth}" aria-hidden="true">${svg}</svg>`)
        .join("");
    }
    const old = [...this.art.children];
    this.art.append(sheet);
    const drop = () => old.forEach((node) => node.remove());
    if (instant || !this.lively || !old.length) drop();
    else sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: "ease-out" }).finished.then(drop, drop);
    this.sky.play(this.lively && !image && hasScenery(bg) ? scenery(bg).weather : "");
  }

  #setCast(stage, instant) {
    const wanted = stage.filter(({ id }) => hasPortrait(id));
    const ids = new Set(wanted.map(({ id }) => id));
    for (const [id, actor] of this.actors) {
      if (ids.has(id)) continue;
      this.actors.delete(id);
      actor.node.classList.add("is-leaving");
      const drop = () => actor.node.remove();
      if (instant || !this.lively) drop();
      else actor.node.animate([{ opacity: 1 }, { opacity: 0, translate: "0 4%" }], { duration: 260, easing: "ease-in", fill: "forwards" }).finished.then(drop, drop);
    }
    wanted.forEach(({ id, expression, outfit }) => {
      const look = `${expression}/${outfit}`;
      let actor = this.actors.get(id);
      if (!actor) {
        actor = { node: h("div.actor", { dataset: { id } }), look: "" };
        this.actors.set(id, actor);
        this.cast.append(actor.node);
        if (!instant && this.lively) {
          actor.node.animate([{ opacity: 0, translate: "0 6%" }, { opacity: 1, translate: "0 0" }], { duration: 420, easing: "cubic-bezier(.2,.8,.3,1)" });
        }
      }
      if (actor.look === look) return;
      const face = h("div.actor__face", { svg: portrait(id, { expression, outfit }) });
      const before = actor.node.firstElementChild;
      actor.node.append(face);
      const settle = () => {
        while (actor.node.children.length > 1) actor.node.firstElementChild.remove();
      };
      if (!before || instant || !this.lively) settle();
      else face.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "linear" }).finished.then(settle, settle);
      actor.look = look;
    });
    this.order = wanted.map(({ id }) => id);
    this.#arrange();
  }

  #arrange() {
    const shape = this.wide ? "wide" : "tall";
    const count = Math.min(5, this.order?.length || 0);
    this.order?.forEach((id, i) => {
      const { node } = this.actors.get(id);
      node.style.setProperty("--x", `${(PLACES[shape][count][i] ?? 0.5) * 100}%`);
      node.style.setProperty("--h", `${SIZES[shape][count] * 100}%`);
    });
  }

  #blink() {
    const next = () => {
      setTimeout(() => {
        const nodes = [...this.actors.values()].map(({ node }) => node);
        const node = nodes[Math.floor(Math.random() * nodes.length)];
        if (node && this.lively && !document.hidden) {
          node.classList.add("is-blinking");
          setTimeout(() => node.classList.remove("is-blinking"), 130);
        }
        next();
      }, 2200 + Math.random() * 3200);
    };
    next();
  }

  #parallax() {
    let frame = 0;
    addEventListener("pointermove", (event) => {
      if (!this.lively || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        this.root.style.setProperty("--px", (event.clientX / innerWidth - 0.5).toFixed(3));
        this.root.style.setProperty("--py", (event.clientY / innerHeight - 0.5).toFixed(3));
      });
    }, { passive: true });
  }
}

/* Rain, snow, drifting mist and dust, on one low-resolution canvas. */
class Weather {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.kind = "";
    this.bits = [];
    document.addEventListener("visibilitychange", () => (document.hidden ? this.#stop() : this.#go()));
  }

  resize(width, height) {
    this.width = this.canvas.width = Math.round(width);
    this.height = this.canvas.height = Math.round(height);
    this.#fill();
  }

  play(kind = "") {
    if (kind === this.kind) return;
    this.kind = kind;
    this.#fill();
    if (kind) this.#go();
    else {
      this.#stop();
      this.context.clearRect(0, 0, this.width || 0, this.height || 0);
    }
  }

  #fill() {
    const per = { rain: 5200, snow: 9000, mist: 90000, motes: 22000 }[this.kind];
    const count = per ? Math.min(220, Math.round((this.width * this.height) / per)) : 0;
    this.bits = Array.from({ length: count }, () => ({
      x: Math.random(), y: Math.random(), z: 0.35 + Math.random() * 0.65, t: Math.random() * 6.28,
    }));
  }

  #go() {
    if (this.timer || !this.kind || document.hidden) return;
    let last = performance.now();
    const tick = (now) => {
      this.timer = requestAnimationFrame(tick);
      if (now - last < 30) return;
      const step = Math.min(0.1, (now - last) / 1000);
      last = now;
      this.#draw(step);
    };
    this.timer = requestAnimationFrame(tick);
  }

  #stop() {
    cancelAnimationFrame(this.timer);
    this.timer = 0;
  }

  #draw(step) {
    const { context: c, width: w, height: hh, bits, kind } = this;
    if (!w) return;
    c.clearRect(0, 0, w, hh);
    if (kind === "rain") {
      c.strokeStyle = "rgba(226,240,255,.34)";
      c.lineWidth = 1.2;
      c.beginPath();
      for (const b of bits) {
        b.y += step * (1.5 + b.z);
        b.x -= step * 0.16;
        if (b.y > 1.05) Object.assign(b, { y: -0.08, x: Math.random() * 1.2 });
        const length = 14 + b.z * 22;
        c.moveTo(b.x * w, b.y * hh);
        c.lineTo(b.x * w - length * 0.14, b.y * hh + length);
      }
      c.stroke();
    } else if (kind === "snow" || kind === "motes") {
      const up = kind === "motes";
      c.fillStyle = up ? "rgba(255,226,160,.7)" : "rgba(255,255,255,.85)";
      for (const b of bits) {
        b.t += step;
        b.y += step * (up ? -0.018 : 0.07) * (0.5 + b.z);
        b.x += Math.sin(b.t * 0.8) * step * 0.02;
        if (b.y > 1.03) b.y = -0.03;
        if (b.y < -0.03) b.y = 1.03;
        c.globalAlpha = up ? 0.35 + Math.sin(b.t * 1.7) * 0.3 : b.z;
        c.beginPath();
        c.arc(((b.x % 1) + 1) % 1 * w, b.y * hh, up ? 1 + b.z * 1.4 : 1.2 + b.z * 2.4, 0, 6.29);
        c.fill();
      }
      c.globalAlpha = 1;
    } else if (kind === "mist") {
      c.fillStyle = "rgba(255,255,255,.1)";
      for (const b of bits) {
        b.x += step * 0.012 * b.z;
        if (b.x > 1.4) b.x = -0.5;
        const width = w * (0.3 + b.z * 0.4);
        const height = 14 + b.z * 26;
        c.beginPath();
        c.roundRect(b.x * w - width / 2, (0.35 + b.y * 0.6) * hh, width, height, height / 2);
        c.fill();
      }
    }
  }
}
