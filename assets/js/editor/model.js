// The story being edited: undo, the draft kept in the browser, saving to disk,
// and the operations that touch more than one scene.

import { exits } from "../engine.js";

export const DRAFT = "crosswinds-in-sapa/draft";
const BASE = "crosswinds-in-sapa/draft-base";
const LIMIT = 80;
const asList = (value) => (Array.isArray(value) ? value : value ? [value] : []);

export class Model extends EventTarget {
  constructor() {
    super();
    this.story = null;
    this.saved = "";
    this.undone = [];
    this.done = [];
    this.canSave = false;
  }

  async open() {
    const [file, status] = await Promise.all([
      fetch("data/story.json").then((response) => {
        if (!response.ok) throw new Error(`data/story.json: ${response.status}`);
        return response.json();
      }),
      fetch("api/status", { headers: { "X-Story-Editor": "1" } }).then((response) => response.json()).catch(() => ({})),
    ]);
    this.canSave = Boolean(status.canSave);
    this.saved = JSON.stringify(file);
    this.story = file;
    let recovered = false;
    let conflict = false;
    try {
      const draft = localStorage.getItem(DRAFT);
      if (draft && draft !== this.saved) {
        this.story = JSON.parse(draft);
        recovered = true;
        conflict = localStorage.getItem(BASE) !== this.#fingerprint(this.saved);
      }
    } catch {
      // Private mode, or a damaged draft: start from the file.
    }
    this.now = JSON.stringify(this.story);
    this.#keep();
    return { recovered, conflict };
  }

  #fingerprint(text) {
    let hash = 5381;
    for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
    return `${text.length}.${hash}`;
  }

  get dirty() { return this.now !== this.saved; }

  /** Call after changing the story. `group` folds quick edits to one field into one undo. */
  commit(group = null) {
    const next = JSON.stringify(this.story);
    if (next === this.now) return;
    const at = Date.now();
    if (!group || group !== this.group || at - this.at > 1500) {
      this.done.push(this.now);
      if (this.done.length > LIMIT) this.done.shift();
    }
    this.group = group;
    this.at = at;
    this.undone = [];
    this.now = next;
    this.#keep();
    this.dispatchEvent(new Event("change"));
  }

  #keep() {
    try {
      if (this.dirty) {
        localStorage.setItem(DRAFT, this.now);
        localStorage.setItem(BASE, this.#fingerprint(this.saved));
      } else {
        localStorage.removeItem(DRAFT);
        localStorage.removeItem(BASE);
      }
      this.kept = true;
    } catch {
      this.kept = false;
    }
  }

  #travel(from, to) {
    if (!from.length) return false;
    const before = this.story.scenes;
    to.push(this.now);
    this.now = from.pop();
    this.story = JSON.parse(this.now);
    this.group = null;
    this.#keep();
    this.dispatchEvent(new CustomEvent("travel", { detail: this.#different(before) }));
    return true;
  }

  /** The scenes that aren't the same as they were. */
  #different(before) {
    return Object.keys(this.story.scenes).filter((id) => JSON.stringify(this.story.scenes[id]) !== JSON.stringify(before[id]));
  }

  undo() { return this.#travel(this.done, this.undone); }
  redo() { return this.#travel(this.undone, this.done); }

  replace(story) {
    this.story = story;
    this.commit();
    this.dispatchEvent(new CustomEvent("travel", { detail: [] }));
  }

  async save() {
    const sent = this.now;
    await post("api/story", sent);
    this.saved = sent;
    this.#keep();
    this.dispatchEvent(new Event("saved"));
  }

  revert() { this.replace(JSON.parse(this.saved)); }

  // ------------------------------------------------------------- scenes

  idFor(title, taken = this.story.scenes) {
    const slug = title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24) || "scene";
    const stem = /^[a-z]/.test(slug) ? slug : `s_${slug}`;
    let id = stem;
    for (let count = 2; taken[id]; count += 1) id = `${stem}_${count}`;
    return id;
  }

  /** Add a scene straight after another one, and return its id. */
  add(title, { after = null, like = null } = {}) {
    const { scenes } = this.story;
    const id = this.idFor(title);
    const source = scenes[like || after] || {};
    const scene = like
      ? { ...structuredClone(source), title }
      : { label: source.label || this.story.chapters?.[0]?.label || "", title, place: source.place || "", bg: source.bg || "", text: "" };
    const entries = Object.entries(scenes);
    const at = after ? entries.findIndex(([key]) => key === after) + 1 : entries.length;
    entries.splice(at, 0, [id, scene]);
    this.story.scenes = Object.fromEntries(entries);
    return id;
  }

  /** Who leads to this scene: [{ from, via, label }] */
  arrivals(id) {
    return Object.entries(this.story.scenes).flatMap(([from, scene]) => exits(scene).filter(({ to }) => to === id).map((exit) => ({ ...exit, from })));
  }

  remove(id) {
    delete this.story.scenes[id];
    if (this.story.start === id) this.story.start = Object.keys(this.story.scenes)[0];
  }

  rename(from, to) {
    const { story } = this;
    const word = new RegExp(`\\bseen\\.${from.replace(/[.\\-]/g, "\\$&")}(?![\\w.-])`, "g");
    const swap = (text) => text?.replace(word, `seen.${to}`);
    const guards = (text) => text?.replace(/^(\s*\[if )([^\]]+)\]/gm, (_, open, condition) => `${open}${swap(condition)}]`);
    story.scenes = Object.fromEntries(Object.entries(story.scenes).map(([id, scene]) => [id === from ? to : id, scene]));
    if (story.start === from) story.start = to;
    for (const scene of Object.values(story.scenes)) {
      if (scene.text) scene.text = guards(scene.text);
      if (scene.next === from) scene.next = to;
      for (const jump of [...asList(scene.skip), ...(Array.isArray(scene.next) ? scene.next : [])]) if (jump.to === from) jump.to = to;
      for (const choice of scene.choices || []) {
        if (choice.next === from) choice.next = to;
        if (choice.reply) choice.reply = guards(choice.reply);
      }
      for (const rule of [...asList(scene.enter), ...asList(scene.skip), ...(Array.isArray(scene.next) ? scene.next : []), ...(scene.choices || [])]) {
        if (rule.if) rule.if = swap(rule.if);
      }
    }
  }
}

export async function post(path, body) {
  let response;
  try {
    response = await fetch(path, { method: "POST", headers: { "X-Story-Editor": "1" }, body });
  } catch {
    throw new Error("The server isn't answering. Is server.py still running?");
  }
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(reply.error || `The server said ${response.status}.`);
  return reply;
}
