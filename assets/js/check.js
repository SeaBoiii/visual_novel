// Looks for mistakes in a story. The editor shows these as you type, and
// tools/check.mjs fails the build on any that would break a playthrough.

import { METERS, parseCondition, conditionNames, parseScript, exits } from "./engine.js";
import { hasPortrait, outfitsOf, EXPRESSION_NAMES } from "./art/portraits.js";
import { hasScenery } from "./art/scenery.js";

const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);

/** Every scene you can get to from the start, ignoring conditions. */
export function reachable(story, from = story.start) {
  const seen = new Set();
  const queue = [from];
  while (queue.length) {
    const id = queue.pop();
    if (seen.has(id) || !story.scenes[id]) continue;
    seen.add(id);
    exits(story.scenes[id]).forEach(({ to }) => queue.push(to));
  }
  return seen;
}

/** All the flags that something in the story sets. */
export function flagsSet(story) {
  const flags = new Set();
  for (const scene of Object.values(story.scenes)) {
    for (const source of [...list(scene.enter), ...(scene.choices || [])]) (source.set || []).forEach((flag) => flags.add(flag.replace(/^!/, "")));
  }
  return flags;
}

/** @returns [{ scene, level: "error" | "warning" | "note", message }] */
export function checkStory(story) {
  const found = [];
  const people = new Set((story.characters || []).map(({ id }) => id));
  const flags = flagsSet(story);
  const used = new Set();

  if (!story.scenes?.[story.start]) found.push({ scene: null, level: "error", message: "The story has no first scene." });

  for (const [id, scene] of Object.entries(story.scenes || {})) {
    const say = (level, message) => found.push({ scene: id, level, message });

    const condition = (source, where) => {
      if (!source) return;
      try {
        parseCondition(source);
      } catch (error) {
        say("error", `${where}: ${error.message}.`);
        return;
      }
      for (const name of conditionNames(source)) {
        const [head, ...rest] = name.split(".");
        const key = rest.join(".");
        if (head === "seen" && key) {
          if (!story.scenes[key]) say("error", `${where} asks about a scene called “${key}”, which doesn't exist.`);
        } else if (METERS.includes(head) && key) {
          if (!people.has(key) && !["sum", "max", "min"].includes(key)) say("error", `${where} asks about “${key}”, who isn't in the cast.`);
        } else {
          used.add(name);
          if (!flags.has(name)) say("warning", `${where} asks about “${name}”, but nothing sets it.`);
        }
      }
    };
    const target = (to, where) => {
      if (!to) say("error", `${where} doesn't lead anywhere.`);
      else if (!story.scenes[to]) say("error", `${where} leads to “${to}”, which doesn't exist.`);
    };
    const effects = (value, where) => {
      for (const [meter, deltas] of Object.entries(value || {})) {
        if (!METERS.includes(meter)) say("error", `${where} changes “${meter}”, which isn't a meter.`);
        for (const who of Object.keys(deltas || {})) if (!people.has(who)) say("error", `${where} changes “${who}”, who isn't in the cast.`);
      }
    };
    const script = (text, where) => {
      const beats = parseScript(text, story);
      for (const beat of beats) {
        condition(beat.if, where);
        if (beat.kind === "unknown") say("error", `${where} has a direction I don't know: “${beat.text}”.`);
        if (beat.kind === "bg" && !hasScenery(beat.bg)) say("error", `${where} uses a place called “${beat.bg}”, which hasn't been painted.`);
        if (beat.kind === "stage") {
          for (const actor of beat.stage) {
            if (!people.has(actor.id) || !hasPortrait(actor.id)) say("error", `${where} puts “${actor.id}” on stage, who has no portrait.`);
            else if (actor.outfit && !outfitsOf(actor.id).includes(actor.outfit)) say("error", `${where} dresses ${actor.id} in “${actor.outfit}”, which she hasn't got.`);
            if (!EXPRESSION_NAMES.includes(actor.expression)) say("error", `${where}: “${actor.expression}” isn't an expression.`);
          }
        }
        if (beat.expression && !EXPRESSION_NAMES.includes(beat.expression)) say("error", `${where}: “${beat.expression}” isn't an expression.`);
        if (beat.text && beat.text.length > 620) say("warning", `${where} has a very long line. It won't fit on a phone: “${beat.text.slice(0, 40)}…”`);
        if (beat.text && (beat.text.match(/“/g) || []).length !== (beat.text.match(/”/g) || []).length) say("warning", `${where} has a quotation mark that isn't closed: “${beat.text.slice(0, 40)}…”`);
      }
      return beats;
    };

    if (scene.bg && !hasScenery(scene.bg)) say("error", `The place “${scene.bg}” hasn't been painted.`);
    script(scene.text, "The text");
    list(scene.enter).forEach((entry, i) => {
      condition(entry.if, `Arrival rule ${i + 1}`);
      effects(entry.effects, `Arrival rule ${i + 1}`);
    });
    list(scene.skip).forEach((jump, i) => {
      condition(jump.if, `Skip rule ${i + 1}`);
      target(jump.to, `Skip rule ${i + 1}`);
    });
    const jumps = typeof scene.next === "string" ? [{ to: scene.next }] : list(scene.next);
    jumps.forEach((jump, i) => {
      condition(jump.if, `Exit ${i + 1}`);
      target(jump.to, `Exit ${i + 1}`);
    });
    (scene.choices || []).forEach((choice, i) => {
      const where = `Choice ${i + 1}`;
      if (!choice.text?.trim()) say("error", `${where} has no words.`);
      if (choice.who && !people.has(choice.who)) say("error", `${where} shows “${choice.who}”, who isn't in the cast.`);
      condition(choice.if, where);
      target(choice.next, where);
      effects(choice.effects, where);
      script(choice.reply, where);
    });
    if ((scene.choices || []).length && scene.choices.every((choice) => choice.if) && !jumps.length) {
      say("note", "Every choice has a condition. If none of them holds, the story stops here.");
    }
    if (!jumps.length && !scene.choices?.length && !scene.ending) say("error", "The story stops here, but this isn't marked as an ending.");
    if (jumps.length && jumps.every((jump) => jump.if) && !scene.choices?.length) say("error", "Every way out has a condition. Add one without.");
    if (scene.ending) {
      if (scene.ending.bg && !hasScenery(scene.ending.bg)) say("error", `The postcard's place “${scene.ending.bg}” hasn't been painted.`);
      if (!scene.ending.hint) say("warning", "This ending has no hint for its blank postcard.");
      if (jumps.length || scene.choices?.length) say("error", "An ending can't lead anywhere.");
    }
  }

  const visited = reachable(story);
  for (const id of Object.keys(story.scenes || {})) {
    if (!visited.has(id)) found.push({ scene: id, level: "warning", message: "Nothing leads here." });
  }
  for (const flag of flags) {
    if (!used.has(flag)) found.push({ scene: null, level: "note", message: `The flag “${flag}” is set, but nothing asks about it.` });
  }
  return found;
}
