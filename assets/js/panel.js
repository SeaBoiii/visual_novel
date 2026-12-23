// Everything that opens over the story: log, people, saves, postcards,
// settings and help. One dialog, with tabs.

import { avatar } from "./art/portraits.js";
import { sceneryThumb, hasScenery } from "./art/scenery.js";
import { h, $, rich } from "./dom.js";
import { store } from "./store.js";

export const thumbnail = (bg, viewBox) =>
  hasScenery(bg) ? h("div.thumb", { svg: sceneryThumb(bg, viewBox) }) : h("div.thumb");

const UNDO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 4 10l5 5M4 10h10a5.500 5.500 0 0 1 0 11h-3"/></svg>';

const METER_NAMES = { affection: "Closeness", trust: "Trust", tension: "Strain" };

/** One plain sentence on where you stand with somebody. */
export function standing({ affection, trust, tension }, character) {
  if (tension >= 60) return "Something is about to give.";
  if (trust < 25) return "Doesn't quite believe you.";
  if (affection >= 57 && trust >= 56 && tension <= 38) return "Would pick up on the first ring.";
  if (tension >= 42) return "There's something you haven't talked about.";
  if (affection >= 57) return "Fond of you. Not yet sure of you.";
  if (trust >= 56) return "Trusts you. Is keeping it friendly.";
  return character?.waiting || "Waiting to see.";
}

const expressionFor = ({ affection, trust, tension }) => {
  if (tension >= 60) return "hurt";
  if (tension >= 42 || trust < 25) return "guarded";
  if (affection >= 57 && trust >= 56) return "warm";
  if (affection >= 50 || trust >= 56) return "soft";
  return "neutral";
};

const when = (time) =>
  new Date(time).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** The face of a postcard: a found ending, or the blank side with its hint. */
export function postcard(id, scene, character, found) {
  const { bg, hint, cast } = scene.ending;
  if (!found) {
    return h("div.postcard.is-blank", {},
      h("p.postcard__hint", hint),
      h("i.postcard__stamp", { ariaHidden: "true" }),
      h("i.postcard__lines", { ariaHidden: "true" }));
  }
  return h("div.postcard", {},
    thumbnail(bg, "350 150 900 600"),
    h("strong.postcard__title", scene.title),
    character
      ? h("span.postcard__stamp", { svg: avatar(cast, { expression: /_yes$/.test(id) ? "laugh" : "soft" }), style: `--stamp:${character.color}` })
      : null);
}

export class Panel {
  constructor(dialog, player) {
    this.dialog = dialog;
    this.player = player;
    this.tabs = [
      ["log", "Log", () => this.#log()],
      ["people", "People", () => this.#people()],
      ["saves", "Saves", () => this.#saves()],
      ["postcards", "Postcards", () => this.#postcards()],
      ["settings", "Settings", () => this.#settings()],
      ["help", "Help", () => this.#help()],
    ];
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => player.resume());
  }

  get isOpen() { return this.dialog.open; }

  /** Open at a tab. Opening the tab that is already showing closes the panel. */
  open(tab = "people") {
    const inGame = this.player.playing;
    const tabs = this.tabs.filter(([id]) => inGame || !["log", "people"].includes(id));
    if (!tabs.some(([id]) => id === tab)) tab = tabs[0][0];
    if (this.isOpen && this.tab === tab) return this.dialog.close();
    this.tab = tab;

    const strip = h("div.panel__tabs", { role: "tablist", ariaLabel: "Menu" }, tabs.map(([id, name]) =>
      h("button.panel__tab", {
        type: "button", role: "tab", id: `tab-${id}`, ariaSelected: String(id === tab), tabIndex: id === tab ? 0 : -1, autofocus: id === tab,
        "aria-controls": "panel-body", onclick: () => id !== this.tab && this.open(id),
      }, name)));
    strip.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const at = tabs.findIndex(([id]) => id === this.tab);
      this.open(tabs[(at + step + tabs.length) % tabs.length][0]);
      $(`#tab-${this.tab}`, this.dialog).focus();
    });

    const body = h("div.panel__body", { id: "panel-body", role: "tabpanel", tabIndex: 0, "aria-labelledby": `tab-${tab}` },
      tabs.find(([id]) => id === tab)[2]());
    this.dialog.replaceChildren(
      h("div.panel__head", strip, h("button.panel__close", { type: "button", onclick: () => this.dialog.close() }, "Close", h("kbd", "Esc"))),
      body,
      h("div.panel__foot",
        inGame ? h("button", { type: "button", onclick: () => this.#leave() }, "Title screen") : null,
        h("button", { type: "button", onclick: () => { this.player.toggleSound(); this.refresh(); } }, `Sound: ${store.settings.sound ? "on" : "off"}`),
        document.fullscreenEnabled ? h("button", { type: "button", onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()) }, "Full screen") : null));
    if (!this.isOpen) this.dialog.showModal();
    $(`#tab-${tab}`, this.dialog).scrollIntoView({ block: "nearest", inline: "center" });
    if (tab === "log") {
      body.scrollTop = body.scrollHeight;
      body.focus({ preventScroll: true });
    }
    return undefined;
  }

  #leave() {
    this.dialog.close();
    this.player.title();
  }

  refresh() {
    const { tab } = this;
    const scroll = $(".panel__body", this.dialog)?.scrollTop;
    this.tab = null;
    this.open(tab);
    $(".panel__body", this.dialog).scrollTop = scroll;
  }

  /* ------------------------------------------------------------------- log */

  #log() {
    const { game } = this.player;
    const lines = game.transcript();
    return h("ol.log", lines.map((line) => {
      if (line.kind === "scene") {
        return h("li.log__scene", h("b", line.title), line.place ? h("span", line.place) : null);
      }
      const again = h("button.log__again", { type: "button", title: "Go back to here", ariaLabel: "Go back to here", onclick: () => this.player.rewind(line.at), svg: UNDO });
      if (line.kind === "choice") return h("li.log__choice", h("p", rich(line.text)), again);
      const speaks = line.name && line.name !== "You" && line.kind !== "action";
      return h("li", { class: `log__line is-${line.kind}` }, speaks ? h("b", line.name) : null, h("p", rich(line.text)), again);
    }));
  }

  /* ---------------------------------------------------------------- people */

  #people() {
    const { game, story } = this.player;
    const { meters } = game.state;
    return h("ul.people", story.characters.map((c) => {
      const values = { affection: meters.affection[c.id], trust: meters.trust[c.id], tension: meters.tension[c.id] };
      return h("li.person", { style: `--who:${c.color}` },
        h("div.person__face", { svg: avatar(c.id, { expression: expressionFor(values) }) }),
        h("div.person__about",
          h("h3", c.name), h("p.person__role", c.role),
          h("p.person__standing", standing(values, c)),
          h("p.person__bio", c.bio)),
        h("dl.person__meters", Object.entries(METER_NAMES).map(([meter, name]) =>
          h("div", { class: `meter is-${meter}` },
            h("dt", name),
            h("dd", { style: `--value:${values[meter]}` }, h("i"), h("span", String(values[meter])))))));
    }));
  }

  /* ----------------------------------------------------------------- saves */

  #saves() {
    const { playing } = this.player;
    const { characters } = this.player.story;
    const slot = (save, name, index) => {
      const mine = index !== null;
      const actor = characters.find(({ id }) => id === save?.who);
      return h("li.slot", { class: save ? "" : "is-empty" },
        h("div.slot__art", save ? thumbnail(save.bg, "350 180 900 600") : null, actor ? h("span.slot__who", { svg: avatar(actor.id, { expression: "warm" }) }) : null),
        h("div.slot__text", h("b", save ? save.title : "Empty"), h("span", save ? `${save.label}. ${when(save.time)}` : name)),
        h("div.slot__actions",
          save ? h("button", { type: "button", onclick: () => this.player.load(save) }, "Load") : null,
          mine && playing ? h("button", { type: "button", onclick: () => this.#write(index, save) }, save ? "Replace" : "Save here") : null,
          mine && save ? h("button.is-quiet", { type: "button", onclick: () => this.#erase(index) }, "Delete") : null));
    };
    return [
      h("p.panel__note", "Your place is kept automatically. Save here to come back to a moment and choose differently."),
      h("ul.slots",
        store.autosave ? slot(store.autosave, "Automatic", null) : null,
        store.slots.map((save, index) => slot(save, `Slot ${index + 1}`, index))),
    ];
  }

  async #write(index, existing) {
    if (existing && !(await this.player.confirm(`Replace “${existing.title}”?`, "Replace"))) return;
    if (!store.setSlot(index, this.player.snapshot())) await this.player.confirm("This browser won't let the story keep saves. Private windows often don't.", "All right", null);
    this.refresh();
  }

  async #erase(index) {
    if (!(await this.player.confirm(`Delete “${store.slots[index].title}”?`, "Delete"))) return;
    store.setSlot(index, null);
    this.refresh();
  }

  /* ------------------------------------------------------------- postcards */

  #postcards() {
    const { story } = this.player;
    const all = Object.entries(story.scenes).filter(([, scene]) => scene.ending);
    const count = all.filter(([id]) => store.endings[id]).length;
    return [
      h("p.panel__note", count === all.length
        ? `All ${all.length}. There's nothing left to find out.`
        : `${count} of ${all.length} endings found. The blank ones say how to earn them.`),
      h("ul.postcards", all.map(([id, scene]) =>
        h("li", postcard(id, scene, story.characters.find((c) => c.id === scene.ending.cast), store.endings[id])))),
    ];
  }

  /* -------------------------------------------------------------- settings */

  #settings() {
    const { settings } = store;
    const choice = (name, label, options, note) => {
      const id = `set-${name}`;
      return h("fieldset.setting", h("legend", label),
        h("div.segments", options.map(([value, text]) =>
          h("label", h("input", {
            type: "radio", name: id, value: String(value), checked: settings[name] === value,
            onchange: () => this.player.setting(name, value),
          }), h("span", text)))),
        note ? h("p", note) : null);
    };
    return [
      choice("size", "Text size", [["s", "Small"], ["m", "Medium"], ["l", "Large"], ["xl", "Largest"]]),
      choice("speed", "Text speed", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"], ["instant", "Instant"]]),
      choice("auto", "Auto pace", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]], "How long Auto waits on each line."),
      choice("effects", "How a choice lands", [["off", "Hidden"], ["after", "Afterwards"], ["before", "Before, with numbers"]], "“Before” prints what each choice will do."),
      choice("sound", "Sound", [[false, "Off"], [true, "On"]], "Wind, rain and a slow tune."),
      choice("motion", "Movement", [["system", "Follow my device"], ["full", "On"], ["reduced", "Off"]]),
      h("div.setting.is-actions",
        h("button.is-quiet", { type: "button", onclick: () => this.#reset() }, "Erase everything")),
    ];
  }

  async #reset() {
    if (!(await this.player.confirm("Erase every save, postcard and setting on this device?", "Erase everything"))) return;
    store.reset();
    location.reload();
  }

  /* ------------------------------------------------------------------ help */

  #help() {
    const keys = [
      ["Go on", "Space", "Enter", "→"], ["Go back a line", "←", "Backspace"],
      ["Choose", "1–7"], ["Move between choices", "↑", "↓"],
      ["Log", "L"], ["People", "P"], ["Saves", "S"], ["Postcards", "C"],
      ["Auto", "A"], ["Skip what you've read", "F"],
      ["Hide the text", "H"], ["Sound", "M"], ["Menu", "Esc"], ["This page", "?"],
    ];
    return [
      h("p.panel__note", "Read a line, go on to the next. When there's a choice, make it. Nothing you say is lost: go back as far as you like, from the log or line by line."),
      h("div.help",
        h("section.help__touch", h("h3", "Touch"),
          h("dl", [["Tap", "Go on"], ["Swipe right", "Go back a line"], ["Swipe up on the picture", "Log"], ["Swipe down on the text", "Hide it, to see the picture"]]
            .map(([key, text]) => h("div", h("dt", key), h("dd", text))))),
        h("section.help__keys", h("h3", "Keyboard"),
          h("dl", keys.map(([text, ...names]) => h("div", h("dt", names.map((name) => h("kbd", name))), h("dd", text)))))),
      h("p.panel__note.is-small", "Made with hand-drawn code. ", h("a", { href: "editor.html" }, "Open the story editor")),
    ];
  }
}
