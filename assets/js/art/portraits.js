// The five women. Each is a painting of her in one outfit, with one of twelve
// painted faces laid over it: only the face ever changes. All of them share one
// framing, so heads are the same size wherever they stand together.
//
//   portrait("kira", { expression: "guarded" })  -> HTML
//
// The files are made by tools/art/faces.py, which prints the numbers for `face`:
// where it sits in the 1024 x 1280 painting (left, top, width, height).

const CAST = {
  kira: { outfits: ["formal"], face: [423, 232, 211, 257] },
  jannah: { outfits: ["formal"], face: [373, 269, 247, 289] },
  dasha: { outfits: ["formal"], face: [482, 234, 200, 267] },
  xinyi: { outfits: ["formal"], face: [407, 265, 198, 237] },
  suhaila: { outfits: ["white", "home"], face: [393, 188, 240, 326] },
};

// Four to a row in the painting of her faces. The last is for blinking.
const FACES = ["neutral", "warm", "laugh", "amused", "guarded", "hurt", "tired", "serious", "surprised", "away", "soft", "blink"];
const NO_BLINK = ["laugh", "surprised"];

export const EXPRESSION_NAMES = FACES.filter((name) => name !== "blink");

/** The size of a painting, and how much of its height a head takes up. */
export const FIGURE = { width: 1024, height: 1280, head: 0.3 };

export const hasPortrait = (id) => Object.hasOwn(CAST, id);

/** What she can wear besides her usual clothes. */
export const outfitsOf = (id) => (hasPortrait(id) ? CAST[id].outfits : []);

const body = (id, outfit) => `assets/art/people/${id}${CAST[id].outfits.includes(outfit) ? `-${outfit}` : ""}.webp`;
const faces = (id) => `assets/art/people/${id}-faces.webp`;

/** The files needed to show somebody. */
export const portraitFiles = (id, outfit) => (hasPortrait(id) ? [body(id, outfit), faces(id)] : []);

const percent = (part, whole) => `${+((part / whole) * 100).toFixed(3)}%`;

function face(id, name, className = "figure__face") {
  const [x, y, w, h] = CAST[id].face;
  const at = FACES.indexOf(name);
  return `<i class="${className}" style="left:${percent(x, FIGURE.width)};top:${percent(y, FIGURE.height)};width:${percent(w, FIGURE.width)};height:${percent(h, FIGURE.height)};background-image:url(${faces(id)});background-position:${percent(at % 4, 3)} ${percent(Math.floor(at / 4), 2)}"></i>`;
}

export function portrait(id, { expression = "neutral", outfit = "" } = {}) {
  if (!hasPortrait(id)) return "";
  const name = EXPRESSION_NAMES.includes(expression) ? expression : "neutral";
  return `<div class="figure"><img src="${body(id, outfit)}" alt="" width="${FIGURE.width}" height="${FIGURE.height}" decoding="sync">${face(id, name)}${NO_BLINK.includes(name) ? "" : face(id, "blink", "figure__blink")}</div>`;
}

/** Her head and shoulders, filling whatever box it's put in, for menus. */
export function avatar(id, options = {}) {
  if (!hasPortrait(id)) return "";
  const [x, y, w, h] = CAST[id].face;
  const width = 390;
  const left = x + w / 2 - width / 2;
  const top = y + h * 0.42 - width / 2;
  return `<span class="bust" style="--w:${percent(FIGURE.width, width)};--x:${percent(-left, width)};--y:${percent(-top, FIGURE.height)}">${portrait(id, options)}</span>`;
}
