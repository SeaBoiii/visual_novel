#!/usr/bin/env node
// node tools/check.mjs            check data/story.json, then play it 1,500 times
//   --notes                      also list flags that nothing asks about
// Fails on anything that would break a playthrough, or an ending no one can reach.

import { checkStory } from "../assets/js/check.js";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { outfitsOf, portraitFiles } from "../assets/js/art/portraits.js";
import { SCENERY, painting, scenery, sketch } from "../assets/js/art/scenery.js";
import { loadStory, playthrough, random } from "./lib.mjs";

const options = process.argv.slice(2);
const story = loadStory(options.find((option) => !option.startsWith("--")));
const findings = checkStory(story);
let failed = false;

for (const level of ["error", "warning", ...(options.includes("--notes") ? ["note"] : [])]) {
  for (const { scene, message } of findings.filter((finding) => finding.level === level)) {
    console.log(`${level.padEnd(8)}${scene ? `${scene}: ` : ""}${message}`);
    failed ||= level === "error";
  }
}

// Text has to be readable on every scene's inks (WCAG AA).
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};
for (const { id } of SCENERY) {
  const { band, ...inks } = scenery(id).inks;
  for (const [name, colour] of Object.entries(inks)) {
    const ratio = contrast(band, colour);
    const needed = name === "ink" ? 7 : 4.5;
    if (ratio < needed) {
      failed = true;
      console.log(`error   ${id}: ${name} on band is ${ratio.toFixed(1)}:1, and needs ${needed}:1`);
    }
  }
}

// Every painting has to exist, and everything has to be there for offline play.
const root = new URL("../", import.meta.url);
const worker = readFileSync(new URL("sw.js", root), "utf8");
const offline = new Set(runInNewContext(`${worker}; [...FILES, ...ART]`, { self: { addEventListener() {} } }));
const art = [
  ...SCENERY.flatMap(({ id }) => [painting(id), sketch(id)]),
  ...story.characters.flatMap(({ id }) => ["", ...outfitsOf(id)].flatMap((outfit) => portraitFiles(id, outfit))),
];
for (const file of new Set([...art, ...offline])) {
  if (!existsSync(new URL(file, root))) {
    failed = true;
    console.log(`error   ${file} is missing`);
  } else if (!offline.has(file)) {
    failed = true;
    console.log(`error   sw.js doesn't list ${file}, so it won't be there offline`);
  }
}

if (!failed) {
  // Half the readers choose at random. The other half pursue one person, or
  // nobody, and are kind, careless or evasive about it.
  const runs = 1500;
  const people = story.characters.map(({ id }) => id);
  const endings = new Map(Object.entries(story.scenes).filter(([, scene]) => scene.ending).map(([id]) => [id, 0]));
  const lengths = [];
  for (let run = 0; run < runs; run += 1) {
    const roll = random(run + 1);
    const who = people[(run >> 1) % (people.length + 1)];
    const manner = roll();
    const candid = manner < 0.35;
    const isCandid = ({ set }) => set?.some((flag) => flag.startsWith("told_") || flag === "owned_up");
    const value = (choice) => Object.entries(choice.effects || {}).reduce((sum, [meter, deltas]) =>
      sum + Object.entries(deltas).reduce((part, [id, d]) => part + (!who || id === who ? d : d * 0.2), 0) * (meter === "tension" ? -1 : 1), 0);
    const { ending, beats } = playthrough(story, (choices) => {
      if (run % 2) return choices[Math.floor(roll() * choices.length)];
      const truth = candid && choices.find(isCandid);
      if (truth) return truth;
      const toThem = who && choices.find(({ next, set }) => next.endsWith(`_${who}`) || set?.includes(`pick_${who}`));
      if (toThem && choices.some(({ next }) => next !== choices[0].next)) return toThem;
      if (toThem?.set) return toThem;
      const alone = !who && choices.find(({ set }) => set?.includes("pick_none"));
      if (alone) return alone;
      if (roll() < 0.25) return choices[Math.floor(roll() * choices.length)];
      return [...choices].sort((a, b) => (manner < 0.7 ? value(b) - value(a) : value(a) - value(b)))[0];
    });
    endings.set(ending, (endings.get(ending) || 0) + 1);
    lengths.push(beats);
  }
  lengths.sort((a, b) => a - b);
  console.log(`\n${Object.keys(story.scenes).length} scenes. ${runs} playthroughs, about ${lengths[runs / 2]} lines each.`);
  for (const [id, count] of [...endings].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(count).padStart(5)}  ${story.scenes[id].title} (${id})`);
    if (!count) {
      failed = true;
      console.log(`error   ${id}: no playthrough reached this ending`);
    }
  }
}

console.log(failed ? "\nSomething needs fixing." : "\nAll good.");
process.exitCode = failed ? 1 : 0;
