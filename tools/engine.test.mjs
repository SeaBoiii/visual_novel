import { test } from "node:test";
import assert from "node:assert/strict";
import { Game, conditionNames, parseCondition, parseScript, passes } from "../assets/js/engine.js";
import { checkStory } from "../assets/js/check.js";
import { loadStory, playthrough, random } from "./lib.mjs";

const story = () => ({
  characters: [{ id: "kira", name: "Kira" }, { id: "dasha", name: "Dasha" }],
  extras: ["Truck"],
  meters: { affection: { kira: 35, dasha: 35 }, trust: { kira: 30, dasha: 30 }, tension: { kira: 20, dasha: 20 } },
  start: "one",
  scenes: {
    one: {
      bg: "terraces",
      text: "First line.\n@stage kira:serious\nKira (amused): “Hello.”",
      choices: [
        { text: "Be kind", next: "two", effects: { trust: { kira: 10 }, tension: { kira: -50 } }, set: ["kind"], reply: "She smiles.\n[if kind] You notice." },
        { text: "Leave", next: "empty" },
        { text: "Hidden", next: "two", if: "trust.kira > 90" },
      ],
    },
    empty: { text: "[if kind] Never seen.", next: "two" },
    two: { bg: "pass", skip: [{ to: "three", if: "!kind" }], text: "Two.", next: [{ to: "three", if: "kind" }, { to: "one" }] },
    three: { enter: [{ if: "seen.two", effects: { affection: { kira: 100 } }, set: ["!kind"] }], text: "The end.", ending: { hint: "Be kind.", bg: "pass" } },
  },
});
const state = { flags: { a: 1, b: 1 }, seen: { "x-1": 1 }, meters: { affection: {}, trust: { kira: 40, dasha: 55 }, tension: { kira: 10, dasha: 20 } } };

test("conditions", () => {
  for (const [source, expected] of [
    ["a", true], ["!a", false], ["c", false], ["a & c", false], ["a | c", true], ["!(a & c)", true],
    ["c | a & b", true], ["(c | a) & !b", false], ["seen.x-1", true], ["seen.y", false],
    ["trust.kira >= 40", true], ["trust.kira > 40", false], ["trust.sum == 95", true], ["trust.max > trust.kira", true],
    ["tension.min < 11 & a", true], ["", true],
  ]) assert.equal(passes(source, state), expected, source);
  for (const bad of ["a &", "(a", "a b", "a ? b", "& a", ">= 4"]) {
    assert.throws(() => parseCondition(bad), Error, bad);
    assert.equal(passes(bad, state), false, bad);
  }
  assert.deepEqual(conditionNames("a & (trust.kira > 3 | !b)"), ["a", "trust.kira", "b"]);
});

test("the script format", () => {
  const beats = parseScript([
    "It was ten: late.", "", "Kira (serious): “Sit down.”", "Kira: She sits.", "Dasha [text]: Fog again",
    "Truck: “Truck.”", "[if a & b] You: “Yes.”", "@stage kira.formal:amused dasha", "@bg pass", "@dance", "Note to self: “no”",
  ].join("\n"), story());
  assert.deepEqual(beats.map(({ kind }) => kind), ["narration", "speech", "action", "text", "speech", "speech", "stage", "bg", "unknown", "narration"]);
  assert.deepEqual(beats[1], { kind: "speech", name: "Kira", who: "kira", expression: "serious", text: "“Sit down.”" });
  assert.equal(beats[5].if, "a & b");
  assert.deepEqual(beats[6].stage, [{ id: "kira", expression: "amused", outfit: "formal" }, { id: "dasha", expression: "neutral", outfit: "" }]);
});

test("choices, replies and meters", () => {
  const game = new Game(story()).start();
  assert.equal(game.view.beat.text, "First line.");
  assert.deepEqual(game.view.stage, []);
  assert.equal(game.view.choices, null);
  game.advance();
  assert.equal(game.view.stage[0].expression, "amused");
  assert.deepEqual(game.view.choices.map(({ text }) => text), ["Be kind", "Leave"]);
  assert.equal(game.advance(), false, "a choice is in the way");
  assert.equal(game.choose(2), null, "that choice isn't on offer");
  assert.deepEqual(game.choose(0), [{ id: "kira", meter: "trust", delta: 10 }, { id: "kira", meter: "tension", delta: -50 }]);
  assert.equal(game.state.meters.tension.kira, 0, "meters stop at 0");
  assert.equal(game.view.beat.text, "She smiles.");
  game.advance();
  assert.equal(game.view.beat.text, "You notice.", "a reply can use the flag its choice set");
  game.advance();
  assert.equal(game.view.beat.text, "Two.");
  game.advance();
  assert.equal(game.view.beat.text, "The end.");
  assert.equal(game.state.meters.affection.kira, 100, "and at 100");
  assert.ok(game.view.end);
  assert.ok(!game.state.flags.kind, "a flag can be taken away");
});

test("skips, and scenes with nothing to say", () => {
  const game = new Game(story()).start();
  game.advance();
  game.choose(1);
  assert.equal(game.state.scene, "three");
  assert.ok(game.state.seen.empty && game.state.seen.two);
});

test("a loop of empty scenes is reported, not followed for ever", () => {
  const loop = story();
  loop.scenes.empty.next = "empty";
  const game = new Game(loop).start();
  game.advance();
  assert.throws(() => game.choose(1), /keep jumping/);
});

test("back undoes one step at a time, choices included", () => {
  const game = new Game(story()).start();
  const before = JSON.stringify(game.save());
  game.advance();
  game.choose(0);
  game.advance();
  while (game.back());
  assert.equal(JSON.stringify(game.save()), before);
});

test("saves bring back the log, wherever they were made", () => {
  const real = loadStory();
  for (let seed = 1; seed <= 25; seed += 1) {
    const roll = random(seed);
    const { game } = playthrough(real, (choices) => choices[Math.floor(roll() * choices.length)]);
    game.rewind(Math.floor(roll() * game.history.length));
    const copy = new Game(real);
    assert.ok(copy.load(JSON.parse(JSON.stringify(game.save()))));
    assert.deepEqual(copy.save(), game.save());
    assert.deepEqual(copy.transcript(), game.transcript());
  }
});

test("a save from an edited story still opens at the right scene", () => {
  const game = new Game(story()).start();
  game.advance();
  game.choose(0);
  game.advance();
  game.advance();
  const save = JSON.parse(JSON.stringify(game.save()));
  const edited = story();
  edited.scenes.one.choices.shift();
  const later = new Game(edited);
  assert.ok(later.load(save));
  assert.equal(later.state.scene, "two");
  assert.equal(later.state.meters.trust.kira, 40);
  assert.equal(later.load({ scene: "gone" }), false);
});

test("the checker finds what would break a story", () => {
  assert.deepEqual(checkStory(story()).filter(({ level }) => level === "error"), []);
  const broken = story();
  broken.scenes.one.choices[0].next = "nowhere";
  broken.scenes.two.text = "[if a &] Hm.\n@bg moon\nKira (furious): “No.”";
  broken.scenes.two.next = [{ to: "three", if: "kind" }];
  const messages = checkStory(broken).filter(({ level }) => level === "error").map(({ message }) => message).join("\n");
  for (const expected of [/nowhere/, /missing/, /moon/, /furious/, /Every way out/]) assert.match(messages, expected);
});
