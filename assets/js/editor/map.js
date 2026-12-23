// The map: every scene as a ticket in its own inks, laid out left to right by
// how far into the story it comes. Drag to move, scroll or pinch to zoom,
// arrow keys to walk from scene to scene.

import { exits } from "../engine.js";
import { inksFor } from "../stage.js";
import { h } from "../dom.js";

const W = 208;
const H = 64;
const GAP_X = 92;
const GAP_Y = 22;
const HEAD = 52;
const NS = "http://www.w3.org/2000/svg";

/**
 * One band per chapter. Inside it, a scene stands as many columns along as the
 * longest way to it from the chapter's first scene. Loops are ignored, and two
 * scenes swap places if that untangles the lines between them.
 */
export function layout(story) {
  const ids = Object.keys(story.scenes);
  const out = new Map(ids.map((id) => [id, [...new Set(exits(story.scenes[id]).map(({ to }) => to).filter((to) => story.scenes[to]))]]));
  const mark = new Map();
  const order = [];
  const loops = new Set();
  const visit = (id) => {
    mark.set(id, 1);
    for (const to of out.get(id)) {
      if (mark.get(to) === 1) loops.add(`${id} ${to}`);
      else if (!mark.has(to)) visit(to);
    }
    mark.set(id, 2);
    order.unshift(id);
  };
  if (story.scenes[story.start]) visit(story.start);
  const reached = new Set(order);
  ids.filter((id) => !mark.has(id)).forEach(visit);

  const chapterOf = (id) => story.scenes[id].label || "";
  const labels = [...new Set([...(story.chapters || []).map(({ label }) => label), ...ids.map(chapterOf)])];
  const depth = new Map(ids.map((id) => [id, 0]));
  for (const id of order) {
    for (const to of out.get(id)) {
      if (chapterOf(id) === chapterOf(to) && !loops.has(`${id} ${to}`)) depth.set(to, Math.max(depth.get(to), depth.get(id) + 1));
    }
  }

  const spots = new Map();
  const bands = [];
  let top = 0;
  for (const label of labels) {
    const members = ids.filter((id) => chapterOf(id) === label);
    if (!members.length) continue;
    const columns = [];
    for (const id of members) (columns[depth.get(id)] ||= []).push(id);
    // Endings have nothing after them, so they'd make one tall column. Tile them.
    if (columns.length < 3 && members.length > 8) {
      const across = Math.ceil(Math.sqrt(members.length * 1.6));
      columns.length = 0;
      members.forEach((id, i) => (columns[i % across] ||= []).push(id));
    }
    const near = new Map(members.map((id) => [id, []]));
    for (const id of members) for (const to of out.get(id)) if (near.has(to)) { near.get(id).push(to); near.get(to).push(id); }
    const row = new Map();
    const place = (column) => column.forEach((id, i) => row.set(id, i - (column.length - 1) / 2));
    columns.forEach(place);
    for (let pass = 0; pass < 6; pass += 1) {
      for (const column of pass % 2 ? [...columns].reverse() : columns) {
        const pulls = new Map(column.map((id) => [id, near.get(id).length ? near.get(id).reduce((sum, other) => sum + row.get(other), 0) / near.get(id).length : row.get(id)]));
        column.sort((one, two) => pulls.get(one) - pulls.get(two));
        place(column);
      }
    }
    const tall = Math.max(...columns.map((column) => column.length));
    const height = tall * (H + GAP_Y);
    columns.forEach((column, x) => column.forEach((id) => spots.set(id, { x: x * (W + GAP_X), y: top + HEAD + height / 2 + row.get(id) * (H + GAP_Y) - H / 2, column })));
    bands.push({ label, y: top, title: story.chapters?.find((chapter) => chapter.label === label)?.title || "" });
    top += HEAD + height + 40;
  }
  return { spots, reached, bands };
}

export class StoryMap {
  constructor(root, { onSelect, onOpen }) {
    this.root = root;
    this.onSelect = onSelect;
    this.onOpen = onOpen;
    this.view = { x: 0, y: 0, scale: 1 };
    this.edges = document.createElementNS(NS, "svg");
    this.edges.classList.add("map__edges");
    this.tickets = h("div.map__tickets");
    this.world = h("div.map__world", this.edges, this.tickets);
    root.append(
      this.world,
      h("div.map__tools",
        h("button", { type: "button", title: "Zoom out", ariaLabel: "Zoom out", onclick: () => this.zoom(1 / 1.3) }, "−"),
        h("button", { type: "button", title: "Zoom in", ariaLabel: "Zoom in", onclick: () => this.zoom(1.3) }, "+"),
        h("button", { type: "button", onclick: () => this.fit() }, "Show all"),
        h("button", { type: "button", onclick: () => this.centre(this.selected, true) }, "Find selected")));
    this.#gestures();
    root.addEventListener("keydown", (event) => this.#keys(event));
  }

  draw(story, problems = new Map()) {
    this.story = story;
    const key = JSON.stringify([story.start, story.chapters, Object.entries(story.scenes).map(([id, scene]) => [id, scene.label, exits(scene).map(({ to }) => to)])]);
    if (key !== this.key) {
      this.key = key;
      this.plan = layout(story);
    }
    const { spots, reached } = this.plan;
    this.tickets.replaceChildren(...Object.entries(story.scenes).map(([id, scene]) => {
      const { x, y } = spots.get(id);
      const inks = inksFor(scene.bg);
      const count = scene.choices?.length || 0;
      const note = scene.ending ? "Ending" : count ? `${count} choices` : "";
      const trouble = problems.get(id);
      return h("button.ticket", {
        type: "button",
        dataset: { id },
        class: [scene.ending && "is-ending", !reached.has(id) && "is-loose", trouble && `has-${trouble}`].filter(Boolean).join(" "),
        style: `left:${x}px;top:${y}px;--b:${inks.band};--i:${inks.ink};--a:${inks.accent};--m:${inks.muted}`,
        tabIndex: -1,
        ariaLabel: `${scene.title || id}. ${note} ${trouble ? "Has a problem." : ""}`,
      }, h("strong", scene.title || id), h("span", [id === story.start && "Start", scene.label, note].filter(Boolean).join(" · ")));
    }));
    this.tickets.prepend(...this.plan.bands.map(({ label, title, y }) => h("h3.map__band", { style: `top:${y}px` }, label || "No chapter", title ? h("small", title) : null)));
    const paths = [];
    for (const [id, scene] of Object.entries(story.scenes)) {
      for (const [to, exit] of new Map(exits(scene).map((exit) => [exit.to, exit]))) {
        if (!spots.has(to)) continue;
        const a = spots.get(id);
        const b = spots.get(to);
        const [x1, y1, x2, y2] = [a.x + W, a.y + H / 2, b.x, b.y + H / 2];
        const near = scene.label === story.scenes[to].label;
        const bend = near ? Math.max(40, Math.abs(x2 - x1) * 0.45) : 70;
        paths.push(`<path data-from="${encodeURIComponent(id)}" data-to="${encodeURIComponent(to)}" class="via-${exit.via}${near ? "" : " is-between"}" d="M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}"/>`);
      }
    }
    this.edges.innerHTML = paths.join("");
    this.select(this.selected);
  }

  select(id, { move = false } = {}) {
    this.selected = id;
    const key = encodeURIComponent(id || "");
    for (const ticket of this.tickets.querySelectorAll(".ticket")) {
      const on = ticket.dataset.id === id;
      ticket.classList.toggle("is-selected", on);
      ticket.tabIndex = on ? 0 : -1;
      if (on) ticket.setAttribute("aria-current", "true");
      else ticket.removeAttribute("aria-current");
    }
    for (const path of this.edges.children) path.classList.toggle("is-near", path.dataset.from === key || path.dataset.to === key);
    if (move) this.centre(id);
  }

  // ---------------------------------------------------------------- camera

  #apply() {
    const { x, y, scale } = this.view;
    this.world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    this.root.classList.toggle("is-far", scale < 0.45);
  }

  get size() {
    const { width, height } = this.root.getBoundingClientRect();
    return { width, height };
  }

  fit() {
    if (!this.plan) return;
    const { width, height } = this.size;
    if (!width) return;
    const spots = [...this.plan.spots.values()];
    const [left, right] = [Math.min(...spots.map(({ x }) => x)), Math.max(...spots.map(({ x }) => x)) + W];
    const [top, bottom] = [Math.min(...this.plan.bands.map(({ y }) => y)), Math.max(...spots.map(({ y }) => y)) + H];
    const scale = Math.min(1, (width - 48) / (right - left), (height - 104) / (bottom - top));
    this.view = { scale, x: (width - (left + right) * scale) / 2, y: (height - 56 - (top + bottom) * scale) / 2 };
    this.#apply();
  }

  /** Bring a scene into the middle, unless it's already comfortably in view. */
  centre(id, always = false) {
    const spot = this.plan?.spots.get(id);
    const { width, height } = this.size;
    if (!spot || !width) return;
    const scale = Math.max(this.view.scale, always ? 0.8 : 0.6);
    const [x, y] = [spot.x * this.view.scale + this.view.x, spot.y * this.view.scale + this.view.y];
    const seen = x > 20 && y > 20 && x + W * this.view.scale < width - 20 && y + H * this.view.scale < height - 70;
    if (seen && !always && scale === this.view.scale) return;
    this.view = { scale, x: width / 2 - (spot.x + W / 2) * scale, y: height / 2 - (spot.y + H / 2) * scale };
    this.#apply();
  }

  zoom(by, cx = this.size.width / 2, cy = this.size.height / 2) {
    const scale = Math.max(0.08, Math.min(1.6, this.view.scale * by));
    const ratio = scale / this.view.scale;
    this.view = { scale, x: cx - (cx - this.view.x) * ratio, y: cy - (cy - this.view.y) * ratio };
    this.#apply();
  }

  #gestures() {
    const { root } = this;
    const fingers = new Map();
    let moved = 0;
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    root.addEventListener("wheel", (event) => {
      event.preventDefault();
      const box = root.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey || (!event.deltaX && Math.abs(event.deltaY) >= 40 && !event.shiftKey)) {
        this.zoom(Math.exp(-Math.max(-60, Math.min(60, event.deltaY)) * 0.004), event.clientX - box.left, event.clientY - box.top);
      } else {
        this.view.x -= event.deltaX + (event.shiftKey ? event.deltaY : 0);
        this.view.y -= event.shiftKey ? 0 : event.deltaY;
        this.#apply();
      }
    }, { passive: false });
    root.addEventListener("pointerdown", (event) => {
      if (event.button || event.target.closest(".map__tools")) return;
      if (!fingers.size) moved = 0;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    addEventListener("pointermove", (event) => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      const box = root.getBoundingClientRect();
      const before = fingers.size === 2 ? spread() : 0;
      const [dx, dy] = [event.clientX - finger.x, event.clientY - finger.y];
      Object.assign(finger, { x: event.clientX, y: event.clientY });
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 5) root.classList.add("is-dragging");
      this.view.x += dx / fingers.size;
      this.view.y += dy / fingers.size;
      this.#apply();
      if (before > 0) {
        const [a, b] = [...fingers.values()];
        this.zoom(spread() / before, (a.x + b.x) / 2 - box.left, (a.y + b.y) / 2 - box.top);
      }
    });
    for (const type of ["pointerup", "pointercancel"]) {
      addEventListener(type, (event) => {
        fingers.delete(event.pointerId);
        if (!fingers.size) setTimeout(() => root.classList.remove("is-dragging"));
      });
    }
    root.addEventListener("click", (event) => {
      const ticket = event.target.closest(".ticket");
      if (ticket && moved <= 5) this.onSelect(ticket.dataset.id);
    });
    root.addEventListener("dblclick", (event) => {
      if (event.target.closest(".ticket")) this.onOpen();
    });
  }

  #keys(event) {
    if (!event.target.closest(".ticket")) return;
    const { selected: id, plan, story } = this;
    if (event.key === "Enter") {
      event.preventDefault();
      this.onOpen();
      return;
    }
    const { column } = plan.spots.get(id);
    const nearest = (ids) => ids.filter((other) => plan.spots.has(other)).sort((a, b) => Math.abs(plan.spots.get(a).y - plan.spots.get(id).y) - Math.abs(plan.spots.get(b).y - plan.spots.get(id).y))[0];
    const next = {
      ArrowUp: () => column[column.indexOf(id) - 1],
      ArrowDown: () => column[column.indexOf(id) + 1],
      ArrowRight: () => nearest(exits(story.scenes[id]).map(({ to }) => to)),
      ArrowLeft: () => nearest(Object.keys(story.scenes).filter((from) => exits(story.scenes[from]).some(({ to }) => to === id))),
      Home: () => story.start,
    }[event.key]?.();
    if (event.key.startsWith("Arrow") || event.key === "Home") event.preventDefault();
    if (!next) return;
    this.onSelect(next);
    this.tickets.querySelector(".is-selected")?.focus({ preventScroll: true });
  }
}
