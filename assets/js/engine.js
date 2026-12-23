// The story engine. Pure logic, no DOM: the player, the editor, the tests and
// the checker in tools/ all run on this one file.
//
// A story is { characters, extras, meters, start, scenes }. A scene is
//   { label, title, place, bg, image, text, enter, skip, next, choices, ending }
// and its `text` is a small script with one beat per line. See README.md.

export const METERS = ["affection", "trust", "tension"];
const CHANNELS = ["text", "voice"];

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);

// ---------------------------------------------------------------- conditions
// flag   !flag   seen.scene   trust.kira >= 60   tension.sum > 200   a & (b | !c)

const TOKEN = /\s*(?:(>=|<=|==|!=|[<>&|!()])|(-?\d+(?:\.\d+)?)|([A-Za-z_][\w.-]*))/y;
const conditionCache = new Map();

function tokenize(source) {
  const tokens = [];
  TOKEN.lastIndex = 0;
  const text = source.trimEnd();
  while (TOKEN.lastIndex < text.length) {
    const at = TOKEN.lastIndex;
    const match = TOKEN.exec(text);
    if (!match) throw new Error(`Can't read “${text.slice(at).trim()}”`);
    const [, op, number, name] = match;
    tokens.push(op ? { op } : number ? { number: Number(number) } : { name });
  }
  return tokens;
}

/** Parse a condition into a tree. Throws an Error with a readable message. */
export function parseCondition(source) {
  if (conditionCache.has(source)) return conditionCache.get(source);
  const tokens = tokenize(source);
  let at = 0;
  const accept = (op) => tokens[at]?.op === op && ++at;
  const chain = (op, next) => {
    const parts = [next()];
    while (accept(op)) parts.push(next());
    return parts.length === 1 ? parts[0] : { kind: op === "&" ? "all" : "any", parts };
  };
  const either = () => chain("|", both);
  const both = () => chain("&", unary);
  const unary = () => {
    if (accept("!")) return { kind: "not", part: unary() };
    if (accept("(")) {
      const inner = either();
      if (!accept(")")) throw new Error("A bracket isn't closed");
      return inner;
    }
    const left = operand();
    const op = tokens[at]?.op;
    if (["<", ">", "<=", ">=", "==", "!="].includes(op)) {
      at += 1;
      return { kind: "compare", op, left, right: operand() };
    }
    return { kind: "truthy", value: left };
  };
  const operand = () => {
    const token = tokens[at++];
    if (!token || token.op) throw new Error("Something is missing from this condition");
    return token;
  };
  if (!tokens.length) throw new Error("This condition is empty");
  const tree = either();
  if (at < tokens.length) throw new Error(`Didn't expect “${Object.values(tokens[at])[0]}” here`);
  conditionCache.set(source, tree);
  return tree;
}

/** Every flag, scene and meter name that a condition mentions. */
export function conditionNames(source) {
  const names = [];
  const visit = (node) => {
    if (node.parts) node.parts.forEach(visit);
    if (node.part) visit(node.part);
    for (const side of [node.value, node.left, node.right]) if (side?.name) names.push(side.name);
  };
  visit(parseCondition(source));
  return names;
}

function lookup(token, state) {
  if ("number" in token) return token.number;
  const [head, ...rest] = token.name.split(".");
  const key = rest.join(".");
  if (head === "seen" && key) return state.seen[key] ? 1 : 0;
  if (METERS.includes(head) && key) {
    const values = state.meters[head] || {};
    if (key in values) return values[key];
    const all = Object.values(values);
    if (key === "sum") return all.reduce((a, b) => a + b, 0);
    if (key === "max") return Math.max(0, ...all);
    if (key === "min") return all.length ? Math.min(...all) : 0;
    return 0;
  }
  return state.flags[token.name] ? 1 : 0;
}

const COMPARE = {
  "<": (a, b) => a < b,
  ">": (a, b) => a > b,
  "<=": (a, b) => a <= b,
  ">=": (a, b) => a >= b,
  "==": (a, b) => a === b,
  "!=": (a, b) => a !== b,
};

function evaluate(node, state) {
  switch (node.kind) {
    case "all": return node.parts.every((part) => evaluate(part, state));
    case "any": return node.parts.some((part) => evaluate(part, state));
    case "not": return !evaluate(node.part, state);
    case "compare": return COMPARE[node.op](lookup(node.left, state), lookup(node.right, state));
    default: return Boolean(lookup(node.value, state));
  }
}

/** True when there is no condition, or when it holds. A broken one never holds. */
export function passes(condition, state) {
  if (!condition) return true;
  try {
    return evaluate(parseCondition(condition), state);
  } catch {
    return false;
  }
}

// -------------------------------------------------------------------- script

const LINE = /^([^:“"*@[\]()]{1,32}?)\s*(?:\((\w+)\)|\[(\w+)\])?:\s+(.+)$/u;

/** Turn a scene's text into a list of beats and stage directions. */
export function parseScript(text, story) {
  const cast = new Map();
  for (const c of story.characters || []) {
    cast.set(c.name.toLowerCase(), c);
    cast.set(c.id.toLowerCase(), c);
  }
  const extras = new Set(["you", ...(story.extras || []).map((name) => name.toLowerCase())]);
  const beats = [];

  for (let line of String(text || "").replace(/\r/g, "").split("\n")) {
    line = line.trim();
    if (!line) continue;
    let condition;
    const guard = line.match(/^\[if ([^\]]+)\]\s*/);
    if (guard) {
      condition = guard[1].trim();
      line = line.slice(guard[0].length);
      if (!line) continue;
    }
    const add = (beat) => beats.push(condition ? { ...beat, if: condition } : beat);

    const direction = line.match(/^@(\w+)\s*(.*)$/);
    if (direction) {
      const [, name, rest] = direction;
      if (name === "bg") add({ kind: "bg", bg: rest.trim() });
      else if (name === "stage") add({ kind: "stage", stage: parseStage(rest) });
      else add({ kind: "unknown", text: line });
      continue;
    }

    const spoken = line.match(LINE);
    if (spoken) {
      const [, rawName, expression, channel, body] = spoken;
      const name = rawName.trim();
      const character = cast.get(name.toLowerCase());
      if (character || extras.has(name.toLowerCase()) || expression || channel) {
        add({
          kind: CHANNELS.includes(channel) ? channel : /[“"]/.test(body) ? "speech" : "action",
          name: character?.name || name,
          who: character?.id || null,
          ...(expression ? { expression } : {}),
          text: body,
        });
        continue;
      }
    }
    add({ kind: "narration", text: line });
  }
  return beats;
}

/** "kira jannah:hurt suhaila.white:soft" → [{ id, expression, outfit }] */
export function parseStage(source) {
  return source.split(/\s+/).filter(Boolean).map((part) => {
    const [actor, expression = "neutral"] = part.split(":");
    const [id, outfit = ""] = actor.split(".");
    return { id, expression, outfit };
  });
}

// ------------------------------------------------------------------- effects

function applyEffects(state, { effects, set }) {
  let { meters, flags } = state;
  const changes = [];
  if (effects) {
    meters = { ...meters };
    for (const [meter, deltas] of Object.entries(effects)) {
      if (!meters[meter]) continue;
      meters[meter] = { ...meters[meter] };
      for (const [id, delta] of Object.entries(deltas || {})) {
        if (!(id in meters[meter])) continue;
        const before = meters[meter][id];
        meters[meter][id] = clamp(before + Number(delta || 0));
        if (delta) changes.push({ id, meter, delta: Number(delta) });
      }
    }
  }
  if (set?.length) {
    flags = { ...flags };
    for (const flag of set) {
      if (flag.startsWith("!")) delete flags[flag.slice(1)];
      else flags[flag] = 1;
    }
  }
  return { state: { ...state, meters, flags }, changes };
}

/** Resolve script + state into the beats a reader will actually see. */
function perform(script, state, bg, stage) {
  const beats = [];
  for (const line of script) {
    if (!passes(line.if, state)) continue;
    if (line.kind === "bg") {
      bg = line.bg;
      continue;
    }
    if (line.kind === "stage") {
      stage = line.stage;
      continue;
    }
    if (line.kind === "unknown") continue;
    if (line.who && line.expression) {
      const known = stage.some((actor) => actor.id === line.who);
      stage = known
        ? stage.map((actor) => (actor.id === line.who ? { ...actor, expression: line.expression } : actor))
        : [...stage, { id: line.who, expression: line.expression, outfit: "" }];
    }
    beats.push({ ...line, bg, stage });
  }
  return { beats, bg, stage };
}

// ---------------------------------------------------------------------- game

export class Game {
  constructor(story) {
    this.story = story;
    this.scripts = new Map();
    this.history = [];
    this.state = null;
  }

  static blank(story) {
    const meters = {};
    for (const meter of METERS) {
      meters[meter] = {};
      for (const { id } of story.characters || []) meters[meter][id] = clamp(story.meters?.[meter]?.[id] ?? 0);
    }
    return { scene: null, pick: null, i: 0, meters, flags: {}, seen: {}, path: [] };
  }

  script(key, text) {
    if (!this.scripts.has(key)) this.scripts.set(key, parseScript(text, this.story));
    return this.scripts.get(key);
  }

  /** `assume` starts as if things had happened already: { flags, meters }. */
  start(sceneId = this.story.start, assume = {}) {
    const state = Game.blank(this.story);
    for (const flag of assume.flags || []) state.flags[flag] = 1;
    for (const meter of METERS) if (assume.meters?.[meter] !== undefined) for (const id in state.meters[meter]) state.meters[meter][id] = clamp(assume.meters[meter]);
    this.history = [];
    this.state = this.#enter(state, sceneId);
    return this;
  }

  get scene() {
    return this.story.scenes[this.state.scene];
  }

  // Go to a scene, following skips and scenes with nothing in them.
  #enter(state, id) {
    for (let hops = 0; hops < 50; hops += 1) {
      const scene = this.story.scenes[id];
      if (!scene) throw new Error(`There's no scene called “${id}”`);
      const skip = list(scene.skip).find((jump) => passes(jump.if, state));
      if (skip) {
        state = { ...state, seen: { ...state.seen, [id]: 1 } };
        id = skip.to;
        continue;
      }
      for (const entry of list(scene.enter)) {
        if (passes(entry.if, state)) state = applyEffects(state, entry).state;
      }
      const play = perform(this.script(id, scene.text), state, scene.bg || "", []);
      state = { ...state, scene: id, pick: null, i: play.beats.length ? 0 : -1, play };
      const exit = this.#exit(state);
      if (play.beats.length || !exit.to) return state;
      state = { ...state, seen: { ...state.seen, [id]: 1 } };
      id = exit.to;
    }
    throw new Error(`Scenes keep jumping to one another around “${id}”`);
  }

  // What comes after the last beat of this passage.
  #exit(state) {
    const scene = this.story.scenes[state.scene];
    if (state.pick !== null) return { to: scene.choices[state.pick].next };
    const jumps = typeof scene.next === "string" ? [{ to: scene.next }] : list(scene.next);
    const jump = jumps.find((candidate) => passes(candidate.if, state));
    if (jump) return { to: jump.to };
    const choices = (scene.choices || [])
      .map((choice, index) => ({ ...choice, index }))
      .filter((choice) => passes(choice.if, state));
    return choices.length ? { choices } : { end: true };
  }

  #push(next) {
    this.history.push(this.state);
    this.state = next;
  }

  /** What to show now: { scene, beat, bg, stage, choices?, end? } */
  get view() {
    const { state } = this;
    const { beats, bg, stage } = state.play;
    const last = state.i >= beats.length - 1;
    const beat = beats[state.i] || null;
    const exit = last ? this.#exit(state) : {};
    return {
      id: state.scene,
      scene: this.scene,
      beat,
      bg: beat ? beat.bg : bg,
      stage: beat ? beat.stage : stage,
      choices: exit.choices || null,
      end: Boolean(exit.end),
      after: exit.choices ? { bg, stage } : null,
    };
  }

  /** Move on one beat. False when a choice, or the end, is in the way. */
  advance() {
    const { state } = this;
    if (state.i < state.play.beats.length - 1) {
      this.#push({ ...state, i: state.i + 1 });
      return true;
    }
    const exit = this.#exit(state);
    if (!exit.to) return false;
    const left = { ...state, seen: { ...state.seen, [state.scene]: 1 } };
    this.#push(this.#enter(left, exit.to));
    return true;
  }

  /** Take a choice by its index in the scene. Returns the meter changes. */
  choose(index) {
    const { state } = this;
    const choice = this.#exit(state).choices?.find((candidate) => candidate.index === index);
    if (!choice) return null;
    const applied = applyEffects(state, choice);
    const next = { ...applied.state, path: [...state.path, [state.scene, index]] };
    const reply = this.script(`${state.scene}#${index}`, choice.reply);
    const play = perform(reply, next, state.play.bg, state.play.stage);
    if (play.beats.length) {
      this.#push({ ...next, pick: index, i: 0, play });
    } else {
      const left = { ...next, seen: { ...next.seen, [state.scene]: 1 } };
      this.#push(this.#enter(left, choice.next));
    }
    return applied.changes;
  }

  back() {
    if (!this.history.length) return false;
    this.state = this.history.pop();
    return true;
  }

  /** Everything read so far, for the log. */
  transcript() {
    const lines = [];
    let scene = null;
    const states = [...this.history, this.state];
    states.forEach((state, at) => {
      if (state.scene !== scene) {
        scene = state.scene;
        const { label, title, place } = this.story.scenes[scene];
        lines.push({ kind: "scene", label, title, place, at });
      }
      const beat = state.play.beats[state.i];
      if (beat) lines.push({ ...beat, at });
      const next = states[at + 1];
      if (next && next.path.length > state.path.length) {
        const [id, index] = next.path.at(-1);
        lines.push({ kind: "choice", text: this.story.scenes[id].choices[index].text, at });
      }
    });
    return lines;
  }

  /** Jump back to a line of the transcript. */
  rewind(at) {
    if (at < 0 || at >= this.history.length) return false;
    this.state = this.history[at];
    this.history.length = at;
    return true;
  }

  save() {
    const { scene, pick, i, meters, flags, seen, path } = this.state;
    return { scene, pick, i, meters, flags, seen, path };
  }

  /**
   * Restore a save. The route is replayed from the start, which brings back the
   * log and the Back button. If the story has been edited since, and the replay
   * no longer matches, the saved numbers are used as they are.
   */
  load(save) {
    if (!save?.scene || !this.story.scenes[save.scene]) return false;
    const route = [...(save.path || [])];
    try {
      this.start();
      for (let steps = 0; steps < 20000; steps += 1) {
        const { state } = this;
        const here = state.scene === save.scene && state.pick === save.pick && state.i === save.i;
        if (here && !route.length) {
          if (JSON.stringify(state.meters) === JSON.stringify(save.meters)) return true;
          break;
        }
        const { choices } = this.view;
        if (choices) {
          const step = route.shift();
          if (!step || step[0] !== state.scene || this.choose(step[1]) === null) break;
        } else if (!this.advance()) break;
      }
    } catch {
      // Fall through to the snapshot.
    }
    return this.#restore(save);
  }

  #restore(save) {
    try {
      const blank = Game.blank(this.story);
      const meters = {};
      for (const meter of METERS) meters[meter] = { ...blank.meters[meter], ...save.meters?.[meter] };
      const state = { ...blank, meters, flags: { ...save.flags }, seen: { ...save.seen } };
      this.history = [];
      this.state = this.#enter(state, save.scene);
      this.state.meters = meters;
      return true;
    } catch {
      return false;
    }
  }
}

// --------------------------------------------------------------------- graph

/** Every way out of a scene: [{ to, via, label }] */
export function exits(scene) {
  const jumps = typeof scene.next === "string" ? [{ to: scene.next }] : list(scene.next);
  return [
    ...list(scene.skip).map((jump) => ({ to: jump.to, via: "skip", label: jump.if || "" })),
    ...jumps.map((jump) => ({ to: jump.to, via: "next", label: jump.if || "" })),
    ...(scene.choices || []).map((choice, index) => ({ to: choice.next, via: "choice", index, label: choice.text })),
  ];
}
