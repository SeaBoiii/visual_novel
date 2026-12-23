/**
 * Locations, drawn in code as limited-ink travel posters.
 *
 * Each scene is a function returning:
 *   inks    four colours the interface borrows while the scene is on stage
 *   focus   [x, y] the point to keep in frame when the viewport crops the art
 *   weather optional particle layer: "rain" | "snow" | "mist" | "motes"
 *   layers  [depth, svg] pairs, far to near. Depth drives parallax.
 *
 * The drawing space is 1600 x 1000.
 */

export const ART_W = 1600;
export const ART_H = 1000;

/* -------------------------------------------------------------------- helpers */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v) => Math.round(v * 10) / 10;
const times = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join("");
const rect = (x, y, w, h, fill, extra = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`;
const circle = (x, y, r, fill, extra = "") => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const stroke = (d, color, w = 3, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

let gid = 0;
/** A vertical "split fountain" blend, the printer's trick for skies. */
function blend(stops, draw, dir = "v") {
  const id = `g${++gid}`;
  const pos = dir === "v" ? 'x1="0" y1="0" x2="0" y2="1"' : 'x1="0" y1="0" x2="1" y2="0"';
  const step = stops.length > 1 ? 100 / (stops.length - 1) : 100;
  return `<linearGradient id="${id}" ${pos}>${stops
    .map((s, i) => (Array.isArray(s) ? `<stop offset="${s[1]}%" stop-color="${s[0]}" stop-opacity="${s[2] ?? 1}"/>` : `<stop offset="${n(i * step)}%" stop-color="${s}"/>`))
    .join("")}</linearGradient>${draw(`url(#${id})`)}`;
}
function glow(x, y, r, color, opacity = 0.8) {
  const id = `g${++gid}`;
  return `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>${circle(x, y, r, `url(#${id})`)}`;
}
const sky = (...stops) => blend(stops, (g) => rect(-200, -200, 2000, 1400, g));

/** A mountain ridge: summed sines, cut to the bottom of the sheet. */
function ridge(y, amp, seed, fill, { from = -200, to = 1800, step = 25, peak = 0, base = 1200 } = {}) {
  const r = rng(seed);
  const a = [r(), r(), r(), r(), r()].map((v) => v * 6.28);
  let d = `M${from} ${base}`;
  for (let x = from; x <= to; x += step) {
    const t = x / 200;
    let h = Math.sin(t * 0.7 + a[0]) * 0.9 + Math.sin(t * 1.7 + a[1]) * 0.45 + Math.sin(t * 3.9 + a[2]) * 0.2 + Math.sin(t * 8.3 + a[3]) * 0.09;
    if (peak) h += peak * Math.exp(-Math.pow((x - 800) / 320, 2));
    d += `L${x} ${n(y - h * amp)}`;
  }
  return path(`${d}L${to} ${base}Z`, fill);
}

function pines(x0, x1, y, h, count, seed, fill) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < count; i++) {
    const x = x0 + (x1 - x0) * ((i + r() * 0.8) / count);
    const s = h * (0.6 + r() * 0.6);
    const w = s * 0.24;
    const yy = y + r() * 14;
    d += `M${n(x)} ${n(yy - s)}l${n(w * 0.55)} ${n(s * 0.36)}h${n(-w * 0.2)}l${n(w * 0.45)} ${n(s * 0.32)}h${n(-w * 0.25)}l${n(w * 0.5)} ${n(s * 0.36)}h${n(-w * 2.1)}l${n(w * 0.5)} ${n(-s * 0.36)}h${n(-w * 0.25)}l${n(w * 0.45)} ${n(-s * 0.32)}h${n(-w * 0.2)}z`;
  }
  return path(d, fill);
}

/** Banks of mist: overlapping soft-edged lozenges, flat like cut paper. */
function mist(y, seed, color, opacity = 0.8, spread = 60) {
  const r = rng(seed);
  return `<g fill="${color}" opacity="${opacity}">${times(11, () => {
    const w = 260 + r() * 420;
    const h = 22 + r() * 30;
    return `<rect x="${n(-300 + r() * 1900)}" y="${n(y + (r() - 0.5) * spread * 2)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}"/>`;
  })}</g>`;
}

/** A slab block with lit windows. */
function block(x, y, w, h, { cols, rows, wall, lit, dim, seed = 1, chance = 0.35, gap = 0.34, corridor = "" }) {
  const r = rng(seed);
  const cw = w / cols;
  const ch = h / rows;
  let on = "";
  let off = "";
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const d = `M${n(x + i * cw + cw * gap * 0.5)} ${n(y + j * ch + ch * 0.28)}h${n(cw * (1 - gap))}v${n(ch * 0.46)}h${n(-cw * (1 - gap))}z`;
      if (r() < chance) on += d;
      else off += d;
    }
  return `${rect(x, y, w, Math.max(h, 1200 - y), wall)}${corridor ? times(rows, (j) => rect(x, y + j * ch + ch * 0.86, w, ch * 0.09, corridor)) : ""}${path(off, dim)}${path(on, lit)}`;
}

const letter = (x, y, size, text, fill, extra = "") =>
  `<text x="${x}" y="${y}" font-family="Phudu, Impact, sans-serif" font-weight="800" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;

function plant(x, y, s, leaf, pot, dark) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${path("M0-10C-14-50-52-66-66-58C-50-40-30-18-4-6Z", leaf)}${path("M0-10C10-60 46-86 64-80C54-50 30-20 6-6Z", leaf)}${path("M0-8C-10-60-14-100 2-124C20-98 14-50 6-8Z", dark)}
    ${path("M-2-8C-30-34-70-28-82-10C-56-6-26-2 0 0Z", dark)}${path("M2-8C30-38 66-34 80-18C56-10 26-2 4 0Z", dark)}
    ${path("M-26-6H26L19 40H-19Z", pot)}</g>`;
}

const cup = (x, y, s, body, inside) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${path("M-20-26H20L16 12C15 18 10 20 0 20C-10 20-15 18-16 12Z", body)}<ellipse cx="0" cy="-26" rx="20" ry="5" fill="${inside}"/>${stroke("M19-18C34-20 34 4 16 4", body, 5)}</g>`;

/* --------------------------------------------------------------------- scenes */

function terraces({ clear = false } = {}) {
  // Contour bands stepping down the valley. Flooded paddies mirror the sky.
  const band = (i) => {
    const y = 610 + i * 36 + i * i * 2.6;
    const w = 10 + i * 3.4;
    const wave = (off) =>
      `C${100} ${n(y - 30 - i * 3 + off)} ${330} ${n(y + 34 + off)} ${560} ${n(y + 6 + off)}S${930} ${n(y - 46 - i * 2 + off)} ${1160} ${n(y + off)}S${1560} ${n(y + 38 + off)} 1800 ${n(y - 18 + off)}`;
    const greens = ["#5f9a62", "#4d8a5a", "#3f7a54", "#33694c", "#285a45", "#1f4b3d", "#183f36", "#12342f"];
    return (
      path(`M-200 ${n(y)}${wave(0)}V1300H-200Z`, greens[Math.min(i, 7)]) +
      stroke(`M-200 ${n(y + w * 0.5)}${wave(w * 0.5)}`, i % 3 === 1 ? "#ffe0a3" : "#f6a987", w * 0.52, `opacity="${n(0.95 - i * 0.05)}" stroke-dasharray="${220 + i * 60} ${46 + i * 14} ${420 + i * 40} ${80 + i * 10}" stroke-dashoffset="${i * 170}"`)
    );
  };
  const hut = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})">${path("M-46 0H46V-30H-46Z", "#5a2b2a")}${path("M-62-26L0-70L62-26Z", "#2b1c26")}${path("M-62-26L0-70L8-66L-40-26Z", "#8a4433")}${rect(-10, -22, 20, 22, "#ffd98a")}</g>`;
  return {
    inks: { band: "#0f3134", ink: "#fff1da", accent: "#ff9466", muted: "#9fc0b4" },
    focus: [800, 520],
    weather: "mist",
    layers: [
      [0, sky("#e8604c", "#f58d63", "#fbbd7c", "#fde3a7") + circle(1090, 330, 92, "#fff0c4") + circle(1090, 330, 92, "none", 'stroke="#ffd98a" stroke-width="10" opacity=".5"')],
      [0.2, ridge(470, 90, 11, "#e79a86", { peak: 0.4 }) + ridge(520, 100, 5, "#b9857f", { peak: 1.4 })],
      [0.35, mist(505, 3, "#ffe9c4", clear ? 0.4 : 0.85, 40) + ridge(575, 74, 23, "#6f7d85") + pines(-100, 1700, 600, 46, 70, 6, "#55686f") + mist(585, 8, "#ffdcb4", clear ? 0.35 : 0.8, 34)],
      [0.6, ridge(640, 46, 31, "#3f6a6a") + times(8, band)],
      [0.8, hut(1210, 742, 1.15) + hut(1312, 770, 0.8) + hut(360, 706, 0.75)],
      [1.2, path("M-200 1300V820C-90 800 60 850 180 910C300 968 380 1010 420 1300Z", "#0c2528") + pines(-160, 330, 930, 250, 7, 19, "#0a2023") + path("M1800 1300V850C1660 840 1540 890 1450 960C1390 1010 1370 1100 1360 1300Z", "#0c2528") + pines(1440, 1760, 960, 230, 6, 4, "#0a2023")],
    ],
  };
}

function pass({ clear = false } = {}) {
  const post = (x, y, s) => rect(x, y, 16 * s, 54 * s, "#f3efe0") + rect(x, y + 10 * s, 16 * s, 12 * s, "#cf4632");
  const bike = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
    ${circle(-62, 0, 33, "none", 'stroke="#1d2b30" stroke-width="10"')}${circle(66, 0, 33, "none", 'stroke="#1d2b30" stroke-width="10"')}${circle(-62, 0, 6, "#f3efe0")}${circle(66, 0, 6, "#f3efe0")}
    ${path("M-88-22C-84-48-54-58-26-56L-8-26H22L40-70L56-74L66-40C56-34 48-22 46-8H-20C-24-30-50-44-88-22Z", "#c93f2d")}${path("M-92-58C-60-74-30-72-8-60L-20-48C-44-54-70-52-92-48Z", "#1d2b30")}${stroke("M40-70L30-94M22-96L42-98M66 0L50-60", "#1d2b30", 7)}${circle(58, -70, 9, "#ffe08a")}
    ${rect(-112, -86, 46, 28, "#d6a24a", 'rx="4"')}${stroke("M-112-72H-66M-89-86V-58", "#8d6424", 3)}</g>`;
  return {
    inks: { band: "#143b3f", ink: "#f4f4e4", accent: "#ff8a5c", muted: "#9cc3bd" },
    focus: [800, 560],
    weather: "mist",
    layers: [
      [0, clear ? sky("#3f9fb0", "#8cc7bd", "#f2e4b0") : sky("#87b7b6", "#b9d3c6", "#ecead0")],
      [0.2, ridge(400, 130, 8, clear ? "#6fb0ae" : "#a7c8bd", { peak: 1.3 }) + mist(430, 12, "#eef0dc", 0.9, 60)],
      [0.35, ridge(510, 120, 17, clear ? "#3d8788" : "#7faca6", { peak: 0.5 }) + pines(-100, 1700, 560, 60, 60, 3, clear ? "#2f7274" : "#6a9b97") + mist(545, 5, "#eaeeda", 0.88, 50)],
      [0.55, ridge(640, 90, 41, "#3f7a78") + pines(-100, 1700, 680, 110, 44, 14, "#2f6667") + mist(690, 7, "#dfe8d5", 0.72, 44)],
      [1, path("M-200 1300V800C100 770 420 760 720 772C1080 786 1420 740 1800 700V1300Z", "#4b5c5c") + path("M-200 830C100 800 420 792 720 804C1080 818 1420 772 1800 732V758C1420 798 1080 846 720 832C420 820 100 828-200 860Z", "#f0c95c") + times(9, (i) => post(60 + i * 190, 742 - (i > 5 ? (i - 5) * 15 : 0) + (i < 2 ? 14 : 0), 1)) + stroke("M66 780C400 752 700 762 1010 766C1240 762 1420 734 1600 716", "#f3efe0", 7) + path("M-200 1300V930C300 900 900 930 1800 850V1300Z", "#35454a") + bike(1130, 846, 1.25)],
      [1.25, stroke("M-60 900Q-20 830-90 780M-20 910Q30 850 10 770M30 920Q90 870 100 800M1560 900Q1600 820 1540 770M1610 900Q1660 850 1680 790", "#1d3b3b", 9)],
    ],
  };
}

function guesthouse() {
  return {
    inks: { band: "#3a201f", ink: "#fff0db", accent: "#ffb45e", muted: "#d0a891" },
    focus: [830, 480],
    weather: "mist",
    layers: [
      [0, sky("#b8d2cb", "#dfe6d3", "#f3ecd2") + ridge(520, 90, 4, "#a4c4bb", { peak: 1 }) + mist(500, 9, "#f4f2df", 0.95, 80) + ridge(620, 60, 9, "#7ea9a1") + pines(400, 1300, 640, 90, 20, 5, "#6c9a94") + mist(640, 2, "#f0f0dc", 0.92, 60)],
      [0.6, path("M-300-300H1900V1300H-300ZM470 130V680H1190V130Z", "#8c4a34", 'fill-rule="evenodd"') + times(18, (i) => rect(-200 + i * 110, -200, 4, 1500, i * 110 - 200 > 440 && i * 110 - 200 < 1200 ? "none" : "#743a2a")) + path("M440 100H1220V130H440ZM440 680H1220V716H440ZM440 100H474V716H440ZM1186 100H1220V716H1186ZM816 130H844V680H816Z", "#5b2b25") + rect(410, 712, 840, 26, "#6d3529")],
      [0.75, path("M470 130C540 200 560 420 506 680H470Z", "#d65a3c") + path("M470 130C510 230 520 440 488 680H470Z", "#b04430") + path("M1190 130C1120 200 1100 420 1154 680H1190Z", "#d65a3c") + path("M1190 130C1150 230 1140 440 1172 680H1190Z", "#b04430") + stroke("M430 120H1230", "#2f1717", 12)],
      [1, stroke("M1340-100V230", "#2f1717", 6) + glow(1340, 330, 330, "#ffc46b", 0.55) + path("M1260 330C1270 260 1300 230 1340 230S1410 260 1420 330Z", "#e8a13f") + path("M1290 330C1296 280 1314 250 1340 250L1340 330Z", "#ffd07a") + circle(1340, 338, 22, "#fff3c9")],
      [1.1, path("M-200 860H1800V1300H-200Z", "#4a231f") + rect(-200, 850, 2000, 26, "#6d3529") + cup(720, 836, 1.7, "#f0e3c8", "#7a3b22") + cup(880, 840, 1.7, "#4f8a8b", "#7a3b22") + path("M1010 850C990 850 984 820 990 790C996 762 1024 750 1060 750C1096 750 1122 764 1128 790C1134 820 1126 850 1108 850Z", "#2f3a45") + stroke("M1000 780C960 770 950 800 984 812M1030 750C1036 716 1086 716 1092 750", "#2f3a45", 10) + rect(520, 836, 116, 14, "#f3ecd2", 'transform="rotate(-5 578 843)"') + rect(536, 826, 116, 12, "#e07a4d", 'transform="rotate(4 590 832)"')],
    ],
  };
}

function bedroom({ dawn = false } = {}) {
  const wall = dawn ? "#6a4f7c" : "#2a2350";
  const wall2 = dawn ? "#5a4170" : "#211b44";
  return {
    inks: { band: "#17122f", ink: "#f2ecff", accent: "#7fe0e8", muted: "#9d93c9" },
    focus: [880, 640],
    layers: [
      [0, dawn ? sky("#e98b8b", "#f6bd8c", "#fbe0a4") : sky("#141a45", "#2a2f6b", "#5a4b8a") + circle(1010, 170, 34, "#f3e6b8")],
      [0.25, block(560, 300, 210, 420, { cols: 7, rows: 12, wall: dawn ? "#b77f8f" : "#1c2252", lit: "#ffc36b", dim: dawn ? "#9c6a80" : "#161a43", seed: 4 }) + block(800, 220, 260, 500, { cols: 9, rows: 15, wall: dawn ? "#a87188" : "#181d4a", lit: "#ffc36b", dim: dawn ? "#8d5d78" : "#12163c", seed: 12, corridor: dawn ? "#c8949c" : "#262c63" }) + block(1080, 360, 180, 360, { cols: 6, rows: 10, wall: dawn ? "#b77f8f" : "#1c2252", lit: "#ffc36b", dim: dawn ? "#9c6a80" : "#161a43", seed: 21 })],
      [0.55, path("M-300-300H1900V1300H-300ZM560 90V640H1220V90Z", wall, 'fill-rule="evenodd"') + path("M540 70H1240V92H540ZM540 638H1240V668H540ZM540 70H562V668H540ZM1218 70H1240V668H1218ZM880 90H896V640H880Z", wall2) + times(9, (i) => rect(562, 200 + i * 48, 318, 5, wall2, 'opacity=".55"'))],
      [0.7, path("M520 60C600 160 612 460 560 720H440V60Z", dawn ? "#8a6592" : "#3d3473") + path("M470 60C520 200 520 480 480 720H440V60Z", dawn ? "#76547f" : "#322a63") + path("M1260 60C1190 160 1176 460 1226 720H1350V60Z", dawn ? "#8a6592" : "#3d3473") + path("M1310 60C1268 200 1266 480 1300 720H1350V60Z", dawn ? "#76547f" : "#322a63") + stroke("M420 56H1370", "#110d28", 12)],
      [1, path("M-200 760C-60 700 160 690 330 730L420 780V1300H-200Z", dawn ? "#a77f9c" : "#4b4188") + path("M-200 860C0 790 240 800 420 850V1300H-200Z", dawn ? "#8f6a8b" : "#3d3473") + stroke("M-100 850C40 800 180 800 300 830M-60 930C80 880 240 890 390 930", dawn ? "#c49db0" : "#5d53a0", 5)],
      [1.1, path("M560 850H1330V900H560Z", "#8a5a4e") + path("M560 900H1330V1300H560Z", "#6d443f") + rect(600, 930, 690, 130, "#7c4f47") + circle(945, 995, 12, "#d6a24a") + rect(560, 842, 770, 12, "#a8705c")],
      [1.15, `<g class="glow-pulse">${glow(900, 850, 260, "#7fe0e8", 0.6)}</g>` + path("M776 838L1010 838L1024 850H764Z", "#0d0a20") + path("M764 850H1024V855H764Z", "#9ff3f5") + rect(800, 832, 50, 7, "#2a2448", 'rx="3"') + glow(1180, 700, 230, dawn ? "#ffe2a0" : "#ffae52", dawn ? 0.2 : 0.35) + path("M1130 720L1158 620H1212L1240 720Z", dawn ? "#d9a08c" : "#f0a04b") + path("M1130 720L1158 620H1180L1164 720Z", "#ffd18a") + rect(1180, 720, 10, 100, "#3a2430") + path("M1150 842C1150 826 1166 820 1185 820S1220 826 1220 842Z", "#3a2430") + `<g transform="translate(676 828)">${path("M-34 10C-34-12-20-20-4-20H22C30-20 34-14 34-6V10Z", "#c8453c")}${rect(-34, 4, 68, 8, "#f0e3d0")}</g>`],
    ],
  };
}

function office({ alert = false } = {}) {
  const line = alert ? "#ff5a4e" : "#56e0b4";
  const bg = alert ? "#2b1330" : "#122445";
  const graph = (x, y, w, h, seed, c) => {
    const r = rng(seed);
    let d = `M${x} ${y + h * 0.6}`;
    for (let i = 1; i <= 14; i++) {
      const spike = alert && i > 8 ? -h * 0.45 * r() : 0;
      d += `L${n(x + (w * i) / 14)} ${n(y + h * (0.62 - r() * 0.28) + spike)}`;
    }
    return stroke(d, c, 5) + path(`${d}V${y + h}H${x}Z`, c, 'opacity=".16"');
  };
  const screen = (x, y, w, h, seed, c = line) => rect(x - 10, y - 10, w + 20, h + 20, "#070b1c", 'rx="8"') + rect(x, y, w, h, alert ? "#3a1433" : "#17315c") + times(3, (i) => rect(x, y + (h * (i + 1)) / 4, w, 2, alert ? "#5a2146" : "#23477c")) + graph(x + 10, y + 14, w - 20, h - 24, seed, c);
  return {
    inks: alert ? { band: "#26091f", ink: "#ffece6", accent: "#ff7a66", muted: "#cf93a4" } : { band: "#0b1835", ink: "#e9f3ff", accent: "#5fe3ba", muted: "#8fa8d0" },
    focus: [820, 440],
    layers: [
      [0, alert ? sky("#190a24", "#3c1638", "#7a2b42") : sky("#0c1738", "#1f3a6b", "#4a6b9a")],
      [0.2, block(60, 330, 200, 500, { cols: 8, rows: 16, wall: "#152a52", lit: "#ffd27a", dim: "#0f2145", seed: 3 }) + block(300, 210, 170, 600, { cols: 6, rows: 20, wall: "#11244a", lit: "#8fe3ff", dim: "#0c1c3d", seed: 9, chance: 0.25 }) + block(520, 380, 240, 450, { cols: 9, rows: 14, wall: "#152a52", lit: "#ffd27a", dim: "#0f2145", seed: 14 }) + block(1130, 290, 190, 540, { cols: 7, rows: 18, wall: "#11244a", lit: "#ffd27a", dim: "#0c1c3d", seed: 22 }) + block(1350, 200, 200, 620, { cols: 7, rows: 20, wall: "#152a52", lit: "#8fe3ff", dim: "#0f2145", seed: 33, chance: 0.22 })],
      [0.45, times(9, (i) => rect(-120 + i * 230, -200, 12, 1000, bg)) + rect(-200, 150, 2000, 12, bg) + rect(-200, 640, 2000, 500, bg) + rect(-200, -200, 2000, 250, bg) + times(5, (i) => rect(120 + i * 330, 20, 200, 16, alert ? "#ff9a8a" : "#dff3ff", 'rx="8" opacity=".9"'))],
      [0.75, screen(560, 230, 250, 160, 5) + screen(840, 230, 250, 160, 8, alert ? "#ffc15e" : "#7fc4ff") + screen(560, 420, 250, 160, 2, alert ? "#ffc15e" : "#ffd27a") + screen(840, 420, 250, 160, 12) + (alert ? `<g class="glow-pulse">${glow(825, 400, 480, "#ff4a44", 0.3)}</g>` : glow(825, 400, 460, "#56e0b4", 0.14)) + (alert ? rect(1140, 250, 250, 120, "#070b1c", 'rx="8"') + rect(1150, 260, 230, 100, "#4a1230") + letter(1265, 336, 74, "SEV-1", "#ff7a66", 'text-anchor="middle"') : "")],
      [1, path("M180 760H1470L1560 830H90Z", alert ? "#5a2440" : "#27477a") + path("M90 830H1560V862H90Z", alert ? "#3d162f" : "#1a335e") + path("M430 690H640L660 752H410Z", "#0a1024") + rect(400, 750, 270, 10, "#46618f") + path("M1010 700H1200L1220 756H990Z", "#0a1024") + rect(980, 754, 250, 10, "#46618f") + cup(770, 740, 1.1, "#f0f4ff", "#4b2c20") + rect(840, 736, 80, 8, "#f4efe0", 'transform="rotate(-6 880 740)"') + stroke("M860 730L920 722", "#e0413a", 6)],
      [1.2, path("M250 1300V900C250 850 280 830 330 830H470C520 830 550 850 550 900V1300Z", "#0a1226") + path("M1080 1300V900C1080 850 1110 830 1160 830H1300C1350 830 1380 850 1380 900V1300Z", "#0a1226")],
    ],
  };
}

function preschool({ evening = false } = {}) {
  const wall = evening ? "#e8916a" : "#fbd27c";
  const wall2 = evening ? "#c96f58" : "#f0b657";
  const shoeInks = ["#d94f3d", "#2f7f86", "#f4efe0", "#4c6fae", "#e98aa0", "#5a8f56"];
  const shoe = (x, y, c) => path(`M${x} ${y}h34c3-10-8-14-16-16l-8-10h-10z`, c) + rect(x - 1, y - 2, 36, 5, "#fff6e4");
  const planet = (x, y, r, c, c2, ring) => stroke(`M${x} -100V${y - r}`, evening ? "#8f4a42" : "#c98a3a", 3) + circle(x, y, r, c) + path(`M${x - r} ${y}A${r} ${r} 0 0 0 ${x + r} ${y}C${x + r * 0.4} ${y + r * 0.35} ${x - r * 0.4} ${y + r * 0.35} ${x - r} ${y}Z`, c2) + (ring ? `<ellipse cx="${x}" cy="${y}" rx="${r * 1.7}" ry="${r * 0.42}" fill="none" stroke="${ring}" stroke-width="9" transform="rotate(-16 ${x} ${y})"/>` : "");
  return {
    inks: { band: "#4a2027", ink: "#fff2dc", accent: "#ffc65c", muted: "#dba595" },
    focus: [800, 470],
    weather: "motes",
    layers: [
      [0, rect(-200, -200, 2000, 1500, wall) + rect(-200, 520, 2000, 160, wall2) + rect(-200, 512, 2000, 10, "#fff2dc")],
      [0.3, rect(560, 160, 480, 520, evening ? "#7a3d49" : "#f7e6b8") + blend(evening ? ["#f2705a", "#fbb86a"] : ["#8fd0d0", "#dcefd2"], (g) => rect(580, 180, 440, 500, g)) + (evening ? circle(800, 420, 60, "#ffe6a0") : circle(900, 270, 40, "#fff6d0")) + ridge(560, 30, 6, evening ? "#a8495a" : "#6fae7c", { from: 580, to: 1020, step: 20, base: 680 }) + block(610, 400, 100, 280, { cols: 4, rows: 8, wall: evening ? "#8e3d52" : "#b9d8c4", lit: "#ffd98a", dim: evening ? "#7a3148" : "#a4c8b4", seed: 5 }) + rect(792, 180, 16, 500, evening ? "#7a3d49" : "#f7e6b8") + rect(580, 330, 440, 12, evening ? "#7a3d49" : "#f7e6b8")],
      [0.5, times(6, (i) => { const x = 1120 + (i % 3) * 130; const y = 190 + Math.floor(i / 3) * 140; return rect(x, y, 104, 112, ["#fff6e4", "#cfe5df", "#ffe0d0"][i % 3], `transform="rotate(${[-3, 2, -1, 3, -2, 1][i]} ${x + 52} ${y + 56})"`) + [circle(x + 52, y + 52, 26, "#e98a4a"), path(`M${x + 52} ${y + 80}c-44-30-26-60 0-40c26-20 44 10 0 40z`, "#d94f3d"), stroke(`M${x + 24} ${y + 76}l18-40l16 30l22-44`, "#2f7f86", 7), path(`M${x + 24} ${y + 84}v-30l28-24l28 24v30z`, "#4c6fae"), circle(x + 40, y + 50, 14, "#5a8f56") + circle(x + 66, y + 62, 18, "#f0b657"), stroke(`M${x + 22} ${y + 40}q15-20 30 0t30 0M${x + 22} ${y + 66}q15-20 30 0t30 0`, "#a4607a", 7)][i]; }) + times(5, (i) => rect(110 + i * 84, 250, 66, 82, ["#d94f3d", "#f4efe0", "#2f7f86", "#e98aa0", "#4c6fae"][i], 'rx="5"') + letter(143 + i * 84, 312, 54, "ABCDE"[i], i === 1 ? "#d94f3d" : "#fff6e4", 'text-anchor="middle"'))],
      [0.8, planet(420, 190, 54, "#e07a4d", "#c25a38", "#fff2dc") + planet(250, 110, 32, "#4c8f9a", "#357480") + planet(1130, 80, 40, "#d6607a", "#b44862") + planet(700, 90, 26, "#f4efe0", "#d8cdb8")],
      [1, rect(-200, 680, 2000, 30, "#a5533c") + rect(-200, 710, 2000, 150, "#c96a48") + times(20, (i) => rect(-180 + i * 100, 722, 88, 60, "#7a3530") + shoe(-168 + i * 100, 778, shoeInks[i % 6]) + shoe(-134 + i * 100, 780, shoeInks[i % 6])) + times(20, (i) => rect(-180 + i * 100, 794, 88, 54, "#7a3530") + (i % 4 === 1 ? "" : shoe(-166 + i * 100, 844, shoeInks[(i * 5 + 2) % 6]) + shoe(-132 + i * 100, 846, shoeInks[(i * 5 + 2) % 6]))) + rect(-200, 852, 2000, 500, evening ? "#a8584a" : "#dd9a5c")],
    ],
  };
}

function hawker() {
  const stall = (x, w, sign, text, awn) =>
    rect(x, 330, w, 330, "#0e4a4c") + rect(x + 14, 420, w - 28, 170, "#fff3c4") + glow(x + w / 2, 500, 150, "#fff3c4", 0.35) + rect(x, 340, w, 74, sign) + letter(x + w / 2, 394, 48, text, "#fff6dc", 'text-anchor="middle"') + times(5, (i) => rect(x + 26 + i * ((w - 52) / 5), 430, 22, 34, ["#d64530", "#f0b23c", "#fff"][i % 3], 'opacity=".9"') + stroke(`M${x + 37 + i * ((w - 52) / 5)} 420v10`, "#0e4a4c", 3)) + path(`M${x + w * 0.5} 520c-26 0-34 20-34 70h68c0-50-8-70-34-70z`, "#a9553f") + circle(x + w * 0.5, 502, 20, "#7c3a2c") + rect(x, 590, w, 70, awn) + rect(x, 588, w, 8, "#fff6dc");
  const fan = (x, y) => stroke(`M${x} -100V${y}`, "#0c3b3e", 8) + `<ellipse cx="${x}" cy="${y + 6}" rx="150" ry="13" fill="#0c3b3e" opacity=".85"/>` + circle(x, y + 6, 20, "#0c3b3e");
  const stool = (x, y, c) => rect(x - 34, y, 68, 14, c, 'rx="7"') + path(`M${x - 24} ${y + 14}h48l-6 110h-36z`, c, 'opacity=".85"');
  return {
    inks: { band: "#0b3336", ink: "#fdf6dc", accent: "#ffcf4d", muted: "#8fc4bb" },
    focus: [800, 520],
    layers: [
      [0, rect(-200, -200, 2000, 1500, "#1a7a78") + rect(-200, 180, 2000, 60, "#12605f")],
      [0.3, stall(-80, 300, "#c7392c", "LAKSA", "#d9d2bd") + stall(250, 320, "#e08a22", "TEH TARIK", "#d9d2bd") + stall(600, 330, "#1f5fa0", "NASI PADANG", "#d9d2bd") + stall(960, 300, "#c7392c", "SATAY", "#d9d2bd") + stall(1290, 380, "#3b8a4c", "SUP TULANG", "#d9d2bd")],
      [0.6, rect(-200, 60, 2000, 26, "#0c3b3e") + times(6, (i) => rect(40 + i * 290, 100, 190, 14, "#f7ffe8", 'rx="7"') + glow(135 + i * 290, 110, 170, "#eaffdf", 0.28)) + fan(420, 170) + fan(1180, 170) + rect(520, -100, 34, 860, "#e7dfc8") + rect(520, -100, 12, 860, "#c9bfa4") + rect(1240, -100, 34, 860, "#e7dfc8") + rect(1240, -100, 12, 860, "#c9bfa4")],
      [0.85, rect(-200, 700, 2000, 600, "#c98f62") + times(14, (i) => rect(-200 + i * 150, 700, 4, 600, "#b57b50")) + times(4, (i) => rect(-200, 720 + i * 70, 2000, 4, "#b57b50"))],
      [1, stool(330, 760, "#d64530") + stool(560, 790, "#d64530") + stool(1100, 790, "#f0b23c") + stool(1310, 760, "#f0b23c") + `<ellipse cx="820" cy="770" rx="250" ry="38" fill="#f4eedb"/><ellipse cx="820" cy="764" rx="250" ry="38" fill="#fffaf0"/>` + rect(806, 800, 28, 300, "#8d9a94") + cup(730, 752, 0.9, "#f3d9b0", "#b5693a") + cup(900, 748, 0.9, "#f3d9b0", "#5a2c1c") + `<ellipse cx="815" cy="768" rx="62" ry="14" fill="#2f7f86"/><ellipse cx="815" cy="763" rx="50" ry="9" fill="#e07a3a"/>`],
    ],
  };
}

function kitchen({ night = true } = {}) {
  return {
    inks: { band: "#33201a", ink: "#fff1dc", accent: "#ff9d57", muted: "#cda78c" },
    focus: [800, 480],
    weather: "",
    layers: [
      [0, night ? sky("#1d2748", "#3a4a78", "#7a6f9a") : sky("#8fc9cf", "#e6ecd0") + block(700, 300, 210, 420, { cols: 7, rows: 12, wall: night ? "#1a2550" : "#c8dcd0", lit: "#ffcf7a", dim: night ? "#131c41" : "#aecabd", seed: 7 })],
      [0.2, block(560, 260, 160, 420, { cols: 5, rows: 12, wall: night ? "#1a2550" : "#c8dcd0", lit: "#ffcf7a", dim: night ? "#131c41" : "#aecabd", seed: 2 }) + block(880, 210, 230, 480, { cols: 8, rows: 13, wall: night ? "#16204a" : "#b9d2c6", lit: "#ffcf7a", dim: night ? "#10183b" : "#a1bfb1", seed: 18, corridor: night ? "#26326a" : "#d8e6d8" })],
      [0.5, path("M-300-300H1900V1300H-300ZM540 170V560H1080V170Z", "#c9683c", 'fill-rule="evenodd"') + rect(-300, 560, 2200, 200, "#f0d9b4") + times(23, (i) => rect(-260 + i * 90, 560, 4, 200, "#d9ba8c")) + times(3, (i) => rect(-300, 610 + i * 50, 2200, 4, "#d9ba8c")) + path("M520 150H1100V172H520ZM520 556H1100V582H520ZM520 150H542V580H520ZM1078 150H1100V580H1078ZM800 170H816V560H800Z", "#7c3a24")],
      [0.7, rect(120, 250, 320, 16, "#7c3a24") + rect(120, 390, 320, 16, "#7c3a24") + times(5, (i) => rect(140 + i * 58, 250 - [70, 92, 60, 84, 72][i], 40, [70, 92, 60, 84, 72][i], ["#f0d9b4", "#4f7d6a", "#e8a13f", "#8d3b2c", "#f0d9b4"][i], 'rx="6"')) + times(4, (i) => circle(172 + i * 74, 360, 28, ["#3d6d8a", "#f4ead4", "#3d6d8a", "#f4ead4"][i]) + circle(172 + i * 74, 360, 17, ["#588aa6", "#e0cfae", "#588aa6", "#e0cfae"][i])) + plant(1200, 548, 1.05, "#5a8a4c", "#e9e0c8", "#33613f") + plant(990, 552, 0.62, "#6d9a56", "#d6a24a", "#3f6f48") + rect(1140, 300, 260, 14, "#7c3a24") + rect(1300, 180, 74, 120, "#f4ead4", 'rx="4"') + circle(1337, 232, 20, "#e07a3a") + rect(1160, 220, 60, 80, "#4f7d6a", 'rx="4"')],
      [0.9, stroke("M790-200V120", "#3a1c14", 6) + glow(790, 190, 420, "#ffce7a", 0.42) + path("M690 190C700 130 740 112 790 112S880 130 890 190Z", "#e9e0c8") + path("M690 190C700 130 740 112 790 112L770 190Z", "#fff6dc") + `<ellipse cx="790" cy="190" rx="100" ry="9" fill="#fff3c0"/>`],
      [1.1, rect(-200, 760, 2000, 30, "#8a4a2c") + rect(-200, 790, 2000, 600, "#6d3722") + cup(690, 742, 1.5, "#4f7d6a", "#d08a4a") + cup(850, 742, 1.5, "#e8a13f", "#7a4a2a") + path("M960 760C940 720 980 700 1040 700S1140 720 1120 760Z", "#3d6d8a") + path("M960 760C946 730 962 712 994 705C978 724 978 744 984 760Z", "#588aa6") + `<g transform="translate(500 752)">${circle(0, 0, 15, "none", 'stroke="#d6a24a" stroke-width="7"')}${path("M12-4H70V4H64V14H56V4H48V12H40V4H12Z", "#d6a24a")}</g>`],
    ],
  };
}

function hospital() {
  return {
    inks: { band: "#0f3040", ink: "#e8fbf6", accent: "#7be0c4", muted: "#8fb9c0" },
    focus: [800, 470],
    layers: [
      [0, rect(-200, -200, 2000, 1500, "#8fc7c0")],
      [0.2, path("M620 330H980V640H620Z", "#e9f7ea") + rect(660, 370, 130, 270, "#4f8f96") + rect(810, 370, 130, 270, "#4f8f96") + rect(686, 400, 78, 90, "#bfe6dc") + rect(836, 400, 78, 90, "#bfe6dc") + rect(620, 330, 360, 16, "#2c6470") + letter(800, 312, 40, "WARD 7", "#1d4a58", 'text-anchor="middle"')],
      [0.45, path("M-200-200L620 330V640L-200 1010Z", "#6fb0ae") + path("M1800-200L980 330V640L1800 1010Z", "#5fa1a3") + path("M-200-200H1800L980 330H620Z", "#d6efe2") + path("M-200 1010L620 640H980L1800 1010V1300H-200Z", "#b6dbd0") + path("M620 640H980L1230 1300H370Z", "#d6efe2") + path("M-200 560L620 496V510L-200 600Z", "#2c6470") + path("M1800 560L980 496V510L1800 600Z", "#2c6470") + times(3, (i) => { const s = [1, 0.62, 0.36][i]; const y = [10, 150, 244][i]; return path(`M${800 - 170 * s} ${y}H${800 + 170 * s}L${800 + 140 * s} ${y + 34 * s}H${800 - 140 * s}Z`, "#fffff2"); })],
      [0.7, path("M60 190L270 270V772L60 868Z", "#3d7f88") + path("M90 270L160 292V470L90 460Z", "#d9f5e6") + path("M350 300L460 342V690L350 742Z", "#3d7f88") + path("M1540 190L1330 270V772L1540 868Z", "#347680") + path("M1510 270L1440 292V470L1510 460Z", "#ffe7a6") + glow(1475, 380, 170, "#ffe7a6", 0.5) + path("M1250 300L1140 342V690L1250 742Z", "#347680")],
      [1, rect(1190, 700, 300, 26, "#e0563f", 'rx="10"') + path("M1200 726H1480V750H1200Z", "#b53f2e") + stroke("M1224 750V860M1456 750V860", "#22505c", 10) + rect(130, 660, 200, 260, "#f4f8ea") + rect(130, 660, 200, 16, "#2c6470") + rect(150, 700, 160, 60, "#cfe6da") + rect(150, 780, 160, 60, "#cfe6da") + rect(214, 724, 32, 8, "#2c6470") + rect(214, 804, 32, 8, "#2c6470") + circle(230, 606, 34, "#ffb35c") + path("M202 588C214 574 240 568 256 584C240 580 216 584 202 588Z", "#ffd89a") + stroke("M176 622C196 640 268 612 286 590", "#e0563f", 9) + stroke("M230 640V662", "#2c6470", 5)],
    ],
  };
}

function haram() {
  // The outer marble courtyard at night. The view faces the arcades and the
  // minarets; the Kaaba itself is deliberately left out of frame.
  const arch = (x, w, h, y, c) => path(`M${x} ${y}V${y - h * 0.58}C${x} ${y - h * 0.86} ${x + w * 0.24} ${y - h * 0.9} ${x + w / 2} ${y - h}C${x + w * 0.76} ${y - h * 0.9} ${x + w} ${y - h * 0.86} ${x + w} ${y - h * 0.58}V${y}Z`, c);
  const minaret = (x, s, y) => `<g transform="translate(${x} ${y}) scale(${s})">${path("M-26 0V-250H26V0Z", "#e9d5b0")}${path("M8 0V-250H26V0Z", "#c0a586")}${path("M-36-250H36V-268H-36Z", "#fff0cc")}${path("M-20-268V-400H20V-268Z", "#e9d5b0")}${path("M6-268V-400H20V-268Z", "#c0a586")}${path("M-30-400H30V-414H-30Z", "#fff0cc")}${path("M-13-414V-480H13V-414Z", "#e9d5b0")}${path("M-16-480C-16-506 0-516 0-540C0-516 16-506 16-480Z", "#6fd0a8")}${stroke("M0-540V-566", "#ffe9b0", 4)}${path("M-7-578a10 10 0 1 0 14 0a8 8 0 1 1-14 0z", "#ffe9b0")}${glow(0, -400, 120, "#bff5d6", 0.35)}</g>`;
  return {
    inks: { band: "#121a3d", ink: "#fff6e2", accent: "#ffd98a", muted: "#a7b0d8" },
    focus: [800, 470],
    layers: [
      [0, sky("#0b1030", "#1b2558", "#3f4688", "#8a7aa8") + times(60, (i) => { const r = rng(i + 40); return circle(r() * 1700 - 50, r() * 380, 1 + r() * 2.2, "#fff4d6", `opacity="${n(0.3 + r() * 0.7)}"`); })],
      [0.2, minaret(380, 0.92, 560) + minaret(1230, 0.92, 560) + minaret(640, 0.62, 540) + minaret(975, 0.62, 540)],
      [0.4, rect(-200, 470, 2000, 260, "#d9c3a4") + rect(-200, 452, 2000, 22, "#fff0cc") + times(22, (i) => rect(-190 + i * 92, 434, 40, 20, "#e9d5b0")) + times(20, (i) => arch(-180 + i * 100, 78, 200, 712, "#5a4b7c") + arch(-168 + i * 100, 54, 164, 712, "#ffd98a")) + glow(800, 640, 560, "#ffe3a0", 0.4) + rect(-200, 706, 2000, 12, "#fff0cc")],
      [0.7, blend(["#e9dfd8", "#c9c1d4", "#8f8ab4"], (g) => rect(-200, 716, 2000, 600, g)) + times(6, (i) => rect(-200, 740 + i * i * 9 + i * 14, 2000, 3, "#fffaf0", 'opacity=".7"')) + times(13, (i) => stroke(`M${800 + (i - 6) * 90} 718L${800 + (i - 6) * 330} 1200`, "#fffaf0", 3, 'opacity=".5"')) + times(13, (i) => rect(740 + (i - 6) * 118 - 6, 722, 54, 170, "#ffe3a0", 'opacity=".22" rx="26"'))],
      [0.85, times(26, (i) => { const r = rng(i + 7); const x = r() * 1700 - 50; const y = 726 + r() * 26; const s = 0.7 + r() * 0.5; const c = r() > 0.55 ? "#fffaf0" : r() > 0.5 ? "#4b4478" : "#2e2a5a"; return path(`M${n(x)} ${n(y)}c${n(-9 * s)} ${n(-40 * s)} ${n(-4 * s)} ${n(-52 * s)} 0 ${n(-54 * s)}c${n(4 * s)} ${n(2 * s)} ${n(12 * s)} ${n(12 * s)} ${n(9 * s)} ${n(54 * s)}z`, c) + circle(x + 1 * s, y - 60 * s, 7 * s, c === "#fffaf0" ? "#a87256" : c); })],
    ],
  };
}

function corridor({ night = false } = {}) {
  const gate = (x, y, w, h, c) => stroke(times(7, (i) => `M${n(x + (w * i) / 6)} ${y}V${y + h}`) + `M${x} ${y + h * 0.3}H${x + w}M${x} ${y + h * 0.62}H${x + w}`, c, 5) + times(3, (i) => stroke(`M${n(x + w * (0.17 + i * 0.33))} ${y + h * 0.46}m-14 0a14 14 0 1 0 28 0a14 14 0 1 0-28 0`, c, 4));
  return {
    inks: night ? { band: "#1d1838", ink: "#f8eeff", accent: "#ffb066", muted: "#a99ccc" } : { band: "#4b1f33", ink: "#fff0e2", accent: "#ffb45e", muted: "#dba2a6" },
    focus: [800, 480],
    layers: [
      [0, night ? sky("#131437", "#332b63", "#775184") : sky("#d6577a", "#f28a6c", "#fbc77a", "#fde6ab")],
      [0.2, (night ? "" : circle(420, 420, 70, "#fff1c2")) + block(-60, 340, 240, 460, { cols: 8, rows: 13, wall: night ? "#1f1d4c" : "#b04a6b", lit: "#ffd78a", dim: night ? "#17153d" : "#94395d", seed: 8, chance: night ? 0.4 : 0.2 }) + block(220, 260, 200, 520, { cols: 7, rows: 15, wall: night ? "#26235a" : "#c4596e", lit: "#ffd78a", dim: night ? "#1c1a49" : "#a74565", seed: 3, chance: night ? 0.4 : 0.2, corridor: night ? "#393370" : "#df8078" }) + block(470, 380, 170, 420, { cols: 6, rows: 11, wall: night ? "#1f1d4c" : "#b04a6b", lit: "#ffd78a", dim: night ? "#17153d" : "#94395d", seed: 28, chance: night ? 0.4 : 0.2 })],
      [0.5, path("M-200 640L640 560V590L-200 700Z", "#f4dcc0") + path("M-200 700L640 590V720L-200 900Z", night ? "#6b5c93" : "#e9a884") + times(9, (i) => rect(-150 + i * 95, 640, 5, 200, night ? "#574a80" : "#d48e70")) + rect(626, -200, 30, 1000, night ? "#584b82" : "#d98d72")],
      [0.7, path("M656-200H1800V1000L656 720Z", night ? "#4c4078" : "#f3bd8c") + path("M656-200H1800V60L656 210Z", night ? "#3b3162" : "#d98d72") + rect(1230, -20, 30, 12, "#fff") + `<rect x="900" y="110" width="150" height="16" rx="8" fill="#fffbe0"/>` + glow(975, 130, 240, "#fff3c0", night ? 0.5 : 0.25)],
      [0.85, path("M790 290H1010V812L790 756Z", night ? "#2f7a78" : "#2f8a86") + path("M806 306H994V796L806 750Z", night ? "#205c60" : "#23716f") + gate(816, 316, 168, 436, "#f4dcc0") + letter(900, 278, 30, "08-114", night ? "#f4dcc0" : "#7a2f3c", 'text-anchor="middle"') + path("M1120 280H1400V900L1120 832Z", night ? "#6d5f98" : "#fbe0b4") + times(5, (i) => rect(1130, 300 + i * 100, 260, 10, night ? "#4c4078" : "#e0a878")) + glow(1260, 480, 240, "#ffd78a", 0.45)],
      [1, path("M-200 1300V930L640 720H656L1800 1000V1300Z", night ? "#5c4d80" : "#c9745f") + path("M640 720H656L1800 1000V1026L650 742L-200 950V930Z", night ? "#7c6ba2" : "#e59a78") + plant(708, 760, 0.86, "#4f9a62", "#c8453c", "#2f6f52") + plant(1080, 850, 1.1, "#5aa568", "#3f6fa0", "#2f6f52") + plant(1470, 930, 1.35, "#4f9a62", "#e8a13f", "#2a644c") + path("M830 790h44c2-12-12-14-20-18l-8-10h-14zM882 802h44c2-12-12-14-20-18l-8-10h-14z", "#2b2036") + stroke("M-120 520C60 490 340 470 600 470", night ? "#a99ccc" : "#7a2f3c", 4) + [["#fff0e2", -40, 60, 96], ["#3f8a8a", 70, 54, 84], ["#f0b23c", 180, 62, 90], ["#fff0e2", 300, 44, 70], ["#c8453c", 390, 50, 78]].map(([c, x, w, h]) => path(`M${x} ${506 - x * 0.05}h${w}v${h}h${-w}z`, c)).join("")],
    ],
  };
}

function gala() {
  const lamp = (x, y, s) => stroke(`M${x} -200V${y}`, "#f0c25d", 3) + glow(x, y + 20, 150 * s, "#ffdf94", 0.45) + times(3, (i) => path(`M${x - (70 - i * 18) * s} ${y + i * 26 * s}h${(140 - i * 36) * s}l${-10 * s} ${20 * s}h${-(120 - i * 36) * s}z`, ["#ffe7ae", "#f8cf7c", "#e8a94c"][i]));
  const table = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${path("M-150 0C-150 40-160 120-170 200H170C160 120 150 40 150 0Z", "#f6e3cf")}${path("M40 0C60 60 70 130 74 200H170C160 120 150 40 150 0Z", "#dcb9a8")}<ellipse cx="0" cy="0" rx="150" ry="26" fill="#fff6ea"/>${path("M-10-60C-34-70-40-40-20-34C-40-30-30-8-10-16V-2H10V-16C30-8 40-30 20-34C40-40 34-70 10-60C6-78-6-78-10-60Z", "#e0607a")}${rect(-72, -34, 10, 32, "#ffdf94")}${rect(60, -30, 10, 28, "#ffdf94")}</g>`;
  return {
    inks: { band: "#3d0f24", ink: "#ffeede", accent: "#ffc65c", muted: "#d79aa6" },
    focus: [800, 430],
    weather: "motes",
    layers: [
      [0, sky("#5c1530", "#84203c", "#a83244")],
      [0.3, times(16, (i) => path(`M${-200 + i * 128}-200h64c10 300 10 600 0 900h-64c10-300 10-600 0-900z`, "#731a36")) + path("M360 200H1240V600H360Z", "#2a0c22") + path("M380 220H1220V580H380Z", "#f8e6cf") + letter(800, 352, 118, "MERCY", "#a02440", 'text-anchor="middle"') + letter(800, 462, 118, "NIGHT", "#a02440", 'text-anchor="middle"') + rect(560, 496, 480, 5, "#e8a94c") + letter(840, 548, 36, "Ward 7 family fund", "#6d1a34", 'text-anchor="middle" style="font-weight:600"')],
      [0.55, path("M260 600H1340L1400 676H200Z", "#c1713f") + rect(200, 676, 1200, 60, "#8a3f2e") + path("M462 612L444 486C476 474 520 474 552 486L534 612Z", "#2a0c22") + path("M444 486C476 474 520 474 552 486L550 500C518 488 478 488 446 500Z", "#c1713f") + rect(495, 436, 6, 48, "#2a0c22") + circle(498, 432, 10, "#ffdf94") + path("M360 180C310 340 300 480 330 600H200V180Z", "#c4364a") + path("M1240 180C1290 340 1300 480 1270 600H1400V180Z", "#c4364a") + path("M260 180C250 340 240 480 250 600H200V180Z", "#96233c") + path("M1340 180C1350 340 1360 480 1350 600H1400V180Z", "#96233c")],
      [0.75, lamp(520, 60, 1) + lamp(1080, 60, 1) + lamp(150, 110, 1.2) + lamp(1450, 110, 1.2) + stroke("M-100 60C200 170 420 170 800 80S1400 170 1700 60", "#f0c25d", 3) + times(22, (i) => circle(-60 + i * 78, 96 + Math.sin(i * 0.9) * 34 + 14, 7, "#fff1c2"))],
      [1, rect(-200, 736, 2000, 600, "#6d1a34") + path("M640 736H960L1160 1300H440Z", "#a02c44") + table(330, 800, 1) + table(1280, 800, 1) + table(20, 860, 1.25) + table(1610, 860, 1.25)],
    ],
  };
}

function airport({ dawn = false } = {}) {
  const plane = `<g transform="translate(980 560) scale(1.5)">${path("M-330 6C-340-14-300-30-250-32H190C240-32 276-16 296 2C280 18 240 26 190 26H-250C-290 26-322 20-330 6Z", "#fbf7f2")}${path("M-330 6C-322 20-290 26-250 26H190C240 26 280 18 296 2C240 10-200 14-330 6Z", "#c8bfd8")}${path("M170-32L236-130H280L262-32Z", "#ff8a5c")}${path("M-40 10L90 78H140L60 6Z", "#a89cc4")}${path("M210-6L268-26H296L262 0Z", "#a89cc4")}${times(20, (i) => circle(-232 + i * 20, -12, 4, "#41386c"))}${path("M-300-14C-290-24-276-28-262-28L-268-12Z", "#41386c")}${path("M-30 40h56c10 0 14 8 14 14s-6 14-16 14h-54z", "#e9e2f2")}${stroke("M-200 26V56M60 26V62", "#6a5c94", 6)}${circle(-200, 60, 9, "#2a2148")}${circle(52, 66, 10, "#2a2148")}${circle(70, 66, 10, "#2a2148")}</g>`;
  return {
    inks: { band: "#241d49", ink: "#f8f0ff", accent: "#ff9d73", muted: "#aea2d6" },
    focus: [800, 470],
    layers: [
      [0, dawn ? sky("#7a8fd0", "#f0a6a8", "#fdd9a0") : sky("#2f2a6b", "#6a4f9a", "#d9708a", "#fbab7c")],
      [0.25, path("M330 640V330H350V640Z", "#4a3d7c") + path("M290 330H390L376 270H304Z", "#4a3d7c") + rect(300, 286, 80, 26, "#ffd78a") + stroke("M340 270V210", "#4a3d7c", 5) + circle(340, 206, 6, "#ff5a4e", 'class="glow-pulse"') + ridge(630, 14, 5, "#54458a") + rect(-200, 636, 2000, 300, "#7a68a8") + times(24, (i) => rect(-180 + i * 84, 700, 40, 6, "#ffe9b0")) + times(12, (i) => circle(-160 + i * 160, 660, 5, "#7be0c4"))],
      [0.45, plane],
      [0.8, times(8, (i) => rect(-140 + i * 262, -200, 16, 1000, "#1f1942")) + rect(-200, 210, 2000, 12, "#1f1942") + rect(-200, 790, 2000, 30, "#1f1942") + rect(-200, -200, 2000, 280, "#2a2353") + times(9, (i) => path(`M${-160 + i * 220}-60l150 0l-30 120h-90z`, "#3a3168")) + path("M418 96H626V176H418Z", "#0d0a22") + letter(522, 152, 42, "GATE B7", "#ffd23f", 'text-anchor="middle"')],
      [1, rect(-200, 820, 2000, 500, "#4a3f7a") + path("M-200 820H1800V850H-200Z", "#6a5c9c") + times(6, (i) => path(`M${40 + i * 270} 850l-60 400h90l40-400z`, "#574b8a", 'opacity=".6"'))],
      [1.1, times(2, (g) => times(3, (i) => path(`M${(g ? 1130 : 200) + i * 112} 840c-4-60 0-90 12-96h70c12 6 16 36 12 96z`, "#1f1942"))) + rect(180, 836, 360, 16, "#1f1942") + rect(1110, 836, 360, 16, "#1f1942")],
    ],
  };
}

function waterfront({ dawn = false } = {}) {
  const ship = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})">${path("M-90 0L-76 26H70L92 0Z", c)}${rect(-70, -22, 34, 22, c)}${rect(-62, -38, 16, 18, c)}${times(4, (i) => rect(-24 + i * 24, -14, 20, 14, c))}${circle(-54, -14, 3.5, "#ffe08a")}${circle(80, -8, 3.500, "#ff7a5e")}${circle(-54, -44, 3, "#fff")}</g>`;
  const sea = dawn ? ["#f3b48c", "#c98a9a", "#6d6a94"] : ["#2b4a80", "#1a3064", "#0e1c44"];
  const tree = dawn ? "#3a2c50" : "#070d26";
  return {
    inks: dawn ? { band: "#3a2347", ink: "#fff1e4", accent: "#ff9d73", muted: "#cfa3b8" } : { band: "#0b1433", ink: "#eaf1ff", accent: "#ffc46b", muted: "#8ea3d4" },
    focus: [820, 520],
    layers: [
      [0, dawn ? sky("#6d7fc0", "#e98ba0", "#fcb87c", "#fee3a4") + circle(860, 566, 74, "#fff3c8") : sky("#0a1236", "#1a2a60", "#3a4c88", "#7a6a9c") + circle(1060, 210, 46, "#f7eccb") + circle(1042, 200, 42, "#14205a", 'opacity=".96"')],
      [0.2, blend(sea, (g) => rect(-200, 566, 2000, 700, g)) + ship(300, 560, 0.62, dawn ? "#7a5c86" : "#101b48") + ship(560, 562, 0.46, dawn ? "#8f6c8e" : "#17235a") + ship(1010, 560, 0.7, dawn ? "#7a5c86" : "#101b48") + ship(1290, 562, 0.5, dawn ? "#8f6c8e" : "#17235a") + ship(790, 562, 0.36, dawn ? "#a8809a" : "#1d2b68") + ship(1500, 561, 0.58, dawn ? "#7a5c86" : "#101b48")],
      [0.4, times(34, (i) => { const r = rng(i + 90); const y = 584 + Math.pow(r(), 1.6) * 250; const w = 30 + (y - 570) * 0.5; const x = r() * 1700 - 60; const near = Math.abs(x - 860) < 180; return rect(x, y, w, 3 + (y - 570) * 0.012, dawn ? (near ? "#fff0c0" : "#f8cda4") : near ? "#ffd78a" : "#5f7fc0", `rx="2" opacity="${near ? 0.85 : 0.5}"`); })],
      [0.8, path("M-200 860C200 826 700 846 1100 838S1600 850 1800 830V1300H-200Z", dawn ? "#8d6a86" : "#1a2450") + path("M-200 890C200 858 700 878 1100 868S1600 880 1800 862V1300H-200Z", dawn ? "#6a4d72" : "#121a40")],
      [1, `<g>${rect(700, 806, 320, 14, "#b5693a", 'rx="4"')}${rect(700, 768, 320, 12, "#b5693a", 'rx="4"')}${rect(700, 742, 320, 12, "#cf8550", 'rx="4"')}${stroke("M730 742V870M990 742V870", tree, 10)}</g>` + stroke("M1220 890V360C1220 330 1200 318 1160 318", tree, 11) + path("M1116 316H1176L1190 334H1102Z", tree) + (dawn ? "" : glow(1146, 350, 190, "#ffd78a", 0.6) + path("M1106 334H1186L1330 880H960Z", "#ffd78a", 'opacity=".1"')) + rect(1112, 332, 66, 7, "#fff1c2")],
      [1.25, stroke("M120 1000C150 760 130 500 190 200", tree, 34) + stroke("M150 560C60 470-20 440-120 450M168 420C260 330 340 310 440 330M178 320C100 220 10 190-90 200M186 250C260 160 360 130 460 150M160 640C240 570 320 560 400 580", tree, 12) + times(46, (i) => { const r = rng(i + 300); const b = [[-60, 455], [320, 322], [-20, 205], [340, 148], [330, 572]][i % 5]; const x = b[0] + (r() - 0.5) * 260; const y = b[1] + (r() - 0.35) * 60; return stroke(`M${n(x)} ${n(y)}q${n(8 - r() * 16)} ${n(40 + r() * 30)} ${n(20 - r() * 40)} ${n(76 + r() * 50)}`, tree, 4); })],
    ],
  };
}

function seoul() {
  const sign = (x, y, w, h, c, t, v) => rect(x, y, w, h, "#1a1436", 'rx="6"') + rect(x + 5, y + 5, w - 10, h - 10, "none", `rx="4" stroke="${c}" stroke-width="4"`) + (v ? [...t].map((ch, i) => `<text x="${x + w / 2}" y="${y + 48 + i * 48}" text-anchor="middle" font-size="38" font-weight="700" font-family="sans-serif" fill="${c}">${ch}</text>`).join("") : letter(x + w / 2, y + h * 0.68, h * 0.5, t, c, 'text-anchor="middle"'));
  return {
    inks: { band: "#221745", ink: "#f6f0ff", accent: "#ff8fb0", muted: "#aea0dc" },
    focus: [800, 470],
    weather: "snow",
    layers: [
      [0, sky("#2a2363", "#5a4a9c", "#a87cb8", "#f0b3b8")],
      [0.2, ridge(520, 60, 9, "#5d4c98", { peak: 1.5 }) + path("M560 700C680 520 740 392 786 376H814C860 392 920 520 1040 700Z", "#5d4c98") + path("M790 400L794 262H806L810 400Z", "#3b2f72") + path("M772 262H828L816 216H784Z", "#3b2f72") + stroke("M800 216V130", "#3b2f72", 6) + rect(776, 240, 48, 10, "#ffd78a") + circle(800, 128, 5, "#ff5a7e", 'class="glow-pulse"') + block(470, 440, 150, 300, { cols: 6, rows: 10, wall: "#46397f", lit: "#ffd78a", dim: "#3b2f72", seed: 6 }) + block(960, 420, 180, 320, { cols: 7, rows: 10, wall: "#46397f", lit: "#ffd78a", dim: "#3b2f72", seed: 16 })],
      [0.5, rect(-200, 120, 600, 900, "#332868") + block(-60, 170, 420, 560, { cols: 8, rows: 9, wall: "#332868", lit: "#ffcf7a", dim: "#2a2058", seed: 11, chance: 0.42 }) + rect(1200, 60, 700, 960, "#2f2562") + block(1230, 130, 420, 600, { cols: 8, rows: 10, wall: "#2f2562", lit: "#ffcf7a", dim: "#261c50", seed: 15, chance: 0.42 }) + sign(330, 230, 72, 250, "#ff8fb0", "서점커피", true) + sign(1196, 180, 76, 300, "#7be0e8", "노래방여관", true) + sign(120, 420, 190, 74, "#ffd23f", "분식") + sign(1290, 400, 220, 74, "#ff8fb0", "NOODLE")],
      [0.8, path("M-200 604H430C470 660 530 696 606 706L600 742H-200Z", "#1c1540") + path("M-200 592H428C470 650 534 688 612 694L608 712C524 706 456 668 418 614H-200Z", "#f8f2ff") + times(9, (i) => stroke(`M${-160 + i * 66} 626L${-130 + i * 74} 738`, "#2c2258", 6)) + rect(-200, 740, 720, 200, "#4a3a86") + rect(60, 770, 120, 170, "#ffd78a") + rect(230, 770, 120, 120, "#ffd78a") + times(4, (i) => rect(60 + i * 40, 770, 5, 170, "#7a4a4a")) + path("M1800 616H1210C1170 670 1110 704 1036 714L1042 750H1800Z", "#1c1540") + path("M1800 604H1212C1170 660 1106 698 1030 704L1034 722C1116 714 1184 676 1222 626H1800Z", "#f8f2ff") + times(9, (i) => stroke(`M${1240 + i * 66} 638L${1212 + i * 74} 746`, "#2c2258", 6)) + rect(1130, 748, 700, 200, "#413379") + rect(1220, 780, 150, 160, "#ffb8c6")],
      [1, path("M-200 940H1800V1300H-200Z", "#d8cdf0") + path("M520 940L760 720H850L1130 940V1300H400Z", "#ece4fb") + stroke("M600 1000L782 740M1040 1000L836 740", "#b8a8dc", 6)],
    ],
  };
}

function almaty() {
  return {
    inks: { band: "#123a4a", ink: "#f4fbff", accent: "#ffb066", muted: "#9cc6d4" },
    focus: [800, 480],
    weather: "snow",
    layers: [
      [0, sky("#4aa8c0", "#9ad3d6", "#f8e3c0")],
      [0.2, ridge(400, 190, 13, "#dff1f4", { peak: 0.8 }) + ridge(470, 150, 13, "#8fbfd0", { peak: 0.7 }) + ridge(560, 70, 2, "#5a98ac") + pines(-100, 1700, 600, 80, 60, 12, "#3f7d92")],
      [0.5, block(60, 330, 620, 480, { cols: 9, rows: 5, wall: "#e7a27a", lit: "#ffe39a", dim: "#8a5a5c", seed: 8, chance: 0.3, gap: 0.5 }) + times(5, (j) => times(4, (i) => rect(116 + i * 140, 400 + j * 96, 84, 26, "#c97e5e"))) + rect(40, 316, 660, 22, "#f8fdff") + block(960, 380, 560, 430, { cols: 8, rows: 4, wall: "#d98a78", lit: "#ffe39a", dim: "#7c4e58", seed: 5, chance: 0.3, gap: 0.5 }) + rect(940, 366, 600, 22, "#f8fdff")],
      [0.8, path("M-200 790C200 760 700 790 1100 776S1600 790 1800 770V1300H-200Z", "#eef8fb") + path("M-200 850C200 820 700 850 1100 836S1600 850 1800 830V1300H-200Z", "#d4eaf1")],
      [1, stroke("M1240 850C1236 740 1250 660 1220 560M1232 700C1180 640 1150 610 1100 600M1236 650C1290 590 1330 570 1380 566M1226 590C1200 530 1180 500 1140 480M1224 570C1250 510 1280 480 1310 466", "#3c2a3a", 14) + times(34, (i) => { const r = rng(i + 55); return circle(1090 + r() * 300, 450 + r() * 170, 5 + r() * 5, r() > 0.4 ? "#f8fdff" : "#ffb066"); }) + `<g transform="translate(800 720)">${rect(-8, 20, 16, 150, "#24404e")}${path("M-70-60C-70-86-50-100-26-100H26C50-100 70-86 70-60V30H-70Z", "#1f6fae")}${path("M20-100H26C50-100 70-86 70-60V30H40C44-20 44-70 20-100Z", "#17568a")}${rect(-46, -48, 82, 12, "#0e3658")}${rect(-34, -62, 56, 26, "#fff6e4", 'transform="rotate(-6 -6 -50)"')}${letter(-6, 6, 26, "ПОЧТА", "#ffffff", 'text-anchor="middle"')}${path("M-76-66C-74-92-52-108-26-108H26C54-108 74-92 76-66C50-78-50-78-76-66Z", "#f8fdff")}</g>`],
    ],
  };
}

function busstop() {
  return {
    inks: { band: "#0c2f38", ink: "#e9fbf4", accent: "#ffd23f", muted: "#86b6b4" },
    focus: [800, 500],
    weather: "rain",
    layers: [
      [0, sky("#153a4c", "#2b5f6d", "#5a8f8d")],
      [0.2, block(40, 260, 230, 560, { cols: 8, rows: 15, wall: "#1d4a58", lit: "#ffd98a", dim: "#173f4c", seed: 5 }) + block(330, 340, 180, 480, { cols: 6, rows: 13, wall: "#235463", lit: "#ffd98a", dim: "#1c4755", seed: 15, corridor: "#2f6473" }) + block(1140, 280, 260, 540, { cols: 9, rows: 14, wall: "#1d4a58", lit: "#ffd98a", dim: "#173f4c", seed: 25, corridor: "#2a5b6a" })],
      [0.45, times(7, (i) => { const x = [-40, 160, 420, 1090, 1300, 1480, 1620][i]; const s = [1.3, 0.9, 1, 0.95, 1.2, 0.9, 1.3][i]; return stroke(`M${x} 830V${560}`, "#1a3a34", 16 * s) + circle(x, 520, 90 * s, "#1f5a4a") + circle(x - 60 * s, 570, 64 * s, "#1f5a4a") + circle(x + 64 * s, 566, 68 * s, "#1a4d42") + circle(x + 20 * s, 480, 60 * s, "#2a6a54"); }) + rect(-200, 800, 2000, 40, "#2f6f58")],
      [0.8, path("M420 300H1200L1240 340H380Z", "#e9efe0") + rect(380, 340, 860, 26, "#c8453c") + stroke("M440 366V850M1180 366V850M1060 366V850", "#cfd8cc", 14) + path("M456 380H1046V760H456Z", "#bfe6dc", 'opacity=".28"') + glow(800, 420, 420, "#fff3c0", 0.4) + rect(640, 372, 320, 12, "#fffbe0", 'rx="6"') + rect(520, 740, 480, 18, "#e8a13f", 'rx="8"') + stroke("M560 758V850M960 758V850", "#cfd8cc", 10) + rect(1076, 420, 92, 210, "#123b46", 'rx="8"') + letter(1122, 470, 34, "BUS", "#ffd23f", 'text-anchor="middle"') + times(4, (i) => rect(1090, 490 + i * 32, 64, 18, i === 1 ? "#ffd23f" : "#2f6473", 'rx="3"'))],
      [1, path("M-200 850H1800V1300H-200Z", "#1b4450") + path("M-200 850H1800V874H-200Z", "#cfd8cc") + times(16, (i) => rect(-160 + i * 126, 856, 60, 12, i % 2 ? "#cfd8cc" : "#1b3a44")) + times(7, (i) => { const r = rng(i + 3); return `<ellipse cx="${n(r() * 1600)}" cy="${n(910 + r() * 80)}" rx="${n(70 + r() * 90)}" ry="${n(9 + r() * 8)}" fill="#3f7c84" opacity=".7"/>`; }) + path("M600 890H1000V894H600ZM660 914H940V918H660Z", "#ffe9a8", 'opacity=".6"')],
    ],
  };
}

/* -------------------------------------------------------------------- registry */

const SCENES = {
  terraces: { name: "Sapa, first light", draw: terraces },
  terraces_clear: { name: "Sapa, clear morning", draw: () => terraces({ clear: true }) },
  pass: { name: "Ô Quý Hồ pass, fog", draw: pass },
  pass_clear: { name: "Ô Quý Hồ pass, clear", draw: () => pass({ clear: true }) },
  guesthouse: { name: "Guesthouse window, Sapa", draw: guesthouse },
  bedroom: { name: "Bedok flat, night", draw: bedroom },
  bedroom_dawn: { name: "Bedok flat, morning", draw: () => bedroom({ dawn: true }) },
  office: { name: "War room, night", draw: office },
  office_alert: { name: "War room, incident", draw: () => office({ alert: true }) },
  preschool: { name: "Preschool, afternoon", draw: preschool },
  preschool_evening: { name: "Preschool, after pickup", draw: () => preschool({ evening: true }) },
  hawker: { name: "Hawker centre", draw: hawker },
  kitchen: { name: "Kitchen, night", draw: kitchen },
  kitchen_day: { name: "Kitchen, morning", draw: () => kitchen({ night: false }) },
  hospital: { name: "Hospital, Ward 7", draw: hospital },
  haram: { name: "Marble courtyard, Mecca", draw: haram },
  corridor: { name: "HDB corridor, sunset", draw: corridor },
  corridor_night: { name: "HDB corridor, night", draw: () => corridor({ night: true }) },
  gala: { name: "Mercy Night hall", draw: gala },
  airport: { name: "Changi, dusk", draw: airport },
  airport_dawn: { name: "Changi, early", draw: () => airport({ dawn: true }) },
  waterfront: { name: "East Coast, night", draw: waterfront },
  waterfront_dawn: { name: "East Coast, dawn", draw: () => waterfront({ dawn: true }) },
  busstop: { name: "Bus stop, rain", draw: busstop },
  seoul: { name: "Seoul, first snow", draw: seoul },
  almaty: { name: "Almaty, winter", draw: almaty },
};

export const SCENERY = Object.entries(SCENES).map(([id, s]) => ({ id, name: s.name }));

const cache = new Map();

export function hasScenery(id) {
  return Object.prototype.hasOwnProperty.call(SCENES, id);
}

export function scenery(id) {
  if (!hasScenery(id)) return null;
  if (!cache.has(id)) cache.set(id, { id, name: SCENES[id].name, ...SCENES[id].draw({}) });
  return cache.get(id);
}

/**
 * Work out which part of the 1600 x 1000 sheet to show for a given frame,
 * keeping the scene's focal point in view on tall phones and wide monitors.
 */
export function framing(id, width, height) {
  const s = scenery(id);
  const aspect = Math.max(0.2, width / Math.max(1, height));
  let w = ART_W;
  let h = ART_W / aspect;
  if (h > ART_H) {
    h = ART_H;
    w = ART_H * aspect;
  }
  const [fx, fy] = s?.focus || [800, 480];
  const x = Math.min(Math.max(fx - w / 2, 0), ART_W - w);
  const y = Math.min(Math.max(fy - h * 0.5, 0), ART_H - h);
  return `${n(x)} ${n(y)} ${n(w)} ${n(h)}`;
}

let copies = 0;
/** The whole scene flattened into one SVG, for thumbnails and postcards. */
export function sceneryThumb(id, viewBox = "250 80 1100 733") {
  const s = scenery(id);
  if (!s) return "";
  // Each copy needs its own gradient ids: one that points into a hidden copy won't paint.
  const mark = `t${++copies}`;
  return `<svg viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${s.layers.map(([, svg]) => svg.replace(/(id="|url\(#)(g\d+)/g, `$1$2${mark}`)).join("")}</svg>`;
}
