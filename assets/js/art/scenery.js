// The places. Each is one painting, in assets/art/places, and lends the
// interface four inks: `band` behind the words, `ink` for them, `accent` for
// names and choices, and `muted` for the rest. tools/check.mjs fails if any of
// them is hard to read.
//
// To add a place: paint it (see tools/art/prompts.md), save it as <id>.webp and
// small/<id>.webp (480 x 320), and list it here and in sw.js.

const PLACES = {
  terraces: { name: "Sapa, first light", weather: "mist", inks: { band: "#0f3134", ink: "#fff1da", accent: "#ff9466", muted: "#9fc0b4" } },
  terraces_clear: { name: "Sapa, clear morning", inks: { band: "#0f3134", ink: "#fff1da", accent: "#ff9466", muted: "#9fc0b4" } },
  pass: { name: "Ô Quý Hồ pass, fog", weather: "mist", inks: { band: "#143b3f", ink: "#f4f4e4", accent: "#ff8a5c", muted: "#9cc3bd" } },
  pass_clear: { name: "Ô Quý Hồ pass, clear", inks: { band: "#143b3f", ink: "#f4f4e4", accent: "#ff8a5c", muted: "#9cc3bd" } },
  guesthouse: { name: "Guesthouse window, Sapa", inks: { band: "#3a201f", ink: "#fff0db", accent: "#ffb45e", muted: "#d0a891" } },
  bedroom: { name: "Bedok flat, night", inks: { band: "#17122f", ink: "#f2ecff", accent: "#7fe0e8", muted: "#9d93c9" } },
  bedroom_dawn: { name: "Bedok flat, morning", inks: { band: "#17122f", ink: "#f2ecff", accent: "#7fe0e8", muted: "#9d93c9" } },
  office: { name: "War room, night", inks: { band: "#0b1835", ink: "#e9f3ff", accent: "#5fe3ba", muted: "#8fa8d0" } },
  office_dawn: { name: "War room, dawn", inks: { band: "#1d2a48", ink: "#f5f1ea", accent: "#ffb78c", muted: "#a9b6d3" } },
  office_alert: { name: "War room, incident", inks: { band: "#26091f", ink: "#ffece6", accent: "#ff7a66", muted: "#cf93a4" } },
  preschool: { name: "Preschool, afternoon", weather: "motes", inks: { band: "#4a2027", ink: "#fff2dc", accent: "#ffc65c", muted: "#dba595" } },
  preschool_evening: { name: "Preschool, after pickup", weather: "motes", inks: { band: "#4a2027", ink: "#fff2dc", accent: "#ffc65c", muted: "#dba595" } },
  hawker: { name: "Hawker centre", inks: { band: "#0b3336", ink: "#fdf6dc", accent: "#ffcf4d", muted: "#8fc4bb" } },
  kitchen: { name: "Kitchen, night", inks: { band: "#33201a", ink: "#fff1dc", accent: "#ff9d57", muted: "#cda78c" } },
  kitchen_day: { name: "Kitchen, morning", inks: { band: "#33201a", ink: "#fff1dc", accent: "#ff9d57", muted: "#cda78c" } },
  hospital: { name: "Hospital, Ward 7", inks: { band: "#0f3040", ink: "#e8fbf6", accent: "#7be0c4", muted: "#8fb9c0" } },
  haram: { name: "Marble courtyard, Mecca", inks: { band: "#121a3d", ink: "#fff6e2", accent: "#ffd98a", muted: "#a7b0d8" } },
  corridor: { name: "HDB corridor, sunset", inks: { band: "#4b1f33", ink: "#fff0e2", accent: "#ffb45e", muted: "#dba2a6" } },
  corridor_night: { name: "HDB corridor, night", inks: { band: "#1d1838", ink: "#f8eeff", accent: "#ffb066", muted: "#a99ccc" } },
  gala: { name: "Mercy Night hall", weather: "motes", inks: { band: "#3d0f24", ink: "#ffeede", accent: "#ffc65c", muted: "#d79aa6" } },
  airport: { name: "Changi, dusk", inks: { band: "#241d49", ink: "#f8f0ff", accent: "#ff9d73", muted: "#aea2d6" } },
  airport_dawn: { name: "Changi, early", inks: { band: "#241d49", ink: "#f8f0ff", accent: "#ff9d73", muted: "#aea2d6" } },
  waterfront: { name: "East Coast, night", inks: { band: "#0b1433", ink: "#eaf1ff", accent: "#ffc46b", muted: "#8ea3d4" } },
  waterfront_dawn: { name: "East Coast, dawn", inks: { band: "#3a2347", ink: "#fff1e4", accent: "#ff9d73", muted: "#cfa3b8" } },
  busstop: { name: "Bus stop, rain", weather: "rain", inks: { band: "#0c2f38", ink: "#e9fbf4", accent: "#ffd23f", muted: "#86b6b4" } },
  seoul: { name: "Seoul, first snow", weather: "snow", inks: { band: "#221745", ink: "#f6f0ff", accent: "#ff8fb0", muted: "#aea0dc" } },
  almaty: { name: "Almaty, winter", weather: "snow", inks: { band: "#123a4a", ink: "#f4fbff", accent: "#ffb066", muted: "#9cc6d4" } },
};

export const SCENERY = Object.entries(PLACES).map(([id, { name }]) => ({ id, name }));

export const hasScenery = (id) => Object.hasOwn(PLACES, id);

export const scenery = (id) => (hasScenery(id) ? { id, ...PLACES[id] } : null);

export const painting = (id) => `assets/art/places/${id}.webp`;
export const sketch = (id) => `assets/art/places/small/${id}.webp`;

/** A small copy, for thumbnails and postcards. */
export const sceneryThumb = (id) => (hasScenery(id) ? `<img src="${sketch(id)}" alt="" width="480" height="320" loading="lazy" decoding="async">` : "");
