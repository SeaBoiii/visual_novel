// The parts of the story that aren't scenes: its name, its people, its chapters.

import { METERS } from "../engine.js";
import { avatar, hasPortrait } from "../art/portraits.js";
import { h } from "../dom.js";
import { field, text, area, button, sceneInput } from "./fields.js";
import { METER_NAMES, put } from "./inspector.js";

export function storySettings(editor) {
  const { model } = editor;
  const body = h("div.settings");
  const edit = (group, change) => {
    change();
    model.commit(`settings/${group}`);
  };
  const reshape = (change) => {
    change();
    model.commit();
    draw();
  };

  const draw = () => {
    const { story } = model;
    const top = body.scrollTop;
    body.replaceChildren(
      h("section.part", h("h2", "The story"),
        field("Title", text(story.title, (value) => edit("title", () => { story.title = value; }))),
        field("Line under the title", text(story.tagline, (value) => edit("tagline", () => put(story, "tagline", value)))),
        field("First scene", sceneInput(story, story.start, (id) => reshape(() => { story.start = id; })))),

      h("section.part", h("h2", "People"),
        h("p.part__note", "Someone has a portrait if they've been drawn in assets/js/art/portraits.js. Others can speak, but can't be seen."),
        h("div.cards", story.characters.map((person) => h("div.card.person-card",
          h("div.person-card__face", hasPortrait(person.id) ? { svg: avatar(person.id) } : {}),
          h("div",
            h("div.pair",
              field("Name", text(person.name, (value) => edit(`${person.id}name`, () => { person.name = value; }), { onchange: () => editor.say("Lines written with the old name need changing too.") })),
              field("Who they are to you", text(person.role, (value) => edit(`${person.id}role`, () => put(person, "role", value))))),
            field("About them", area(person.bio, (value) => edit(`${person.id}bio`, () => put(person, "bio", value)))),
            field("Before anything happens", text(person.waiting, (value) => edit(`${person.id}waiting`, () => put(person, "waiting", value)))),
            h("div.pair.pair--3", METERS.map((meter) => field(`${METER_NAMES[meter]} at the start`, h("input", {
              type: "number", min: 0, max: 100, value: story.meters?.[meter]?.[person.id] ?? 0,
              oninput: (event) => edit(`${person.id}${meter}`, () => { ((story.meters ||= {})[meter] ||= {})[person.id] = Math.max(0, Math.min(100, Number(event.target.value) || 0)); }),
            }))))))))),

      h("section.part", h("h2", "Other voices"),
        field("One name per line", area((story.extras || []).join("\n"), (value) => edit("extras", () => put(story, "extras", value.split("\n").map((name) => name.trim()).filter(Boolean)))), "People who speak, but who the reader can't get close to.")),

      h("section.part", h("h2", "Chapters"),
        h("p.part__note", "A title card is shown when the chapter changes."),
        h("div.cards", (story.chapters || []).map((chapter, i) => h("div.card",
          h("header", h("h3", chapter.label || "Untitled"), h("div.order",
            button("↑", () => reshape(() => story.chapters.splice(i - 1, 0, ...story.chapters.splice(i, 1))), { ariaLabel: "Move up", disabled: i === 0 }),
            button("↓", () => reshape(() => story.chapters.splice(i + 1, 0, ...story.chapters.splice(i, 1))), { ariaLabel: "Move down", disabled: i === story.chapters.length - 1 }),
            button("Delete", () => reshape(() => story.chapters.splice(i, 1)), { class: "is-quiet" }))),
          h("div.pair",
            field("Label", text(chapter.label, (value) => edit(`chapter${i}label`, () => {
              for (const scene of Object.values(story.scenes)) if (scene.label === chapter.label) scene.label = value;
              chapter.label = value;
            }))),
            field("Title", text(chapter.title, (value) => edit(`chapter${i}title`, () => { chapter.title = value; })))),
          field("Line under it", text(chapter.note, (value) => edit(`chapter${i}note`, () => put(chapter, "note", value))))))),
        h("div.row", button("Add a chapter", () => reshape(() => { (story.chapters ||= []).push({ label: `Chapter ${story.chapters.length + 1}`, title: "" }); })))),
    );
    body.scrollTop = top;
  };
  draw();
  return body;
}
