/**
 * Character portraits, drawn in code.
 *
 * Every face shares one rig (same construction, light from the left) and each
 * character supplies skin, hair or hijab, and clothes. Expressions only move
 * the rig, so any character can wear any expression.
 *
 *   portrait("kira", { expression: "guarded" })  -> SVG string, 600 x 800
 */

let uid = 0;

/* ---------------------------------------------------------------- expressions */

const EXPRESSIONS = {
  neutral: { brow: -1, tilt: -4, open: 0.94, gaze: 0, smile: 0.15, mouth: "closed", head: 0 },
  warm: { brow: -3, tilt: -4, open: 0.84, gaze: 0, smile: 0.85, mouth: "closed", head: -3, blush: 0.55 },
  laugh: { brow: -5, tilt: -4, open: 0, gaze: 0, smile: 1, mouth: "laugh", head: -5, blush: 0.6 },
  amused: { brow: -4, tilt: 1, open: 0.8, gaze: 3, smile: 0.7, mouth: "smirk", head: 3 },
  guarded: { brow: 1, tilt: 2.5, open: 0.76, gaze: 6, smile: -0.14, mouth: "closed", head: 2 },
  hurt: { brow: -1, tilt: -11, open: 0.78, gaze: -3, gazeY: 4, smile: -0.55, mouth: "closed", head: -4 },
  tired: { brow: 1, tilt: -5, open: 0.5, gaze: 0, gazeY: 3, smile: -0.1, mouth: "closed", head: -3 },
  serious: { brow: 2, tilt: 2, open: 0.92, gaze: 0, smile: -0.12, mouth: "closed", head: 0 },
  surprised: { brow: -9, tilt: -6, open: 1.16, gaze: 0, smile: 0, mouth: "open", head: 1 },
  away: { brow: 0, tilt: -3, open: 0.72, gaze: -9, gazeY: 2, smile: -0.05, mouth: "closed", head: -6 },
  soft: { brow: -2, tilt: -7, open: 0.82, gaze: 0, smile: 0.4, mouth: "closed", head: -4, blush: 0.4 },
};

export const EXPRESSION_NAMES = Object.keys(EXPRESSIONS);

/* ----------------------------------------------------------------- face parts */

const FACE =
  "M8-102C-42-102-67-68-64-30C-63-16-61-10-62 0C-67 13-67 27-63 41C-56 70-38 93-18 105C-8 110 5 110 15 104C42 90 66 64 72 30C78 0 82-30 78-54C70-88 44-102 8-102Z";

function eye(cx, cy, w, h, skin, iris, ex, near, id) {
  const open = ex.open;
  const lash = near ? 1 : 0.86;
  const half = w / 2;
  // Outer corner sits a touch higher than the inner one.
  const inX = near ? -half : half;
  const outX = near ? half : -half;
  const s = near ? 1 : -1;
  const closed = `<path d="M${inX} 3Q0 ${near ? 12 : 11} ${outX + 2 * s} 0" fill="none" stroke="${skin.ink}" stroke-width="${4.2 * lash}" stroke-linecap="round"/>
    <path d="M${outX - 3 * s} 3l${7 * s} 1" stroke="${skin.ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  if (open <= 0.05) {
    // Smiling shut: arcs curve upward.
    return `<g transform="translate(${cx} ${cy})"><path d="M${inX} 5Q0 ${-9} ${outX + 1 * s} 3" fill="none" stroke="${skin.ink}" stroke-width="${4.4 * lash}" stroke-linecap="round"/></g>`;
  }
  const top = -h * open;
  const shape = `M${inX} 4C${inX * 0.62} ${top - 1} ${outX * 0.5} ${top - 2} ${outX} -1C${outX * 0.72} ${h * 0.74} ${inX * 0.4} ${h * 0.82} ${inX} 4Z`;
  const r = h * 0.86;
  return `<g transform="translate(${cx} ${cy})">
    <clipPath id="${id}"><path d="${shape}"/></clipPath>
    <path d="${shape}" fill="${skin.sclera}"/>
    <g clip-path="url(#${id})">
      <g transform="translate(${(ex.gaze || 0) + (near ? -1.5 : -1)} ${(ex.gazeY || 0) - 1})">
        <circle r="${r}" fill="${iris}"/>
        <circle r="${r * 0.52}" fill="${skin.ink}"/>
        <circle cx="${-r * 0.34}" cy="${-r * 0.38}" r="${r * 0.24}" fill="#fff" opacity=".95"/>
      </g>
      <path d="M${-half - 4} ${top - 8}H${half + 4}V${top * 0.5}Q0 ${top * 0.62} ${-half - 4} ${top * 0.4}Z" fill="${skin.ink}" opacity=".22"/>
    </g>
    <path d="M${inX - 1 * s} 5C${inX * 0.62} ${top - 2} ${outX * 0.5} ${top - 3.5} ${outX + 5 * s} -5C${outX * 0.84} ${top * 0.26 - 1} ${outX * 0.5} ${top * 0.74 + 0.5} 0 ${top * 0.74 + 0.5}C${inX * 0.55} ${top * 0.74 + 0.5} ${inX * 0.84} ${top * 0.3 + 1} ${inX - 1 * s} 5Z" fill="${skin.ink}"/>
    <path d="M${inX * 0.62} ${top - 5}Q${outX * 0.25} ${top - 10} ${outX * 0.96} ${top * 0.55 - 6}" fill="none" stroke="${skin.line}" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
    <path d="M${outX * 0.92} 3Q${outX * 0.5} ${h * 0.78} ${outX * 0.06} ${h * 0.74}" fill="none" stroke="${skin.line}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>
    <g class="blink"><path d="${shape}" transform="scale(1.08 1.16)" fill="${skin.base}"/>${closed}</g>
  </g>`;
}

function brow(cx, cy, w, near, ex, color, thick) {
  const s = near ? 1 : -1;
  const x = (t) => ((t - 0.5) * w * s).toFixed(1);
  // t = 0 is the inner end, t = 1 the outer tail.
  return `<g transform="translate(${cx} ${cy + ex.brow}) rotate(${-(ex.tilt - 2) * s})"><path d="M${x(0)} 0C${x(0.25)} -4 ${x(0.5)} -6.500 ${x(0.68)} -6.500C${x(0.84)} -6 ${x(0.95)} -2 ${x(1.04)} 4C${x(0.9)} 0 ${x(0.8)} -2.200 ${x(0.66)} ${(-6.5 + thick * 0.62).toFixed(1)}C${x(0.45)} ${(-6 + thick).toFixed(1)} ${x(0.2)} ${(-2.4 + thick * 0.95).toFixed(1)} ${x(0.03)} ${(0 + thick * 0.8).toFixed(1)}Z" fill="${color}"/></g>`;
}

function mouth(ex, skin) {
  const s = ex.smile;
  const lx = -34 - s * 5;
  const rx = 8 + s * 7;
  const ly = 73 - s * 7;
  const ry = 72.5 - s * 8;
  const mid = 74 + s * 4;
  if (ex.mouth === "laugh") {
    return `<path d="M-42 65C-26 70-4 70 14 63C13 83-1 95-15 95C-30 95-41 83-42 65Z" fill="${skin.ink}"/>
      <path d="M-38 67.500C-24 71-4 71 10.500 65.500C10 71 7 75 4 77C-8 79-24 79-34 77C-37 74-38 71-38 67.500Z" fill="#fffaf2"/>
      <path d="M-28 90C-22 83-9 83-3 90C-7 94-11 95-15 95C-20 95-24 94-28 90Z" fill="${skin.lip}"/>`;
  }
  if (ex.mouth === "open") {
    return `<path d="M-27 74C-20 69-8 69-1 74C1 84-6 92-14 92C-23 92-29 84-27 74Z" fill="${skin.ink}"/>
      <path d="M-25 75C-18 72-9 72-3 75L-4 78C-10 76-18 76-24 78Z" fill="#fffaf2"/>
      <path d="M-27 74C-20 66-17 68-14 70C-11 68-8 66-1 74C-8 71-20 71-27 74Z" fill="${skin.lip}"/>
      <path d="M-23 88C-18 95-10 95-5 88C-10 92-18 92-23 88Z" fill="${skin.lip}"/>`;
  }
  const smirk = ex.mouth === "smirk" ? 5 : 0;
  const l = ly + smirk * 0.4;
  const r = ry - smirk;
  const cheek = s > 0.3
    ? `<path d="M${lx - 4} ${l - 6}Q${lx - 7} ${l} ${lx - 3} ${l + 5}M${rx + 4} ${r - 6}Q${rx + 8} ${r} ${rx + 4} ${r + 5}" fill="none" stroke="${skin.line}" stroke-width="1.800" stroke-linecap="round" opacity=".5"/>`
    : "";
  return `<path d="M${lx} ${l}C-27 ${mid - 5} -20 ${mid - 6.500} -14 ${mid - 3.500}C-8 ${mid - 6.500} -2 ${mid - 5} ${rx} ${r}C-2 ${mid + 1} -24 ${mid + 1} ${lx} ${l}Z" fill="${skin.lipDark}"/>
    <path d="M${lx + 3} ${l + 1}C-22 ${mid + 0.5} -4 ${mid + 0.5} ${rx - 3} ${r + 1}C-1 ${mid + 10} -26 ${mid + 10.500} ${lx + 3} ${l + 1}Z" fill="${skin.lip}"/>
    <path d="M-22 ${mid + 5}Q-14 ${mid + 6.500} -6 ${mid + 4.500}" stroke="#fff" stroke-width="2" opacity=".32" stroke-linecap="round" fill="none"/>
    <path d="M${lx - 1} ${l - 0.5}C-24 ${mid + 1.500} -4 ${mid + 1.500} ${rx + 1.500} ${r - 0.5}" fill="none" stroke="${skin.ink}" stroke-width="2" stroke-linecap="round" opacity=".8"/>${cheek}`;
}

function face(c, ex, key) {
  const k = c.skin;
  const e = c.eyes;
  return `<path d="${FACE}" fill="${k.base}"/>
    <clipPath id="${key}f"><path d="${FACE}"/></clipPath>
    <g clip-path="url(#${key}f)">
      <path d="M90-110V120H-10C28 106 48 74 52 34C55 2 46-24 50-60C52-84 66-100 90-110Z" fill="${k.shade}"/>
      <path d="M-70-110H90V-62C40-88-20-88-70-46Z" fill="${k.shade}" opacity="${c.browShadow ?? 0.8}"/>
      <ellipse cx="-44" cy="42" rx="17" ry="11" fill="${k.blush}" opacity="${0.24 + (ex.blush || 0) * 0.5}"/>
      <ellipse cx="34" cy="42" rx="21" ry="12" fill="${k.blush}" opacity="${0.26 + (ex.blush || 0) * 0.5}"/>
    </g>
    <path d="M-10 6C-14 20-24 36-28 44C-28 50-22 53-16 52C-10 51-6 49-3 45C-9 45-12 40-11 32C-10 22-8 14-10 6Z" fill="${k.shade}" opacity=".72"/>
    <path d="M-27 47Q-23 53-16 52Q-9 53-5 46" fill="none" stroke="${k.line}" stroke-width="2.400" stroke-linecap="round"/>
    <path d="M-21 34Q-23 39-23 42" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".3" fill="none"/>
    ${eye(-37, 5, e.w * 0.82, e.h, k, c.iris, ex, false, key + "a")}
    ${eye(23, 4, e.w, e.h, k, c.iris, ex, true, key + "b")}
    ${brow(-39, -22, e.w * 0.95, false, ex, c.brow, c.browW)}
    ${brow(25, -24, e.w * 1.18, true, ex, c.brow, c.browW)}
    ${mouth(ex, k)}
    ${c.freckles ? `<g fill="${k.line}" opacity=".35"><circle cx="-46" cy="32" r="1.500"/><circle cx="-38" cy="36" r="1.300"/><circle cx="-51" cy="39" r="1.200"/><circle cx="24" cy="33" r="1.500"/><circle cx="33" cy="37" r="1.300"/><circle cx="40" cy="31" r="1.400"/><circle cx="30" cy="28" r="1.200"/></g>` : ""}`;
}

const lines = (color, width, ...ds) =>
  `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${ds.map((d) => `<path d="${d}"/>`).join("")}</g>`;

/* ----------------------------------------------------------------- characters */

const SKIN = {
  fair: { base: "#f6cfb4", shade: "#e2a487", line: "#a5604c", blush: "#ea8a73", lip: "#cf6a62", lipDark: "#a94650", sclera: "#fff6ec", ink: "#33191f" },
  rose: { base: "#f9d5bd", shade: "#e8ad92", line: "#ab6753", blush: "#ee8f7a", lip: "#d9786e", lipDark: "#b75a5c", sclera: "#fff7ee", ink: "#3a2222" },
  gold: { base: "#f3c9a0", shade: "#dc9f74", line: "#965b41", blush: "#e58566", lip: "#cd6458", lipDark: "#a04545", sclera: "#fff5e8", ink: "#2b1720" },
  tan: { base: "#dca077", shade: "#bd7650", line: "#7c4230", blush: "#cf6a50", lip: "#b9574f", lipDark: "#8d3c42", sclera: "#fdf0e2", ink: "#2a141b" },
  honey: { base: "#e6b088", shade: "#c98660", line: "#874c37", blush: "#d67358", lip: "#c4625a", lipDark: "#97444a", sclera: "#fef2e5", ink: "#2a161d" },
};

const NECK = (k) =>
  `<path d="M-28 70C-27 112-36 130-62 146L16 238L94 146C66 130 62 112 64 54Z" fill="${k.base}"/>
   <path d="M-28 82C-10 112 34 112 64 66C62 112 66 130 94 146L62 168C40 150 0 148-28 106Z" fill="${k.shade}"/>
   <path d="M-46 152Q-22 160-10 172" stroke="${k.line}" stroke-width="2.400" stroke-linecap="round" fill="none" opacity=".45"/>`;

const CAST = {
  kira: {
    skin: SKIN.fair, iris: "#6a7f6d", brow: "#7b2f22", browW: 4.6, eyes: { w: 41, h: 14 }, browShadow: 0.85,
    back: () => `<path d="M14-138C-60-140-98-84-96-22C-95 22-100 58-88 92C-70 104-40 108-22 112L72 112C88 108 104 98 110 78C118 40 110 10 108-26C104-96 66-136 14-138Z" fill="#8e2f1d"/>`,
    front: () => `<path d="M34-124C-26-146-88-108-94-38C-98 4-100 48-90 84C-76 92-66 82-66 66C-70 34-72 6-62-24C-52-52-22-74 26-84C30-98 30-110 34-124Z" fill="#c4502c"/>
      <path d="M22-86C36-70 62-60 74-34C84-10 80 24 80 50C82 74 76 92 66 104C92 106 110 90 114 62C120 22 116-24 106-58C94-98 66-122 32-126C22-114 18-100 22-86Z" fill="#c4502c"/>
      <path d="M96-40C104-8 104 34 98 66C94 84 84 98 66 104C92 106 110 90 114 62C120 22 116-24 106-58Z" fill="#8e2f1d"/>
      <path d="M-94-38C-98 4-100 48-90 84C-82 89-76 87-71 81C-82 50-86 4-78-38C-72-70-48-94-14-108C-56-104-90-80-94-38Z" fill="#8e2f1d" opacity=".55"/>
      ${lines("#ef8850", 4.500, "M-70-46C-58-78-28-98 12-104", "M-58-34C-44-62-16-78 16-84", "M44-104C68-92 84-68 88-40")}
      ${lines("#8e2f1d", 2.600, "M-84-10C-84 16-84 44-80 66", "M88-14C94 14 92 44 88 68", "M32-122C24-110 22-100 24-88")}`,
    body: (o) => `${NECK(SKIN.fair)}
      <path d="M-66 144C-120 160-176 172-196 226C-214 286-220 380-222 440H262C262 360 250 280 232 226C214 178 152 162 96 142L20 260Z" fill="${o.main}"/>
      <path d="M-40 156L18 440H44L78 152C54 176 34 196 14 214C-6 196-24 176-40 156Z" fill="${o.under}"/>
      <path d="M96 142C152 162 214 178 232 226C250 280 262 360 262 440H168C176 360 170 280 150 226C140 196 120 170 96 142Z" fill="${o.shade}"/>
      <path d="M-66 142L-88 214L-52 236L16 440H28C18 356-14 236-40 154Z" fill="${o.lapel}"/>
      <path d="M94 138L122 210L82 236L34 440H22C30 356 58 226 78 150Z" fill="${o.lapel}"/>
      ${lines(o.edge, 3, "M-66 142L-88 214L-52 236L18 436", "M94 138L122 210L82 236L30 436")}
      ${lines("#e8c37a", 2.600, "M-34 158C-14 186 4 198 18 200C36 196 56 178 72 156")}<circle cx="18" cy="203" r="4.500" fill="#e8c37a"/>`,
    outfit: { main: "#343a52", shade: "#232840", lapel: "#434b69", under: "#171829", edge: "#6d7698" },
    outfits: { formal: { main: "#5f1f33", shade: "#451426", lapel: "#7a2c42", under: "#1d0f1a", edge: "#b4596c" } },
    over: () => `<circle cx="-70" cy="58" r="4" fill="#e8c37a"/>`,
  },

  xinyi: {
    skin: SKIN.gold, iris: "#4a2c22", brow: "#2e1b20", browW: 4.6, eyes: { w: 40, h: 13 }, browShadow: 0.95,
    back: () => `<path d="M12-134C-58-138-96-86-94-26C-92 40-104 110-120 180C-112 210-84 220-60 214L-40 150H84L96 226C128 222 146 200 140 172C122 112 112 40 108-22C104-92 68-132 12-134Z" fill="#1f141c"/>`,
    front: () => `<path d="M12-134C-58-138-98-86-94-22C-92 30-98 90-112 150C-120 186-112 212-92 220C-76 176-66 110-68 48C-72 24-70 0-62-20C-40-34-14-60-2-92C16-58 48-34 74-22C84 8 82 40 84 66C90 124 104 180 118 222C142 208 146 184 138 156C122 100 112 40 108-22C104-92 68-132 12-134Z" fill="#33212a"/>
      <path d="M-2-92C-12-64-36-40-64-22C-62-52-44-84-2-92Z" fill="#1f141c"/>
      <path d="M-2-92C16-58 48-34 76-20C76-56 44-86-2-92Z" fill="#1f141c" opacity=".8"/>
      ${lines("#6d4644", 4, "M-76-48C-64-84-34-106 0-112", "M40-108C72-96 90-66 94-34", "M-84 30C-86 72-92 112-102 146")}
      ${lines("#140c13", 2.400, "M-80 0C-80 50-86 110-98 166", "M94-6C98 46 110 110 124 168", "M88 30C92 80 104 134 116 180")}`,
    body: (o) => `${NECK(SKIN.gold)}
      <path d="M-58 140C-112 162-168 176-188 232C-206 292-212 380-214 440H256C256 366 246 288 226 232C208 182 150 160 90 138C66 176-24 178-58 140Z" fill="${o.main}"/>
      <path d="M90 138C150 160 208 182 226 232C246 288 256 366 256 440H172C180 360 172 290 152 236C138 200 116 166 90 138Z" fill="${o.shade}"/>
      <path d="M-62 138C-30 186 66 186 94 134L104 150C78 212-42 214-74 154Z" fill="${o.lapel}"/>
      ${lines(o.shade, 3, "M-52 160L-60 176", "M-32 172L-38 190", "M-8 180L-11 198", "M18 182L18 200", "M44 178L48 196", "M68 166L76 183", "M-150 250C-140 300-138 360-140 440", "M168 300C176 340 178 390 176 440")}
      ${lines(o.edge, 3, "M-176 236C-158 196-116 178-80 164")}`,
    outfit: { main: "#d0632f", shade: "#a3431f", lapel: "#e0793f", edge: "#f0a066" },
    outfits: { formal: { main: "#1f5a5a", shade: "#134143", lapel: "#2c7470", edge: "#6fb0a4" } },
    over: () => `<path d="M-68 66v14" stroke="#e8c37a" stroke-width="3"/><circle cx="-68" cy="84" r="4.500" fill="#e8c37a"/>`,
  },

  dasha: {
    skin: SKIN.rose, iris: "#4d8597", brow: "#a87539", browW: 4.6, eyes: { w: 43, h: 15 }, browShadow: 0.6, freckles: true,
    back: () => `<path d="M14-136C-56-142-98-92-98-34C-98 10-116 34-118 74C-120 110-96 124-92 152C-60 170-30 130-20 126L74 126C84 140 104 164 136 148C130 122 150 104 142 66C136 34 116 8 112-30C106-98 70-132 14-136Z" fill="#c08537"/>`,
    front: () => `<path d="M30-122C-14-148-82-116-94-46C-100-8-116 14-116 54C-116 84-104 100-100 126C-82 112-72 92-76 66C-80 40-74 16-64-14C-54-46-26-74 22-88C24-100 24-110 30-122Z" fill="#e9b75e"/>
      <path d="M20-90C44-78 66-56 76-26C86 6 80 32 90 60C98 84 96 112 112 134C132 118 140 92 134 62C128 34 114 10 110-26C104-78 74-116 30-124C20-112 16-100 20-90Z" fill="#e9b75e"/>
      <path d="M98-34C104 2 120 30 124 58C128 84 122 110 112 134C132 118 140 92 134 62C128 34 114 10 110-26C107-50 100-70 90-86Z" fill="#c08537"/>
      <path d="M-20-74C-40-62-56-44-62-18C-64-6-66 6-72 18C-78-12-70-52-42-76C-34-82-26-80-20-74Z" fill="#c08537" opacity=".7"/>
      ${lines("#f9dd95", 4.500, "M-76-52C-64-88-32-108 6-112", "M-62-34C-48-62-20-80 14-90", "M46-104C74-88 88-62 92-32", "M-98 36C-102 58-98 76-94 92")}
      ${lines("#a86d2a", 2.400, "M-84-8C-90 20-100 38-98 66", "M94 0C100 28 112 44 112 74", "M30-120C24-110 20-102 22-92")}`,
    body: (o) => `${NECK(SKIN.rose)}
      <path d="M-46 150L18 440H42L82 146C56 176-20 180-46 150Z" fill="${o.under}"/>
      <path d="M-46 150C-20 180 56 176 82 146L84 166C54 200-20 202-46 172Z" fill="${o.underShade}"/>
      <path d="M-70 116C-120 156-186 166-208 226C-226 290-230 380-232 440H22C14 340-20 220-52 150Z" fill="${o.main}"/>
      <path d="M104 108C152 154 222 166 244 226C262 290 270 380 272 440H34C46 330 68 230 86 150Z" fill="${o.shade}"/>
      <path d="M-74 104C-104 120-116 148-108 178C-84 206-50 216-26 214C-40 190-52 166-52 142C-56 126-62 112-74 104Z" fill="${o.lapel}"/>
      <path d="M108 98C142 116 156 146 146 180C122 208 88 218 62 214C78 190 90 166 90 140C94 124 98 110 108 98Z" fill="${o.lapel}"/>
      <path d="M108 98C142 116 156 146 146 180C138 189 128 196 118 202C128 172 126 130 108 98Z" fill="${o.shade}"/>
      ${lines(o.edge, 3, "M-108 178C-84 206-50 216-26 214", "M146 180C122 208 88 218 62 214", "M-22 214C2 290 16 360 22 440", "M-170 330H-84", "M130 330H206")}
      ${lines("#e9dfc4", 4, "M-46 206C-42 240-46 262-42 292", "M80 208C78 238 84 258 80 284")}<circle cx="-42" cy="297" r="5" fill="#e9dfc4"/><circle cx="80" cy="289" r="5" fill="#e9dfc4"/>`,
    outfit: { main: "#6b7a44", shade: "#4b5830", lapel: "#7f8f52", under: "#b7432f", underShade: "#8f2f22", edge: "#a5b274" },
    outfits: { formal: { main: "#6b7a44", shade: "#4b5830", lapel: "#7f8f52", under: "#2c3350", underShade: "#1d2238", edge: "#a5b274" } },
  },

  jannah: {
    skin: SKIN.tan, iris: "#3c211a", brow: "#33191a", browW: 5, eyes: { w: 43, h: 15 }, browShadow: 0.9,
    back: (o) => `<path d="M14-136C-66-138-108-84-104-14C-102 48-116 96-128 142L150 150C132 98 124 50 120-10C116-90 78-134 14-136Z" fill="${o.scarfDark}"/>`,
    front: (o) => `<path fill-rule="evenodd" d="M12-140C-68-142-108-86-104-14C-102 42-112 90-126 134C-134 164-120 184-90 196C-30 220 60 222 116 200C152 186 158 162 146 134C130 92 122 44 118-10C114-94 78-138 12-140ZM8-88C46-90 72-66 76-24C80 24 66 74 22 106C6 117-12 116-26 104C-54 82-66 50-65 12C-67-44-42-86 8-88Z" fill="${o.scarf}"/>
      <path d="M118-10C114-94 78-138 12-140C64-128 92-84 92-20C94 40 78 92 34 124C14 138-6 142-28 138C10 152 70 150 104 176C116 188 118 196 116 200C152 186 158 162 146 134C130 92 122 44 118-10Z" fill="${o.scarfDark}"/>
      <path d="M8-88C-42-86-67-44-65 12C-66 50-54 82-26 104C-12 116 6 117 22 106C10 124-16 126-36 112C-66 90-78 52-76 8C-76-54-46-96 8-98C38-98 60-88 74-66C58-82 36-89 8-88Z" fill="${o.scarfDark}" opacity=".85"/>
      ${lines(o.scarfLight, 4.500, "M-86-30C-82-84-44-122 6-126", "M-88 24C-88 74-96 104-106 138", "M-60 118C-30 150 10 158 48 154")}
      ${lines(o.scarfDark, 3, "M-104 150C-60 176 0 184 60 176", "M-82 96C-70 134-40 158 0 168", "M-116 168C-70 196 0 206 70 196")}`,
    body: (o) => `<path d="M-90 150C-134 166-176 182-194 236C-210 296-214 380-216 440H256C256 366 248 292 230 236C212 188 158 168 112 150Z" fill="${o.main}"/>
      <path d="M112 150C158 168 212 188 230 236C248 292 256 366 256 440H176C182 360 176 296 156 246C146 214 130 180 112 150Z" fill="${o.shade}"/>
      <path d="M-96 214L-84 440H120L132 214C100 246-60 246-96 214Z" fill="${o.apron}"/>
      <path d="M-22 330H70V398C70 410 62 418 50 418H-2C-14 418-22 410-22 398Z" fill="${o.pocket}"/>
      ${lines(o.edge, 3, "M-96 214L-84 440", "M132 214L120 440", "M-176 250C-162 214-130 196-104 188")}
      <path d="M8 342L15 357L31 359L19 370L22 386L8 378L-6 386L-3 370L-15 359L1 357Z" fill="${o.star}" transform="rotate(12 8 364)"/>`,
    outfit: { main: "#5c84a6", shade: "#40627f", apron: "#f0c25d", pocket: "#db9c3b", star: "#fff3d6", edge: "#8fb2cc", scarf: "#a4607a", scarfDark: "#7a4059", scarfLight: "#cf8fa0" },
    outfits: { formal: { main: "#2f4a68", shade: "#203650", apron: "#2f4a68", pocket: "#2f4a68", star: "#f0c25d", edge: "#5a7898", scarf: "#d9a441", scarfDark: "#ac7626", scarfLight: "#f1cd7c" } },
  },

  suhaila: {
    skin: SKIN.honey, iris: "#3a231c", brow: "#2f1a1c", browW: 4.4, eyes: { w: 42, h: 13.4 }, browShadow: 0.9,
    back: (o) => `<path d="M12-134C-62-136-102-84-98-16C-96 44-108 100-118 146L142 150C128 102 118 50 114-12C110-90 74-132 12-134Z" fill="${o.scarfDark}"/>`,
    front: (o) => `<path fill-rule="evenodd" d="M12-138C-64-140-102-86-98-14C-96 40-104 82-108 122C-110 160-92 190-54 214C-16 238 14 268 30 316C54 264 96 236 124 196C142 168 138 140 130 112C120 76 116 38 112-12C108-92 74-136 12-138ZM8-92C46-94 73-68 76-26C80 24 66 74 22 106C6 117-12 116-26 104C-54 82-66 50-65 12C-67-46-42-90 8-92Z" fill="${o.scarf}"/>
      <path d="M112-12C108-92 74-136 12-138C62-126 88-82 88-20C90 40 76 90 34 122C16 136-8 140-28 134C10 154 44 184 52 236C52 264 42 290 30 316C54 264 96 236 124 196C142 168 138 140 130 112C120 76 116 38 112-12Z" fill="${o.scarfDark}"/>
      <path d="M8-92C-42-90-67-46-65 12C-66 50-54 82-26 104C-12 116 6 117 22 106C10 123-14 124-32 110C-62 88-73 52-72 10C-73-54-44-99 8-100C38-100 60-90 74-68C58-86 36-93 8-92Z" fill="${o.scarfDark}" opacity=".9"/>
      ${lines(o.scarfLight, 4.500, "M-80-34C-74-86-40-118 8-124", "M-84 30C-84 72-90 100-90 134")}
      ${lines(o.scarfDark, 3, "M-90 150C-60 186-10 206 22 262", "M-76 104C-60 146-16 172 30 214", "M-96 116C-86 158-58 184-26 204")}`,
    body: (o) => `<path d="M-80 146C-130 164-174 180-192 234C-208 294-212 380-214 440H254C254 366 246 292 228 234C210 184 156 164 106 146Z" fill="${o.main}"/>
      <path d="M106 146C156 164 210 184 228 234C246 292 254 366 254 440H176C182 360 174 296 154 244C142 210 126 176 106 146Z" fill="${o.shade}"/>
      ${lines(o.edge, 3, "M-176 246C-160 212-128 194-98 182", "M-104 440C-108 380-104 330-96 300", "M150 440C156 380 152 330 144 300")}
      <path d="M96 296H162V356C162 364 156 370 148 370H110C102 370 96 364 96 356Z" fill="${o.shade}"/>${lines(o.edge, 2.600, "M96 296H162")}
      ${o.watch ? `<path d="M-92 262V286" stroke="#d9dde2" stroke-width="5"/><rect x="-102" y="256" width="20" height="8" rx="3" fill="#c4cad2"/><circle cx="-92" cy="302" r="17" fill="#e9edf1"/><circle cx="-92" cy="302" r="12.500" fill="#fffdf7"/><path d="M-92 302V294M-92 302L-98 306" stroke="#2b3550" stroke-width="2.200" stroke-linecap="round"/>` : ""}
      ${o.pens ? `<path d="M112 288V304M122 286V304" stroke="#e8e3d8" stroke-width="5" stroke-linecap="round"/><path d="M122 286V291" stroke="#c9453a" stroke-width="5" stroke-linecap="round"/>` : ""}`,
    outfit: { main: "#2e6f73", shade: "#1f5257", edge: "#5fa09f", scarf: "#efe9e4", scarfDark: "#c5bbc0", scarfLight: "#ffffff", watch: true, pens: true },
    outfits: {
      white: { main: "#ece6e2", shade: "#c9c0c6", edge: "#ffffff", scarf: "#fbf8f4", scarfDark: "#cfc6cc", scarfLight: "#ffffff", watch: false, pens: false },
      home: { main: "#6a5796", shade: "#4d3e74", edge: "#9685bf", scarf: "#d8cdea", scarfDark: "#a696c4", scarfLight: "#f3ecfb", watch: false, pens: false },
    },
  },
};

export const PORTRAIT_IDS = Object.keys(CAST);

/* --------------------------------------------------------------------- render */

export function hasPortrait(id) {
  return Object.prototype.hasOwnProperty.call(CAST, id);
}

export function portrait(id, { expression = "neutral", outfit = "", title = "" } = {}) {
  const c = CAST[id];
  if (!c) return "";
  const ex = EXPRESSIONS[expression] || EXPRESSIONS.neutral;
  const o = { ...c.outfit, ...(c.outfits?.[outfit] || {}) };
  const key = `p${++uid}`;
  const label = title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"';
  return `<svg class="portrait" viewBox="0 0 600 800" ${label} xmlns="http://www.w3.org/2000/svg">
    <g transform="translate(286 250) scale(1.25)">
      <g transform="rotate(${ex.head} 0 100)">${c.back(o)}</g>
      <g class="portrait__body" transform="translate(${c.bodyX ?? 3} 0) scale(${c.bodyW ?? 0.82} 1)">${c.body(o)}</g>
      <g transform="rotate(${ex.head} 0 100)">${face(c, ex, key)}${c.front(o)}${c.over ? c.over(o) : ""}</g>
    </g>
  </svg>`;
}

/** Head-and-shoulders crop for avatars, save slots and menus. */
export function avatar(id, options = {}) {
  return portrait(id, options).replace('viewBox="0 0 600 800"', 'viewBox="110 60 380 380"');
}
