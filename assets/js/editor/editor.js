// The story editor. A list of scenes, a map of them, one scene to write in,
// and the real game running beside it.

import { conditionNames, parseScript, METERS } from "../engine.js";
import { checkStory, flagsSet } from "../check.js";
import { inksFor } from "../stage.js";
import { h, $ } from "../dom.js";
import { Model, DRAFT, post } from "./model.js";
import { StoryMap } from "./map.js";
import { Inspector } from "./inspector.js";
import { storySettings } from "./settings.js";
import { field, text, button } from "./fields.js";

const root = $("#editor");
const dialog = $("#dialog");
const isMac = /Mac|iP(hone|ad)/.test(navigator.platform);
const CTRL = isMac ? "⌘" : "Ctrl+";

class Editor {
  constructor() {
    this.model = new Model();
    this.selected = null;
    this.view = "map";
    this.assume = { flags: new Set(), mood: "start" };
  }

  async start() {
    const { recovered, conflict } = await this.model.open();
    const { story } = this.model;
    this.map = new StoryMap($("#map"), { onSelect: (id) => this.go(id, { from: "map" }), onOpen: () => this.pane("inspector", { focus: true }) });
    this.inspector = new Inspector($("#inspector"), this);
    this.#toolbar();
    this.#preview();
    this.#wire();
    this.refresh();
    const asked = decodeURIComponent(location.hash.slice(1));
    this.go(story.scenes[asked] ? asked : story.start);
    this.map.fit();
    if (innerWidth <= 900) this.map.centre(this.selected, true);
    if (conflict) this.say("You have unsaved changes, and the story file has been changed since.", ["Use the file", () => this.model.revert()]);
    else if (recovered) this.say("Picked up your unsaved changes.", ["Discard them", () => this.model.revert()]);
  }

  // ---------------------------------------------------------------- drawing

  /** Redraw what depends on the story, but leave the open form alone. */
  refresh() {
    const { story } = this.model;
    this.findings = checkStory(story).filter(({ level }) => level !== "note");
    const trouble = new Map();
    for (const { scene, level } of this.findings) if (scene && trouble.get(scene) !== "error") trouble.set(scene, level);
    this.trouble = trouble;
    this.known = new Set(Object.keys(story.scenes));
    $("#name").textContent = story.title || "Untitled";
    document.title = `Editor · ${story.title || "Untitled"}`;
    this.map.draw(story, trouble);
    this.#list();
    this.#problems();
    this.#status();
    this.#assumptions();
    this.#conditions();
    this.#send();
  }

  #status() {
    const { model } = this;
    $("#status").textContent = !model.dirty ? "Saved" : model.canSave ? "Not saved to the file yet" : model.kept ? "Draft kept in this browser" : "Not kept. Download it before you leave.";
    this.tools.undo.disabled = !model.done.length;
    this.tools.redo.disabled = !model.undone.length;
    this.tools.save.disabled = model.canSave && !model.dirty;
    this.tools.discard.disabled = !model.dirty;
  }

  #list() {
    const { story } = this.model;
    const query = $("#find").value.trim().toLowerCase();
    const groups = new Map();
    const titles = Object.values(story.scenes).map((scene) => scene.title);
    const twice = new Set(titles.filter((title, i) => titles.indexOf(title) !== i));
    let shown = 0;
    for (const [id, scene] of Object.entries(story.scenes)) {
      let line = "";
      if (query) {
        const head = `${id} ${scene.title} ${scene.place || ""}`.toLowerCase();
        if (!head.includes(query)) {
          line = [scene.text, ...(scene.choices || []).flatMap(({ text: words, reply }) => [words, reply])].flatMap((part) => (part || "").split("\n")).find((part) => part.toLowerCase().includes(query)) || "";
          if (!line) continue;
        }
      }
      shown += 1;
      const at = line.toLowerCase().indexOf(query);
      if (!groups.has(scene.label)) groups.set(scene.label, []);
      groups.get(scene.label).push(h("button.row-scene", {
        type: "button",
        dataset: { id },
        class: this.trouble.has(id) ? `has-${this.trouble.get(id)}` : "",
        ...(id === this.selected ? { "aria-current": "true" } : {}),
        style: `--b:${inksFor(scene.bg).band};--a:${inksFor(scene.bg).accent}`,
        onclick: () => { this.go(id); if (innerWidth <= 900) this.pane("inspector"); },
      }, h("i"), h("span", scene.title || id, line ? h("small", at > 24 ? "…" : "", line.slice(Math.max(0, at - 24), at + 60)) : null), twice.has(scene.title) ? h("b", id) : null));
    }
    const order = (story.chapters || []).map(({ label }) => label);
    const sorted = [...groups].sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    $("#list").replaceChildren(...sorted.map(([label, rows]) => h("section", h("h2", label || "No chapter", h("small", String(rows.length))), rows)), shown ? "" : h("p.empty", "No scene has that in it."));
  }

  #problems() {
    const { findings } = this;
    const count = findings.length;
    for (const tab of document.querySelectorAll('[role=tab][data-view="problems"], .dock [data-pane="problems"]')) tab.replaceChildren("Problems", count ? h("small.count", String(count)) : "");
    const errors = findings.filter(({ level }) => level === "error").length;
    $("#problems").replaceChildren(
      h("p.part__note", !count ? "Nothing's wrong. Every scene can be reached, and every exit leads somewhere." : errors ? `${errors === 1 ? "One of these" : `${errors} of these`} would stop a reader.` : "None of these would stop a reader."),
      h("ul", [...findings].sort((a, b) => a.level.localeCompare(b.level)).map(({ scene, level, message }) => h("li", h("button.problem", {
        type: "button",
        class: `is-${level}`,
        onclick: () => scene && (this.go(scene), this.pane("inspector")),
      }, h("strong", scene ? this.model.story.scenes[scene]?.title || scene : "The story"), h("span", message))))));
  }

  /** What the condition boxes suggest. */
  #conditions() {
    const { story } = this.model;
    const names = [...[...flagsSet(story)].sort(), ...METERS.flatMap((meter) => story.characters.map(({ id }) => `${meter}.${id} >= 50`)), "tension.sum >= 150"];
    let options = $("#conditions");
    if (!options) document.body.append((options = h("datalist", { id: "conditions" })));
    if (options.childElementCount !== names.length) options.replaceChildren(...names.map((value) => h("option", { value })));
  }

  // ------------------------------------------------------------- navigation

  go(id, { from = "" } = {}) {
    if (!this.model.story.scenes[id]) return;
    const changed = this.selected !== id;
    this.selected = id;
    history.replaceState(null, "", `#${encodeURIComponent(id)}`);
    this.inspector.show(id);
    if (changed) this.inspector.root.scrollTop = 0;
    this.map.select(id, { move: from !== "map" });
    for (const row of document.querySelectorAll(".row-scene")) {
      const on = row.dataset.id === id;
      if (on) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
      if (on && changed) row.scrollIntoView({ block: "nearest" });
    }
    this.#assumptions();
    this.#send();
  }

  /** On a phone one pane shows at a time. On a big screen this picks the tab. */
  pane(name, { focus = false } = {}) {
    root.dataset.pane = name;
    if (["map", "preview", "problems"].includes(name)) {
      this.view = name;
      root.dataset.view = name;
    }
    for (const tab of document.querySelectorAll("[data-view][role=tab]")) {
      tab.ariaSelected = String(tab.dataset.view === this.view);
      tab.tabIndex = tab.dataset.view === this.view ? 0 : -1;
    }
    for (const tab of document.querySelectorAll(".dock [data-pane]")) {
      if (tab.dataset.pane === name) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
    if (name === "map") this.map.centre(this.selected);
    if (name === "inspector") this.inspector.root.querySelectorAll("textarea").forEach((box) => box.dispatchEvent(new Event("resize")));
    if (focus) this.inspector.root.querySelector(".script")?.focus();
    this.#send();
  }

  play() {
    if (!this.#stash()) {
      this.say("This browser won't keep a draft, so it can't open one in a new tab. Use the preview.");
      return;
    }
    open(`index.html?draft&scene=${encodeURIComponent(this.selected)}`, "_blank");
  }

  /** The player reads the draft from here when it opens in its own tab. */
  #stash() {
    try {
      localStorage.setItem(DRAFT, this.model.now);
      return true;
    } catch {
      return false;
    }
  }

  // ---------------------------------------------------------------- preview

  #preview() {
    this.frame = h("iframe", { title: "The game", tabIndex: 0 });
    const first = innerWidth <= 900 ? "tall" : "wide";
    const shape = (name, label) => button(label, () => {
      $("#preview").dataset.shape = name;
      $("#preview .preview__shapes").querySelectorAll("button").forEach((node) => { node.ariaPressed = String(node.dataset.shape === name); });
    }, { dataset: { shape: name }, ariaPressed: String(name === first) });
    this.asking = h("div.preview__asking");
    $("#preview").dataset.shape = first;
    $("#preview").append(
      h("div.row.preview__bar",
        button("Start again", () => this.#send(true)),
        h("div.row.preview__shapes", shape("wide", "Wide"), shape("tall", "Phone")),
        button("Open in a tab", () => this.play())),
      this.asking,
      h("div.preview__frame", this.frame));
    addEventListener("message", (event) => {
      if (event.origin !== location.origin || event.source !== this.frame.contentWindow) return;
      if (event.data?.type === "ready") {
        this.ready = true;
        this.#send(true);
      }
    });
  }

  /** Play the selected scene, with what the writer says has already happened. */
  #send(now = false) {
    clearTimeout(this.sending);
    if (root.dataset.view !== "preview") return;
    if (!this.frame.src) {
      this.frame.src = "index.html?scene&embed";
      return;
    }
    if (!this.ready) return;
    this.sending = setTimeout(() => {
      this.frame.contentWindow.postMessage({
        type: "play",
        story: this.model.story,
        scene: this.selected,
        stay: !now,
        assume: { flags: [...this.assume.flags], mood: this.assume.mood },
      }, location.origin);
    }, now ? 0 : 250);
  }

  /** Switches for the flags that this scene asks about. */
  #assumptions() {
    const { story } = this.model;
    const scene = story.scenes[this.selected];
    if (!scene || !this.asking) return;
    const sources = [
      ...parseScript(scene.text, story).map((beat) => beat.if),
      ...(scene.choices || []).flatMap((choice) => [choice.if, ...parseScript(choice.reply, story).map((beat) => beat.if)]),
      ...(scene.enter || []).map((rule) => rule.if),
      ...(Array.isArray(scene.next) ? scene.next.map((jump) => jump.if) : []),
    ].filter(Boolean);
    const names = new Set();
    for (const source of sources) {
      try {
        conditionNames(source).forEach((name) => names.add(name));
      } catch {
        // The form already says what's wrong with it.
      }
    }
    const flags = [...names].filter((name) => !name.includes("."));
    const meters = [...names].some((name) => METERS.includes(name.split(".")[0]));
    this.asking.replaceChildren(...(flags.length || meters ? [
      h("span", "As if"),
      flags.map((flag) => h("label.chip", h("input", { type: "checkbox", checked: this.assume.flags.has(flag), onchange: (event) => {
        if (event.target.checked) this.assume.flags.add(flag);
        else this.assume.flags.delete(flag);
        this.#send(true);
      } }), h("span", flag))),
      meters ? h("select.picker", { ariaLabel: "How everyone feels", onchange: (event) => { this.assume.mood = event.target.value; this.#send(true); } },
        [["start", "Feelings as they start"], ["warm", "Everyone's close"], ["cold", "Everyone's upset"]].map(([value, label]) => h("option", { value, selected: value === this.assume.mood }, label))) : null,
    ].flat().filter(Boolean) : []));
  }

  // ---------------------------------------------------------------- toolbar

  #toolbar() {
    const { model } = this;
    this.tools = {
      undo: button("Undo", () => this.undo(), { title: `${CTRL}Z` }),
      redo: button("Redo", () => this.redo(), { title: `${CTRL}Shift+Z` }),
      story: button("People and chapters", () => this.settings()),
      open: button("Open a file", () => this.openFile()),
      download: button("Download", () => this.download()),
      discard: button("Discard changes", () => this.discard()),
      leave: h("a.button", { href: "index.html" }, "Play"),
      save: button(model.canSave ? "Save" : "Download", () => this.save(), { class: "is-main", title: `${CTRL}S` }),
    };
    const { undo, redo, story, open, download, discard, leave, save } = this.tools;
    const more = h("details.menu", h("summary.button", "More"), h("div.menu__items", { onclick: () => { more.open = false; } }, story, open, model.canSave ? download : null, discard, leave));
    addEventListener("pointerdown", (event) => more.contains(event.target) || (more.open = false));
    more.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      more.open = false;
      more.firstElementChild.focus();
    });
    $("#tools").replaceChildren(undo, redo, more, save);
  }

  undo() { if (!this.model.undo()) this.say("Nothing to undo."); }
  redo() { this.model.redo(); }

  async save() {
    if (!this.model.canSave) {
      this.download();
      return;
    }
    try {
      await this.model.save();
      this.say("Saved to data/story.json.");
    } catch (error) {
      this.say(`Couldn't save. ${error.message}`, ["Download it", () => this.download()]);
    }
  }

  download() {
    const link = h("a", { href: URL.createObjectURL(new Blob([`${JSON.stringify(this.model.story, null, 2)}\n`], { type: "application/json" })), download: "story.json" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    if (!this.model.canSave) this.say("To publish it, replace data/story.json with this file.");
  }

  openFile() {
    const input = h("input", { type: "file", accept: ".json,application/json", onchange: async () => {
      try {
        const story = JSON.parse(await input.files[0].text());
        if (!story?.scenes || typeof story.scenes !== "object" || !Array.isArray(story.characters)) throw new Error("It isn't a story for this version of the editor.");
        this.model.replace(story);
        this.say("Opened. Your last version is one Undo away.", ["Undo", () => this.undo()]);
      } catch (error) {
        this.say(`Couldn't open that. ${error.message}`);
      }
    } });
    input.click();
  }

  discard() {
    this.model.revert();
    this.say("Back to the saved file.", ["Undo", () => this.undo()]);
  }

  settings() {
    this.#show("People and chapters", storySettings(this), { wide: true });
  }

  // ---------------------------------------------------------------- dialogs

  #show(title, body, { wide = false, foot = null } = {}) {
    return new Promise((resolve) => {
      dialog.classList.toggle("is-wide", wide);
      dialog.replaceChildren(h("header", h("h1", title), button("Close", () => dialog.close(), { class: "is-quiet" })), body, foot || "");
      dialog.returnValue = "";
      dialog.onclose = () => resolve(dialog.returnValue);
      dialog.onclick = (event) => {
        if (event.target === dialog) dialog.close();
      };
      dialog.showModal();
    });
  }

  /** Ask for one line of text. Resolves to null when it's called off. */
  async ask({ title, label, value = "", ok = "OK", check = () => "" }) {
    const problem = h("p.field__problem", { role: "alert" });
    const input = text(value, () => { problem.textContent = ""; }, { autofocus: true });
    const form = h("form", { onsubmit: (event) => {
      event.preventDefault();
      problem.textContent = input.value.trim() ? check(input.value.trim()) : "Write something first.";
      if (!problem.textContent) dialog.close("ok");
    } }, field(label, input), problem, h("div.row", h("button.button.is-main", { type: "submit" }, ok)));
    const answer = this.#show(title, form);
    input.select();
    return (await answer) === "ok" ? input.value.trim() : null;
  }

  async choose(title, options) {
    const answer = this.#show(title, h("div.gallery", options.map(({ value, label, art, selected }) => h("button", { type: "button", autofocus: selected, ariaPressed: String(Boolean(selected)), onclick: () => dialog.close(value) }, h("span.gallery__art", { svg: art }), h("span", label)))), { wide: true });
    return (await answer) || null;
  }

  /** Pick an image from this computer, from the web, or already in images/. */
  async image(now, id) {
    const problem = h("p.field__problem", { role: "alert" });
    const path = text(now || "", () => {}, { placeholder: "images/market.jpg", spellcheck: false });
    const url = h("input", { type: "url", placeholder: "https://" });
    const attempt = async (work) => {
      problem.textContent = "";
      dialog.classList.add("is-busy");
      try {
        dialog.close((await work()).path);
      } catch (error) {
        problem.textContent = error.message;
      } finally {
        dialog.classList.remove("is-busy");
      }
    };
    const pick = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif,image/avif", onchange: () => pick.files[0] && attempt(() => post(`api/images?name=${encodeURIComponent(id)}`, pick.files[0])) });
    const { canSave } = this.model;
    const answer = this.#show("Use an image", h("div.stack",
      canSave ? field("From this computer", pick) : h("p.part__note", "Put the file in the images folder, then write its path here. To upload from the editor, run server.py."),
      canSave ? field("From the web", h("div.joined", url, button("Get it", () => attempt(() => post("api/images/fetch", JSON.stringify({ url: url.value.trim(), name: id })))))) : null,
      field("Already in the project", h("div.joined", path, button("Use it", () => dialog.close(path.value.trim())))),
      problem));
    return (await answer) || null;
  }

  async create() {
    const title = await this.ask({ title: "New scene", label: "What's it called?", ok: "Add it" });
    if (!title) return;
    const id = this.model.add(title, { after: this.selected });
    this.model.commit();
    this.go(id);
    this.pane(innerWidth <= 900 ? "inspector" : this.view);
    this.inspector.root.querySelector(".script")?.focus();
  }

  say(message, action = null) {
    clearTimeout(this.toastTimer);
    this.toast?.remove();
    this.toast = h("div.toast", { role: "status" }, h("span", message), action ? button(action[0], () => { this.toast.remove(); action[1](); }) : null);
    document.body.append(this.toast);
    this.toastTimer = setTimeout(() => this.toast.remove(), action ? 9000 : 4500);
  }

  // ------------------------------------------------------------------ input

  #wire() {
    const { model } = this;
    let waiting = 0;
    model.addEventListener("change", () => {
      this.#status();
      clearTimeout(waiting);
      waiting = setTimeout(() => this.refresh(), 180);
    });
    // After an undo, show the scene it changed, unless that's this one.
    model.addEventListener("travel", ({ detail: changed }) => {
      const { scenes, start } = model.story;
      if (changed.length && !changed.includes(this.selected)) this.selected = changed.find((id) => !this.known?.has(id)) || changed[0];
      if (!scenes[this.selected]) this.selected = start;
      this.refresh();
      this.go(this.selected);
    });
    model.addEventListener("saved", () => this.#status());

    $("#find").addEventListener("input", () => this.#list());
    $("#find").addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === "ArrowDown") {
        event.preventDefault();
        const first = $("#list .row-scene");
        if (event.key === "Enter") first?.click();
        else first?.focus();
      }
    });
    $("#list").addEventListener("keydown", (event) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const rows = [...document.querySelectorAll(".row-scene")];
      (rows[rows.indexOf(document.activeElement) + step] || $("#find")).focus();
    });
    $("#add").addEventListener("click", () => this.create());
    for (const tab of document.querySelectorAll("[data-view][role=tab]")) tab.addEventListener("click", () => this.pane(tab.dataset.view));
    $(".work__tabs").addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const tabs = [...event.currentTarget.children];
      const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
      next.click();
      next.focus();
    });
    for (const tab of document.querySelectorAll(".dock [data-pane]")) tab.addEventListener("click", () => this.pane(tab.dataset.pane));
    this.pane("map");

    addEventListener("keydown", (event) => {
      const typing = event.target.closest?.("input, textarea, select");
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key === "s") {
          event.preventDefault();
          this.save();
        } else if (key === "enter") {
          event.preventDefault();
          this.pane("preview");
          this.#send(true);
        } else if ((key === "z" || key === "y") && !typing && !dialog.open) {
          event.preventDefault();
          if (key === "y" || event.shiftKey) this.redo();
          else this.undo();
        }
      } else if (key === "/" && !typing && !dialog.open) {
        event.preventDefault();
        this.pane(innerWidth <= 900 ? "scenes" : this.view);
        $("#find").focus();
      }
    });
    addEventListener("hashchange", () => this.go(decodeURIComponent(location.hash.slice(1))));
    addEventListener("beforeunload", (event) => {
      if (model.dirty && !model.kept) event.preventDefault();
    });
  }
}

const editor = new Editor();
editor.start().catch((error) => {
  console.error(error);
  root.replaceChildren(h("div.trouble", h("h1", "The story didn't load"), h("p", location.protocol === "file:"
    ? "Browsers won't open it straight from a folder. Run “python3 server.py” and go to http://localhost:8000/editor.html."
    : error.message), button("Try again", () => location.reload())));
});
