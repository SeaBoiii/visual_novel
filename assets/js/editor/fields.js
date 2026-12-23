// Form controls for the editor.

import { parseCondition } from "../engine.js";
import { h } from "../dom.js";

let count = 0;

/** A label over a control, with a note under it. */
export function field(label, control, note = null, { quiet = false } = {}) {
  const input = control.matches?.("input, textarea, select") ? control : control.querySelector("input, textarea, select");
  const id = input ? (input.id ||= `f${(count += 1)}`) : null;
  return h("div.field", { class: quiet ? "is-quiet" : "" }, h(id ? "label" : "span", id ? { htmlFor: id, class: "field__label" } : { class: "field__label" }, label), control, note ? h("p.field__note", note) : null);
}

export function text(value, onInput, props = {}) {
  return h("input", { type: "text", value: value ?? "", autocomplete: "off", spellcheck: true, oninput: (event) => onInput(event.target.value), ...props });
}

/** A text box as tall as what's in it. */
export function area(value, onInput, props = {}) {
  const node = h("textarea", { value: value ?? "", rows: 2, spellcheck: true, oninput: (event) => { onInput(event.target.value); grow(); }, ...props });
  const grow = () => {
    if (CSS.supports("field-sizing", "content")) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight + 2}px`;
  };
  requestAnimationFrame(grow);
  return node;
}

export const button = (label, onclick, props = {}) => h("button.button", { type: "button", onclick, ...props }, label);

/** A condition, checked as you type it. */
export function condition(value, onInput) {
  const problem = h("p.field__problem", { role: "alert" });
  const check = (source) => {
    try {
      if (source.trim()) parseCondition(source);
      problem.textContent = "";
    } catch (error) {
      problem.textContent = `${error.message}.`;
    }
  };
  check(value || "");
  return h("div", text(value, (next) => {
    check(next);
    onInput(next.trim());
  }, { class: "is-code", spellcheck: false, placeholder: "Always", list: "conditions" }), problem);
}

/** Pick a scene by typing part of its title or id. */
export function sceneInput(story, value, onPick, { onNew } = {}) {
  const label = (id) => (story.scenes[id] ? `${story.scenes[id].title || id} · ${id}` : id || "");
  const input = h("input", { type: "text", value: label(value), autocomplete: "off", spellcheck: false, role: "combobox", ariaExpanded: "false", placeholder: "Pick a scene" });
  input.setAttribute("aria-autocomplete", "list");
  const menu = h("ul.combo__menu", { role: "listbox", hidden: true, id: `m${(count += 1)}` });
  input.setAttribute("aria-controls", menu.id);
  let at = 0;
  let options = [];
  const close = () => {
    menu.hidden = true;
    input.ariaExpanded = "false";
    input.removeAttribute("aria-activedescendant");
  };
  const pick = (option) => {
    close();
    if (option.make) {
      onNew(option.make);
      return;
    }
    value = option.id;
    input.value = label(value);
    onPick(value);
  };
  const show = (query) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    options = Object.entries(story.scenes)
      .filter(([id, scene]) => words.every((word) => `${id} ${scene.title} ${scene.label} ${scene.place}`.toLowerCase().includes(word)))
      .slice(0, 40)
      .map(([id, scene]) => ({ id, title: scene.title || id, note: scene.label }));
    if (onNew && query.trim()) options.push({ make: query.trim(), title: `New scene “${query.trim()}”`, note: "" });
    at = 0;
    menu.replaceChildren(...options.map((option, i) => h("li", { role: "option", id: `${menu.id}-${i}`, onpointerdown: (event) => { event.preventDefault(); pick(option); } }, h("span", option.title), h("small", option.note || ""))));
    menu.hidden = !options.length;
    input.ariaExpanded = String(!menu.hidden);
    mark();
  };
  const mark = () => {
    [...menu.children].forEach((node, i) => {
      node.ariaSelected = String(i === at);
      if (i === at) node.scrollIntoView({ block: "nearest" });
    });
    if (options.length) input.setAttribute("aria-activedescendant", `${menu.id}-${at}`);
  };
  input.addEventListener("focus", () => input.select());
  input.addEventListener("click", () => menu.hidden && show(""));
  input.addEventListener("input", () => show(input.value));
  input.addEventListener("blur", () => {
    close();
    input.value = label(value);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (menu.hidden) show("");
      else {
        at = (at + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
        mark();
      }
    } else if (event.key === "Enter" && !menu.hidden && options[at]) {
      event.preventDefault();
      pick(options[at]);
    } else if (event.key === "Escape" && !menu.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close();
      input.value = label(value);
    }
  });
  return h("div.combo", input, menu);
}

/** Flags as words separated by spaces. "!flag" takes one away. */
export function flags(value, onInput) {
  return text((value || []).join(" "), (next) => onInput(next.split(/[\s,]+/).filter(Boolean)), { class: "is-code", spellcheck: false, placeholder: "None" });
}

/** The meters: a row per person, a column per meter. */
export function effects(story, value, meters, names, onInput) {
  const table = structuredClone(value || {});
  return h("table.effects",
    h("thead", h("tr", h("td"), meters.map((meter) => h("th", { scope: "col" }, names[meter])))),
    h("tbody", story.characters.map(({ id, name }) => h("tr", h("th", { scope: "row" }, name), meters.map((meter) => h("td", h("input", {
      type: "number",
      step: 1,
      min: -100,
      max: 100,
      value: table[meter]?.[id] ?? "",
      placeholder: "0",
      ariaLabel: `${name}: ${names[meter]}`,
      oninput: (event) => {
        const amount = Number(event.target.value);
        table[meter] ||= {};
        if (amount) table[meter][id] = amount;
        else delete table[meter][id];
        if (!Object.keys(table[meter]).length) delete table[meter];
        onInput(structuredClone(table));
      },
    })))))));
}
