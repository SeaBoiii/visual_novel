// The player: puts the engine, the stage and the panels on one page, and
// listens for keys, taps and swipes.

import { Game, exits, parseStage } from "./engine.js";
import { avatar, portraitFiles } from "./art/portraits.js";
import { hasScenery, painting } from "./art/scenery.js";
import { Stage, inksFor } from "./stage.js";
import { h, $, prose, rich, plain } from "./dom.js";
import { store } from "./store.js";
import { sound } from "./audio.js";
import { Panel, postcard } from "./panel.js";

const WORD_MS = { slow: 75, normal: 38, fast: 16, instant: 0 };
const AUTO_MS = { slow: 340, normal: 240, fast: 160 }; // per word, plus a breath
const app = $("#app");
const root = document.documentElement;
const prefersStill = matchMedia("(prefers-reduced-motion: reduce)");
const hasKeyboard = matchMedia("(hover: hover) and (pointer: fine)");

class Player {
  constructor(story) {
    this.story = story;
    this.game = new Game(story);
    this.stage = new Stage($("#stage"));
    this.panel = new Panel($("#panel"), this);
    this.playing = false;
    this.auto = false;
    this.skipping = false;
    this.typing = null;
    this.timer = 0;
    this.shownAt = 0;
    this.chapters = new Map((story.chapters || []).map((chapter) => [chapter.label, chapter]));

    this.#controls();
    this.#input();
    new ResizeObserver(([entry]) => {
      const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight;
      if (height) app.style.setProperty("--title-band", `${height}px`);
    }).observe($(".title__band"));
    prefersStill.addEventListener("change", () => this.#applySettings());
    this.#applySettings();
  }

  /* ------------------------------------------------------------- settings */

  get still() {
    const { motion } = store.settings;
    return motion === "reduced" || (motion === "system" && prefersStill.matches);
  }

  #applySettings() {
    root.dataset.size = store.settings.size;
    root.dataset.motion = this.still ? "still" : "full";
    this.stage.setLively(!this.still);
  }

  setting(name, value) {
    store.set(name, value);
    this.#applySettings();
    if (name === "sound") this.#sound();
    if (name === "effects" && this.playing) this.#choices(this.game.view);
  }

  toggleSound() {
    this.setting("sound", !store.settings.sound);
    this.#say(store.settings.sound ? "Sound on" : "Sound off");
    if (!this.playing) this.title();
  }

  #sound() {
    if (store.settings.sound) sound.start(store.settings.volume);
    else sound.stop();
  }

  /* --------------------------------------------------------------- screens */

  #screen(name) {
    app.dataset.screen = name;
    $("#title").hidden = name !== "title";
    $("#band").hidden = name !== "story";
    $("#finale").hidden = name !== "finale";
    app.classList.remove("is-bare");
    this.stage.keepClear(name === "title" ? $("#title-name") : null);
  }

  #inks(bg) {
    const inks = inksFor(bg);
    for (const [name, value] of Object.entries(inks)) root.style.setProperty(`--${name}`, value);
    $('meta[name="theme-color"]').content = inks.band;
    sound.place(bg);
  }

  title() {
    this.#stopTimers();
    this.playing = false;
    this.auto = this.skipping = false;
    this.#screen("title");
    this.#inks("terraces");
    const names = this.story.characters.map((c) => c.id);
    const line = ["dasha", "kira", "xinyi", "suhaila", "jannah"].filter((id) => names.includes(id));
    const looks = { dasha: "amused", kira: "neutral", xinyi: "warm", suhaila: "soft", jannah: "laugh" };
    this.stage.show({ bg: "terraces", stage: line.map((id) => ({ id, expression: looks[id], outfit: "" })) });
    $("#title-tag").textContent = this.story.tagline || "";

    const endings = Object.values(this.story.scenes).filter((scene) => scene.ending).length;
    const found = Object.keys(store.endings).filter((id) => this.story.scenes[id]?.ending).length;
    const { autosave } = store;
    const item = (text, onclick, note) => h("button", { type: "button", onclick }, h("span", text), note ? h("small", note) : null);
    $("#title-menu").replaceChildren(...[
      autosave ? item("Continue", () => this.load(autosave), autosave.title) : null,
      item(autosave ? "New story" : "Begin", () => this.begin()),
      autosave || store.slots.some(Boolean) ? item("Saves", () => this.panel.open("saves")) : null,
      item("Postcards", () => this.panel.open("postcards"), `${found} of ${endings}`),
      item("Settings", () => this.panel.open("settings")),
      item("Sound", () => this.toggleSound(), store.settings.sound ? "On" : "Off"),
    ].filter(Boolean));
    $("#title-menu button").focus({ focusVisible: false, preventScroll: true });
  }

  /** Play one scene of a story that's being edited, staying on the same line if we can. */
  preview({ story, scene, stay, assume }) {
    const { state } = this.game;
    const line = stay && this.playing && state?.scene === scene && state.pick === null ? state.i : 0;
    this.story = this.game.story = story;
    this.game.scripts.clear();
    try {
      this.game.start(scene, { flags: assume.flags, meters: MOODS[assume.mood] });
    } catch (error) {
      this.#say(error.message);
      return;
    }
    while (this.game.state.i < line && this.game.state.scene === scene && this.game.state.i < this.game.state.play.beats.length - 1) this.game.advance();
    this.#enter({});
  }

  async begin() {
    if (store.autosave && !(await this.confirm("Start again from the beginning? Your place in this story will be lost. Saves and postcards are kept.", "Start again"))) return;
    this.#sound();
    this.game.start();
    this.#enter({ card: true });
  }

  load(save) {
    if (!this.game.load(save)) {
      this.confirm("That save is from a version of the story that has changed too much to open.", "All right", null);
      return;
    }
    this.#sound();
    this.#enter({});
  }

  rewind(at) {
    if (!this.game.rewind(at)) {
      this.panel.dialog.close();
      return;
    }
    this.#enter({});
  }

  #enter({ card = false }) {
    if (this.panel.isOpen) this.panel.dialog.close();
    this.playing = true;
    this.auto = this.skipping = false;
    this.label = card ? null : this.game.scene.label;
    this.#screen("story");
    this.#render({ settled: !card });
  }

  /** The panel has closed: pick up where we were. */
  resume() {
    if (this.playing) this.#schedule();
  }

  confirm(question, yes, no = "Cancel") {
    const ask = $("#ask");
    return new Promise((resolve) => {
      ask.returnValue = "";
      ask.replaceChildren(h("form", { method: "dialog" },
        h("p", question),
        h("div", h("button", { value: "yes", autofocus: true }, yes), no ? h("button.is-quiet", { value: "" }, no) : null)));
      ask.onclose = () => resolve(ask.returnValue === "yes");
      ask.showModal();
    });
  }

  /* ----------------------------------------------------------------- story */

  snapshot() {
    const { view, scene } = this.game;
    const who = view.stage.find(({ id }) => this.story.characters.some((c) => c.id === id))?.id || null;
    return { ...this.game.save(), title: scene.title, label: scene.label, bg: view.bg, who, time: Date.now() };
  }

  #passage() {
    const { scene, pick } = this.game.state;
    return pick === null ? scene : `${scene}#${pick}`;
  }

  /** settled: show the line whole, as when loading or going back. */
  #render({ settled = false } = {}) {
    this.#stopTimers();
    const { view } = this.game;
    const { scene, beat } = view;
    if (scene.label !== this.label) {
      this.label = scene.label;
      const chapter = this.chapters.get(scene.label);
      if (chapter?.title && !this.skipping) {
        this.#card(chapter);
        return;
      }
    }

    const speaks = beat && ["speech", "action"].includes(beat.kind);
    this.#inks(view.bg);
    this.stage.show({ bg: view.bg, image: scene.image, stage: view.stage, speaker: speaks ? beat.who : null, instant: this.skipping });
    this.#meta(scene);
    this.#progress();
    this.#lookAhead();

    const before = $("#band").offsetHeight;
    this.#choices({ choices: null });
    const passage = this.#passage();
    const seen = store.isRead(passage, this.game.state.i);
    this.#beat(view, settled || this.skipping || !beat || WORD_MS[store.settings.speed] === 0);
    if (this.skipping && !seen && beat) this.#stopSkipping("That's as far as you've read");
    if (beat) store.markRead(passage, this.game.state.i);
    if (!this.typing) this.#settled();
    this.#grow(before);
    $("#page").scrollTop = 0;
    if (!scene.ending || !view.end) store.setAutosave(this.snapshot());
  }

  /** Fetch the pictures for wherever the reader could go from here. */
  #lookAhead() {
    const { scene, state } = this.game;
    if (this.ahead === state.scene) return;
    this.ahead = state.scene;
    const files = new Set();
    for (const id of [state.scene, ...exits(scene).map(({ to }) => to)]) {
      const next = this.story.scenes[id];
      if (!next) continue;
      const lines = [next.text, ...(next.choices || []).map(({ reply }) => reply)].join("\n");
      for (const bg of [next.bg, ...[...lines.matchAll(/^.*?@bg\s+(\w+)/gm)].map((match) => match[1])]) if (hasScenery(bg)) files.add(painting(bg));
      for (const [, cast] of lines.matchAll(/^.*?@stage\s+(.+)$/gm)) {
        for (const { id: who, outfit } of parseStage(cast)) portraitFiles(who, outfit).forEach((file) => files.add(file));
      }
    }
    files.forEach((src) => { new Image().src = src; });
  }

  #meta(scene) {
    const key = `${scene.title}/${scene.place}`;
    if (this.metaKey === key) return;
    this.metaKey = key;
    $("#meta").replaceChildren(h("strong", scene.title), scene.place ? h("span", scene.place) : "");
  }

  #progress() {
    const labels = [...this.chapters.keys()];
    const at = Math.max(0, labels.indexOf(this.game.scene.label));
    $("#progress").firstElementChild.style.setProperty("--at", labels.length > 1 ? at / (labels.length - 1) : 0);
  }

  #beat(view, whole) {
    const box = $("#text");
    const { beat } = view;
    box.className = "band__text";
    if (!beat) {
      box.replaceChildren();
      this.typing = null;
      return;
    }
    const content = prose(beat.text);
    const words = content.querySelectorAll ? [...content.querySelectorAll(".w")].length : 0;
    const character = this.story.characters.find((c) => c.id === beat.who);
    if (beat.kind === "text") {
      box.classList.add("is-thread");
      box.replaceChildren(...this.#thread(beat, character, content));
      if (!whole) sound.message();
    } else {
      const speaks = beat.name && beat.name !== "You" && beat.kind !== "action";
      if (beat.kind === "voice") box.classList.add("is-voice");
      if (!beat.name) box.classList.add("is-narration");
      box.replaceChildren(
        speaks ? h("p.name", beat.name, beat.kind === "voice" ? h("i.wave", { ariaLabel: "voice note" }, ...Array.from({ length: 13 }, () => h("b"))) : null) : "",
        h("p.line", content));
    }
    this.words = words;
    if (whole) {
      this.typing = null;
      box.classList.add("is-whole");
    } else {
      const ms = beat.kind === "text" ? 0 : WORD_MS[store.settings.speed];
      box.style.setProperty("--ms", `${ms}ms`);
      this.typing = setTimeout(() => this.#settled(), words * ms + 260);
    }
  }

  // Messages that follow one another stay on screen as a conversation.
  #thread(beat, character, content) {
    const { beats } = this.game.state.play;
    const earlier = [];
    for (let i = this.game.state.i - 1; i >= 0 && beats[i].kind === "text" && earlier.length < 4; i -= 1) earlier.unshift(beats[i]);
    const row = (line, who, body, last) => h("div.message", { class: last ? "is-new" : "" },
      h("span.message__face", who ? { svg: avatar(who.id, { expression: "neutral" }), style: `--who:${who.color}` } : {}, who ? null : line.name[0]),
      h("div.message__body", h("p.name", line.name), h("p.bubble", body)));
    return [
      ...earlier.map((line) => row(line, this.story.characters.find((c) => c.id === line.who), rich(line.text), false)),
      row(beat, character, content, true),
    ];
  }

  /** The current line has finished appearing. */
  #settled() {
    clearTimeout(this.typing);
    this.typing = null;
    const { view } = this.game;
    const before = $("#band").offsetHeight;
    $("#text").classList.add("is-whole");
    if (view.choices) {
      this.#choices(view);
      this.#grow(before);
      this.auto = this.auto && false;
      if (this.skipping) this.#stopSkipping();
      this.#states();
    }
    $("#band").classList.toggle("is-waiting", !view.choices);
    this.shownAt = performance.now();
    this.#schedule();
  }

  #choices({ choices }) {
    const box = $("#choices");
    if (!choices) {
      box.replaceChildren();
      return;
    }
    const numbers = store.settings.effects === "before";
    box.replaceChildren(...choices.map((choice, at) => {
      const effects = numbers ? this.#sums(choice.effects) : [];
      return h("button.choice", { type: "button", class: choice.who ? "has-face" : "", onclick: () => this.choose(choice.index), style: `--i:${at}` },
        h("i", { ariaHidden: "true" }, String(at + 1)),
        choice.who ? h("span.choice__face", { svg: avatar(choice.who), style: `--who:${this.story.characters.find((c) => c.id === choice.who)?.color}`, ariaHidden: "true" }) : null,
        h("span", rich(choice.text), effects.length ? h("small", effects.map((line) => h("em", line))) : null));
    }));
  }

  #sums(effects = {}) {
    const people = new Map();
    for (const [meter, name] of [["affection", "close"], ["trust", "trust"], ["tension", "strain"]]) {
      for (const [id, delta] of Object.entries(effects[meter] || {})) {
        if (!delta) continue;
        people.set(id, [...(people.get(id) || []), `${name} ${delta > 0 ? "+" : "−"}${Math.abs(delta)}`]);
      }
    }
    return [...people].map(([id, parts]) => `${this.story.characters.find((c) => c.id === id)?.name || id}: ${parts.join(", ")}`);
  }

  // The band rises to fit what's in it, in place of jumping there.
  #grow(before) {
    const band = $("#band");
    const page = $("#page");
    app.classList.toggle("is-long", page.scrollHeight > page.clientHeight + 2);
    const after = band.offsetHeight;
    if (this.still || !before || Math.abs(after - before) < 4) return;
    band.animate([{ height: `${before}px` }, { height: `${after}px` }], { duration: 240, easing: "cubic-bezier(.2,.7,.2,1)" });
  }

  choose(index) {
    // A double tap meant for the last line shouldn't land on a choice.
    if (performance.now() - this.shownAt < 280) return;
    const changes = this.game.choose(index);
    if (!changes) return;
    navigator.vibrate?.(8);
    if (store.settings.effects !== "off") this.#land(changes);
    this.#render();
  }

  /** Say, in words, how that went down. */
  #land(changes) {
    const strongest = new Map();
    for (const change of changes) {
      const size = Math.abs(change.delta) * (change.meter === "tension" ? 0.9 : 1);
      if (size >= 3 && size > (strongest.get(change.id)?.size || 0)) strongest.set(change.id, { ...change, size });
    }
    const words = {
      affection: ["feels closer to you", "pulls back a little"],
      trust: ["trusts you more", "trusts you less"],
      tension: ["is on edge", "breathes out"],
    };
    if (strongest.size > 2) {
      const total = [...strongest.values()].reduce((sum, c) => sum + (c.meter === "tension" ? -c.delta : c.delta), 0);
      this.#say(total > 0 ? "That went down well with everyone" : "Everyone noticed that");
      return;
    }
    for (const [id, { meter, delta }] of strongest) {
      const character = this.story.characters.find((c) => c.id === id);
      this.#say(`${character.name} ${words[meter][delta > 0 ? 0 : 1]}`, character);
    }
  }

  #say(text, character) {
    const chip = h("p.chip", character ? { style: `--who:${character.color}` } : {},
      character ? h("i", { svg: avatar(character.id, { expression: "neutral" }) }) : null, h("span", text));
    $("#chips").append(chip);
    while ($("#chips").children.length > 3) $("#chips").firstElementChild.remove();
    setTimeout(() => chip.classList.add("is-going"), 2600);
    setTimeout(() => chip.remove(), 3000);
  }

  advance() {
    if (!$("#card").hidden) return this.#closeCard();
    if (app.classList.contains("is-bare")) return this.bare(false);
    if (this.typing) return this.#settled();
    const { view } = this.game;
    if (view.choices) {
      if (this.panel.isOpen) return undefined;
      const active = document.activeElement?.closest?.(".choice");
      if (!active && hasKeyboard.matches) $(".choice")?.focus();
      return undefined;
    }
    if (view.end) return this.#ending();
    this.game.advance();
    return this.#render();
  }

  back() {
    if (!$("#card").hidden) this.#closeCard();
    if (app.dataset.screen === "finale") {
      this.#screen("story");
      return this.#render({ settled: true });
    }
    this.auto = this.skipping = false;
    if (!this.game.back()) return this.#say("This is the first line");
    this.label = this.game.scene.label;
    this.#states();
    return this.#render({ settled: true });
  }

  /* ----------------------------------------------------- cards and endings */

  #card(chapter) {
    const card = $("#card");
    this.#inks(this.game.view.bg);
    card.replaceChildren(h("div", h("span", chapter.label), h("strong", chapter.title), chapter.note ? h("em", chapter.note) : null));
    card.hidden = false;
    card.classList.remove("is-going");
    // Set the scene up behind the card, so that it's there when the card lifts.
    const { view } = this.game;
    this.stage.show({ bg: view.bg, image: view.scene.image, stage: [], instant: true });
    this.#meta(view.scene);
    $("#text").replaceChildren();
    $("#choices").replaceChildren();
    this.timer = setTimeout(() => this.#closeCard(), 2600);
  }

  #closeCard() {
    const card = $("#card");
    if (card.hidden || card.classList.contains("is-going")) return;
    clearTimeout(this.timer);
    card.classList.add("is-going");
    setTimeout(() => {
      card.hidden = true;
      card.classList.remove("is-going");
    }, this.still ? 0 : 380);
    this.#render();
  }

  #ending() {
    const { scene } = this.game;
    const id = this.game.state.scene;
    if (!scene.ending) {
      this.title();
      return;
    }
    this.#stopTimers();
    this.auto = this.skipping = false;
    const isNew = store.found(id);
    const all = Object.entries(this.story.scenes).filter(([, s]) => s.ending);
    const found = all.filter(([key]) => store.endings[key]).length;

    // The first line of every chapter you've been through, to start again from.
    const starts = [];
    for (const line of this.game.transcript()) {
      if (line.kind === "scene" && line.label !== starts.at(-1)?.label && this.chapters.get(line.label)?.title) starts.push(line);
    }
    this.#screen("finale");
    $("#finale").replaceChildren(
      h("div.finale__card", postcard(id, scene, this.story.characters.find((c) => c.id === scene.ending.cast), true)),
      h("div.finale__text",
        h("h2", isNew ? "A new postcard" : "You've been here before"),
        h("p", `${found} of ${all.length} endings.`, found < all.length ? " Go back to any chapter, and lean another way." : " That's all of them."),
        h("div.finale__chapters", starts.map((line) =>
          h("button", { type: "button", onclick: () => this.rewind(line.at) }, h("small", line.label), this.chapters.get(line.label).title))),
        h("div.finale__actions",
          h("button", { type: "button", onclick: () => this.panel.open("postcards") }, "All postcards"),
          h("button", { type: "button", onclick: () => this.title() }, "Title screen"))));
    this.playing = true;
    $("#finale").scrollTop = 0;
    $("#finale").focus({ preventScroll: true }); // not a button: the reader may still be tapping Space
  }

  /* ------------------------------------------------ auto, skip, bare view */

  #stopTimers() {
    clearTimeout(this.timer);
    clearTimeout(this.typing);
    this.typing = null;
    this.timer = 0;
  }

  #schedule() {
    clearTimeout(this.timer);
    if (!(this.auto || this.skipping) || this.typing || this.panel.isOpen || app.dataset.screen !== "story") return;
    const { view } = this.game;
    if (view.choices) return;
    if (this.skipping && view.end) {
      this.#stopSkipping();
      return;
    }
    const wait = this.skipping ? 70 : 900 + (this.words || 0) * AUTO_MS[store.settings.auto];
    this.timer = setTimeout(() => this.advance(), wait);
  }

  toggleAuto() {
    this.auto = !this.auto;
    this.skipping = false;
    this.#states();
    this.#schedule();
  }

  toggleSkip() {
    if (this.skipping) return this.#stopSkipping();
    if (this.typing) this.#settled();
    this.skipping = true;
    this.auto = false;
    this.#states();
    return this.#schedule();
  }

  #stopSkipping(message) {
    this.skipping = false;
    if (message) this.#say(message);
    this.#states();
  }

  /** Clear the text away to look at the picture. */
  bare(on = !app.classList.contains("is-bare")) {
    app.classList.toggle("is-bare", on);
  }

  #controls() {
    const make = (id, text, key, run) => h("button", {
      type: "button", id: `do-${id}`, "aria-keyshortcuts": key === "←" ? "ArrowLeft" : key === "Esc" ? "Escape" : key,
      onclick: (event) => {
        run();
        if (event.detail) event.currentTarget.blur(); // so that Space goes on with the story
      },
    }, h("span", text), h("kbd", key));
    $("#controls").replaceChildren(
      make("back", "Back", "←", () => this.back()),
      make("log", "Log", "L", () => this.panel.open("log")),
      make("auto", "Auto", "A", () => this.toggleAuto()),
      make("skip", "Skip", "F", () => this.toggleSkip()),
      make("menu", "Menu", "Esc", () => this.panel.open("people")));
    this.#states();
  }

  #states() {
    $("#do-auto").ariaPressed = String(this.auto);
    $("#do-skip").ariaPressed = String(this.skipping);
  }

  /* ----------------------------------------------------------------- input */

  #input() {
    addEventListener("keydown", (event) => this.#key(event));

    // Taps and swipes. A tap on anything that isn't a control goes on. The style
    // sheet's touch-action keeps the browser from taking the swipes for itself.
    let from = null;
    app.addEventListener("pointerdown", (event) => {
      from = event.isPrimary ? { x: event.clientX, y: event.clientY, scroll: $("#page").scrollTop, touch: event.pointerType !== "mouse", inBand: Boolean(event.target.closest("#band")) } : null;
    });
    app.addEventListener("pointercancel", () => { from = null; });
    app.addEventListener("click", (event) => {
      if (app.dataset.screen !== "story" || event.target.closest("button, a")) return;
      if (getSelection()?.toString()) return;
      const start = from;
      from = null;
      if (start) {
        const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
        if (moved > 24 || Math.abs($("#page").scrollTop - start.scroll) > 8) return;
      }
      this.advance();
    });
    app.addEventListener("pointerup", (event) => {
      if (!from?.touch || app.dataset.screen !== "story") return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) {
        if (dx > 0) this.back();
        else if (!this.game.view.choices) this.advance();
      } else if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.8) {
        const page = $("#page");
        if (dy < 0 && !from.inBand) this.panel.open("log");
        else if (dy > 0 && from.inBand && page.scrollHeight <= page.clientHeight + 2) this.bare(true);
      }
    });
    // The wheel goes back through the story, as in most visual novels.
    $("#stage").addEventListener("wheel", (event) => {
      if (event.deltaY < -20 && app.dataset.screen === "story") this.panel.open("log");
    }, { passive: true });
  }

  #key(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || $("#ask").open) return;
    if (event.target.closest?.("input, textarea, select")) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const tabs = { l: "log", p: "people", s: "saves", c: "postcards", "?": "help" };

    if (key in tabs) {
      event.preventDefault();
      this.panel.open(tabs[key]);
      return;
    }
    if (key === "m") {
      this.toggleSound();
      return;
    }
    if (this.panel.isOpen) return; // the dialog looks after its own keys

    if (app.dataset.screen !== "story") {
      if (key === "Escape" && app.dataset.screen === "finale") this.back();
      this.#arrows(event, app.dataset.screen === "title" ? "#title-menu button" : "#finale button");
      return;
    }

    const onButton = event.target.closest?.("button");
    const options = [...$("#choices").children];
    switch (key) {
      case " ":
      case "Enter":
        if (onButton) return; // let it click
        event.preventDefault();
        if (!event.repeat) this.advance();
        return;
      case "ArrowRight":
      case "PageDown":
        event.preventDefault();
        if (!event.repeat) this.advance();
        return;
      case "ArrowLeft":
      case "Backspace":
      case "PageUp":
        event.preventDefault();
        this.back();
        return;
      case "ArrowDown":
      case "ArrowUp":
        this.#arrows(event, "#choices button");
        return;
      case "Escape":
        event.preventDefault();
        if (app.classList.contains("is-bare")) this.bare(false);
        else this.panel.open("people");
        return;
      case "a": this.toggleAuto(); return;
      case "f": this.toggleSkip(); return;
      case "h": this.bare(); return;
      default:
        if (/^[1-9]$/.test(key)) options[Number(key) - 1]?.click();
    }
  }

  #arrows(event, selector) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const buttons = [...document.querySelectorAll(selector)];
    if (!buttons.length) return;
    event.preventDefault();
    const at = buttons.indexOf(document.activeElement);
    const next = at < 0 ? (step > 0 ? 0 : buttons.length - 1) : (at + step + buttons.length) % buttons.length;
    buttons[next].focus();
  }
}

/* -------------------------------------------------------------------- start */

async function loadStory() {
  if (new URLSearchParams(location.search).has("draft")) {
    const draft = localStorage.getItem("crosswinds-in-sapa/draft");
    if (draft) return JSON.parse(draft);
  }
  const response = await fetch("data/story.json");
  if (!response.ok) throw new Error(`data/story.json: ${response.status}`);
  return response.json();
}

// The editor shows this page in a frame, and sends it the story as it's written.
const MOODS = { start: {}, warm: { affection: 80, trust: 80, tension: 10 }, cold: { affection: 20, trust: 20, tension: 85 } };
function listen(player) {
  addEventListener("message", ({ origin, source, data }) => {
    if (origin !== location.origin || source !== parent || data?.type !== "play" || !data.story.scenes[data.scene]) return;
    player.preview(data);
  });
  parent.postMessage({ type: "ready" }, location.origin);
}

async function boot() {
  try {
    const story = await loadStory();
    document.title = plain(story.title || "Visual novel");
    const [first, ...rest] = (story.title || "").split(" ");
    $("#title-name").replaceChildren(h("span", first), " ", h("span", rest.join(" ")));
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1200))]);
    const player = new Player(story);
    const from = new URLSearchParams(location.search).get("scene");
    if (from && story.scenes[from]) {
      player.game.start(from);
      player.playing = true;
      player.load(player.game.save());
    } else {
      player.title();
    }
    app.classList.add("is-ready");
    if (parent !== window) listen(player);
  } catch (error) {
    console.error(error);
    app.replaceChildren(h("div.trouble",
      h("h1", "The story didn't load"),
      h("p", location.protocol === "file:"
        ? "Browsers won't open it straight from a folder. Run “python3 server.py” and go to http://localhost:8000."
        : "Check your connection, then try again."),
      h("button", { type: "button", onclick: () => location.reload() }, "Try again")));
  }
}

boot();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js");
  // Keep all the pictures for reading offline, unless the reader is saving data.
  if (!navigator.connection?.saveData) navigator.serviceWorker.ready.then(({ active }) => setTimeout(() => active.postMessage("art"), 6000));
}
