// Shared by the checker and the tests: load the story, and play it at random.
import fs from "node:fs";
import { Game } from "../assets/js/engine.js";

export const root = new URL("../", import.meta.url);
export const loadStory = (path = "data/story.json") =>
  JSON.parse(fs.readFileSync(new URL(path, root), "utf8").replace(/^\uFEFF/, ""));

/** A small seeded generator, so that a failing run can be repeated. */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Play to an ending. `pick(choices, game)` returns the choice to take. */
export function playthrough(story, pick) {
  const game = new Game(story).start();
  let beats = 1;
  for (let steps = 0; steps < 5000; steps += 1) {
    const { choices, end } = game.view;
    if (end) {
      if (!game.scene.ending) throw new Error(`The story stopped at “${game.state.scene}”, which isn't an ending`);
      return { game, beats, ending: game.state.scene };
    }
    if (choices) game.choose(pick(choices, game).index);
    else game.advance();
    if (game.view.beat) beats += 1;
  }
  throw new Error("The story never ended");
}
