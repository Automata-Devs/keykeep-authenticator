// Generates Keykeep's alternative launcher icons (see src/data/app-icons.json).
//
// Every icon = an illustrated background + the Keykeep shield (design/keykeep-mark.svg)
// rendered in a style (glossy white, liquid chrome, rose gold, ...).
//
// Outputs
//  - Android 8+: adaptive icons — mipmap-*/ic_kk_<id>_bg.png + ic_kk_<id>_fg.png
//  - Android 7:  mipmap-*/ic_kk_<id>.png and _round.png
//  - App picker: src/assets/app-icons/<id>.png (what the launcher shows)
//  - README:     docs/app-icons.png
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const icons = JSON.parse(fs.readFileSync("src/data/app-icons.json", "utf8"));
const RES = "android/app/src/main/res";
const S = 1024;                       // artwork canvas (= the full 108dp adaptive layer)
const VIS = Math.round(S * 72 / 108); // the part a launcher actually shows (72dp of 108dp)
// Same canvas as icon.svg, scaled to the visible area and then by SHIELD_SCALE, the same for every icon.
// Lower it to make the shield smaller on the home screen (1 = the shield fills the whole visible area).
const SHIELD_SCALE = 0.86;
const MARK = Math.round(VIS * SHIELD_SCALE); // shield size on the full canvas
const DPI = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/* ---------- helpers ---------- */
const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${body}</svg>`);
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const C = S / 2;
// A point somewhere in the visible area but away from the shield in the middle.
function around(rand, inner = 0.3, outer = 0.5) {
  const a = rand() * Math.PI * 2, r = (inner + rand() * (outer - inner)) * VIS;
  return [C + Math.cos(a) * r, C + Math.sin(a) * r];
}
const lin = (id, stops, x2 = 1, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
const rad = (id, stops, cx = .5, cy = .5, r = .5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`;

/* ---------- motifs ---------- */
function blossom(x, y, r, rot, petal, center) {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = (i * 72 + rot) * Math.PI / 180;
    return `<ellipse cx="${x + Math.cos(a) * r * .55}" cy="${y + Math.sin(a) * r * .55}" rx="${r * .5}" ry="${r * .38}" transform="rotate(${i * 72 + rot} ${x + Math.cos(a) * r * .55} ${y + Math.sin(a) * r * .55})" fill="${petal}"/>`;
  }).join("");
  return `<g>${petals}<circle cx="${x}" cy="${y}" r="${r * .22}" fill="${center}"/></g>`;
}
function mapleLeaf(x, y, s, rot, fill, vein) {
  // 5-lobed leaf drawn around the origin, pointing up.
  const pts = [];
  const lobes = [[-90, 1], [-45, .78], [-10, .5], [25, .82], [65, .55], [90, .2], [115, .55], [155, .82], [190, .5], [225, .78]];
  for (const [deg, r] of lobes) { const a = deg * Math.PI / 180; pts.push(`${(Math.cos(a) * r * s).toFixed(1)},${(Math.sin(a) * r * s).toFixed(1)}`); }
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <polygon points="${pts.join(" ")}" fill="${fill}" stroke="${fill}" stroke-width="${s * .12}" stroke-linejoin="round"/>
    <path d="M0 ${s * .9} L0 ${-s * .75} M0 ${s * .05} L${-s * .55} ${-s * .4} M0 ${s * .05} L${s * .55} ${-s * .4}" stroke="${vein}" stroke-width="${s * .06}" stroke-linecap="round" fill="none"/>
  </g>`;
}
function snowflake(x, y, s, rot, opacity) {
  const arms = Array.from({ length: 6 }, (_, i) =>
    `<g transform="rotate(${i * 60})"><line x1="0" y1="0" x2="0" y2="${-s}"/><line x1="0" y1="${-s * .55}" x2="${-s * .28}" y2="${-s * .78}"/><line x1="0" y1="${-s * .55}" x2="${s * .28}" y2="${-s * .78}"/></g>`).join("");
  return `<g transform="translate(${x} ${y}) rotate(${rot})" stroke="#fff" stroke-opacity="${opacity}" stroke-width="${Math.max(3, s * .12)}" stroke-linecap="round">${arms}</g>`;
}
const sparkle = (x, y, s, fill, o = 1) =>
  `<path d="M${x} ${y - s} C${x + s * .12} ${y - s * .12} ${x + s * .12} ${y - s * .12} ${x + s} ${y} C${x + s * .12} ${y + s * .12} ${x + s * .12} ${y + s * .12} ${x} ${y + s} C${x - s * .12} ${y + s * .12} ${x - s * .12} ${y + s * .12} ${x - s} ${y} C${x - s * .12} ${y - s * .12} ${x - s * .12} ${y - s * .12} ${x} ${y - s}Z" fill="${fill}" fill-opacity="${o}"/>`;

/* ---------- backgrounds (full 1024 canvas) ---------- */
const BACKGROUNDS = {
  spring() {
    const r = rng(11);
    let flowers = "";
    for (let i = 0; i < 16; i++) {
      const [x, y] = around(r, .3, .62);
      const pink = ["#ffb7d5", "#ff9fc6", "#ffd0e2", "#ffffff"][i % 4];
      flowers += blossom(x, y, 34 + r() * 34, r() * 72, pink, i % 4 === 3 ? "#ffd65c" : "#ffe27a");
    }
    for (let i = 0; i < 14; i++) { const [x, y] = around(r, .28, .65); flowers += `<ellipse cx="${x}" cy="${y}" rx="11" ry="7" transform="rotate(${r() * 180} ${x} ${y})" fill="#ffc6dc" opacity=".9"/>`; }
    return svg(`<defs>${lin("g", [[0, "#d8f7c4"], [1, "#6cc78f"]])}${rad("v", [[0, "#ffffff", .55], [1, "#ffffff", 0]], .5, .45, .45)}</defs>
      <rect width="${S}" height="${S}" fill="url(#g)"/><rect width="${S}" height="${S}" fill="url(#v)"/>${flowers}`);
  },
  summer() {
    const rays = Array.from({ length: 16 }, (_, i) => `<path d="M${C} ${C} L${C - 70} ${-200} L${C + 70} ${-200}Z" transform="rotate(${i * 22.5} ${C} ${C})" fill="#fff" opacity="${i % 2 ? .1 : .2}"/>`).join("");
    const r = rng(5); let sparks = "";
    for (let i = 0; i < 9; i++) { const [x, y] = around(r, .34, .6); sparks += sparkle(x, y, 14 + r() * 18, "#fff", .85); }
    return svg(`<defs>${rad("g", [[0, "#fff3a8"], [.45, "#ffd34d"], [1, "#ff7a1f"]], .5, .5, .72)}</defs>
      <rect width="${S}" height="${S}" fill="url(#g)"/>${rays}<circle cx="${C}" cy="${C}" r="300" fill="#fff6c2" opacity=".35"/>${sparks}`);
  },
  autumn() {
    const r = rng(42); let leaves = "";
    const colors = [["#e2541f", "#b63c12"], ["#f5a623", "#c77b0f"], ["#c43a1b", "#8f2810"], ["#ffcf3d", "#d99b12"], ["#9b3a1a", "#6c2410"]];
    for (let i = 0; i < 64; i++) {
      const [x, y] = around(r, .27, .8);
      const [fill, vein] = colors[i % colors.length];
      leaves += mapleLeaf(x, y, 34 + r() * 40, r() * 360, fill, vein);
    }
    return svg(`<defs>${lin("g", [[0, "#ffd54a"], [1, "#ff8a2a"]])}</defs><rect width="${S}" height="${S}" fill="url(#g)"/>${leaves}`);
  },
  winter() {
    const r = rng(7); let flakes = "";
    for (let i = 0; i < 18; i++) { const [x, y] = around(r, .3, .64); flakes += snowflake(x, y, 18 + r() * 28, r() * 60, .55 + r() * .4); }
    for (let i = 0; i < 40; i++) { const [x, y] = around(r, .2, .7); flakes += `<circle cx="${x}" cy="${y}" r="${3 + r() * 5}" fill="#fff" opacity="${.4 + r() * .5}"/>`; }
    return svg(`<defs>${lin("g", [[0, "#dff1ff"], [1, "#4f84dc"]], 0, 1)}</defs><rect width="${S}" height="${S}" fill="url(#g)"/>
      ${flakes}
      <ellipse cx="${C - 220}" cy="${S - 120}" rx="420" ry="150" fill="#ffffff" opacity=".9"/>
      <ellipse cx="${C + 260}" cy="${S - 90}" rx="430" ry="160" fill="#eef7ff"/>`);
  },
  lavender() { // Holo
    const blob = (x, y, rr, c) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="${c}"/>`;
    return svg(`<defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter></defs>
      <rect width="${S}" height="${S}" fill="#e7dcff"/>
      <g filter="url(#b)">${blob(220, 260, 300, "#ffb3e3")}${blob(820, 220, 300, "#9fe8ff")}${blob(780, 820, 320, "#c6b3ff")}${blob(230, 820, 300, "#fff0a8")}${blob(520, 520, 200, "#ffffff")}</g>`);
  },
  graphite() { // Chrome
    return svg(`<defs>${rad("g", [[0, "#3a2a5a"], [.55, "#14101f"], [1, "#030305"]], .5, .42, .7)}
      <filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter></defs>
      <rect width="${S}" height="${S}" fill="url(#g)"/>
      <g filter="url(#b)" opacity=".55"><circle cx="300" cy="300" r="170" fill="#5a3dff"/><circle cx="760" cy="760" r="170" fill="#ff3d9a"/></g>`);
  },
  mint() { // Aurora
    const r = rng(3); let stars = "";
    for (let i = 0; i < 40; i++) stars += `<circle cx="${r() * S}" cy="${r() * S * .6}" r="${1.5 + r() * 3}" fill="#fff" opacity="${.3 + r() * .6}"/>`;
    return svg(`<defs>${lin("g", [[0, "#06101c"], [1, "#0c2a3a"]], 0, 1)}<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="45"/></filter></defs>
      <rect width="${S}" height="${S}" fill="url(#g)"/>${stars}
      <g filter="url(#b)" fill="none" stroke-linecap="round">
        <path d="M-80 520 C 200 300, 420 640, 640 380 S 980 260, 1120 420" stroke="#38ffb4" stroke-width="120" opacity=".75"/>
        <path d="M-80 640 C 260 460, 460 780, 700 520 S 1000 420, 1120 560" stroke="#8a5cff" stroke-width="110" opacity=".6"/>
        <path d="M-60 380 C 240 240, 480 460, 720 260 S 980 180, 1100 300" stroke="#3ad7ff" stroke-width="70" opacity=".5"/>
      </g>`);
  },
  midnight() {
    const r = rng(19); let stars = "";
    for (let i = 0; i < 60; i++) { const [x, y] = around(r, .26, .72); stars += `<circle cx="${x}" cy="${y}" r="${1.5 + r() * 3.5}" fill="#fff" opacity="${.35 + r() * .65}"/>`; }
    for (let i = 0; i < 5; i++) { const [x, y] = around(r, .32, .55); stars += sparkle(x, y, 16 + r() * 12, "#fff6d8", .95); }
    return svg(`<defs>${rad("g", [[0, "#2b3478"], [1, "#07080f"]], .5, .35, .8)}</defs><rect width="${S}" height="${S}" fill="url(#g)"/>${stars}
      <circle cx="${C + VIS * .32}" cy="${C - VIS * .32}" r="62" fill="#fff4cf"/><circle cx="${C + VIS * .32 + 30}" cy="${C - VIS * .32 - 18}" r="56" fill="#1d2353"/>`);
  },
  ocean() {
    const wave = (y, amp, c, o) => `<path d="M0 ${y} ${Array.from({ length: 9 }, (_, i) => `Q ${i * 128 + 64} ${y + (i % 2 ? amp : -amp)} ${(i + 1) * 128} ${y}`).join(" ")} L${S} ${S} L0 ${S}Z" fill="${c}" opacity="${o}"/>`;
    const r = rng(23); let bubbles = "";
    for (let i = 0; i < 12; i++) { const [x, y] = around(r, .32, .6); bubbles += `<circle cx="${x}" cy="${y}" r="${6 + r() * 10}" fill="none" stroke="#fff" stroke-width="4" opacity=".55"/>`; }
    return svg(`<defs>${lin("g", [[0, "#5fe3e0"], [1, "#1546a0"]], 0, 1)}</defs><rect width="${S}" height="${S}" fill="url(#g)"/>
      ${wave(640, 34, "#ffffff", .14)}${wave(720, 30, "#0f3f93", .35)}${wave(800, 26, "#0b2f75", .5)}${bubbles}`);
  },
  sunset() {
    const stripes = Array.from({ length: 6 }, (_, i) => `<rect x="0" y="${640 + i * 26}" width="${S}" height="${10 - i}" fill="#fff" opacity=".18"/>`).join("");
    return svg(`<defs>${lin("g", [[0, "#ffcf7a"], [.45, "#ff7a59"], [.75, "#c83a7a"], [1, "#4b2a7a"]], 0, 1)}${lin("sun", [[0, "#fff3b0"], [1, "#ff9a4a"]], 0, 1)}</defs>
      <rect width="${S}" height="${S}" fill="url(#g)"/>
      <circle cx="${C}" cy="660" r="260" fill="url(#sun)" opacity=".9"/>
      <rect x="0" y="660" width="${S}" height="${S}" fill="#5a2a7a" opacity=".55"/>${stripes}`);
  },
  rose() { // Rose Gold
    return svg(`<defs>${rad("g", [[0, "#5a3634"], [1, "#150c0d"]], .5, .4, .75)}${lin("sheen", [[0, "#f7cfc0", 0], [.5, "#f7cfc0", .35], [1, "#f7cfc0", 0]])}</defs>
      <rect width="${S}" height="${S}" fill="url(#g)"/>
      <rect x="-200" y="${C - 260}" width="${S + 400}" height="70" fill="url(#sheen)" transform="rotate(-35 ${C} ${C})"/>
      <rect x="-200" y="${C + 200}" width="${S + 400}" height="40" fill="url(#sheen)" transform="rotate(-35 ${C} ${C})"/>`);
  }
};

/* ---------- shield styles ---------- */
// Returns a transparent 1024 canvas with the styled shield centred.
const MARK_FILLS = {
  glossy: [lin("f", [[0, "#ffffff"], [.62, "#ffffff"], [1, "#e6e3ee"]], 0, 1)],
  pearl: [lin("f", [[0, "#ffffff"], [.5, "#fbf3ff"], [1, "#e2d6ff"]], 0, 1)],
  chrome: [lin("f", [[0, "#ffffff"], [.22, "#d9d9e6"], [.4, "#9ad7ff"], [.55, "#f4b8ff"], [.7, "#fff4c4"], [.85, "#b7b9c9"], [1, "#ffffff"]])],
  rosegold: [lin("f", [[0, "#fde3d8"], [.35, "#e7a996"], [.6, "#f7cfc0"], [1, "#b9705c"]])],
  frost: [lin("f", [[0, "#ffffff"], [1, "#e7f4ff"]], 0, 1)]
};
async function shield(style, shadowColor = "#000", shadowOpacity = .28) {
  const markPng = await sharp("design/keykeep-mark.svg", { density: 300 }).resize(MARK, MARK).png().toBuffer();
  const cut = async svgText => sharp(Buffer.from(svgText)).composite([{ input: markPng, blend: "dest-in" }]).png().toBuffer();
  const box = body => `<svg xmlns="http://www.w3.org/2000/svg" width="${MARK}" height="${MARK}">${body}</svg>`;
  // Fill: gradient image cut to the shield shape.
  const fill = await cut(box(`<defs>${MARK_FILLS[style][0]}</defs><rect width="${MARK}" height="${MARK}" fill="url(#f)"/>`));
  // Top gloss: a soft white highlight over the upper part of the shield.
  const gloss = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${MARK}" height="${MARK}"><defs>${lin("h", [[0, "#ffffff", .75], [.45, "#ffffff", 0]], 0, 1)}</defs><ellipse cx="${MARK * .5}" cy="${MARK * .12}" rx="${MARK * .55}" ry="${MARK * .4}" fill="url(#h)"/></svg>`))
    .png().toBuffer();
  const glossCut = await sharp(gloss).composite([{ input: markPng, blend: "dest-in" }]).png().toBuffer();
  // Drop shadow: the shield shape tinted dark, blurred and nudged down.
  const shadow = await cut(box(`<rect width="${MARK}" height="${MARK}" fill="${shadowColor}" fill-opacity="${shadowOpacity}"/>`));
  const pad = 80;
  const shadowBlur = await sharp(shadow).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(18).png().toBuffer();
  const off = Math.round((S - MARK) / 2);
  return sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: shadowBlur, left: off - pad, top: off - pad + 22 },
      { input: fill, left: off, top: off },
      { input: glossCut, left: off, top: off }
    ]).png().toBuffer();
}
async function flatShield() {
  const markPng = await sharp("design/keykeep-mark.svg", { density: 300 }).resize(MARK, MARK).png().toBuffer();
  const off = Math.round((S - MARK) / 2);
  return sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: markPng, left: off, top: off }]).png().toBuffer();
}

const STYLE = {
  spring: ["glossy", "#2f7a4a"], summer: ["glossy", "#b4500f"], autumn: ["glossy", "#7a2c0c", .35], winter: ["frost", "#1f4f9a"],
  lavender: ["glossy", "#6a3fd0", .5], graphite: ["chrome", "#000", .6], mint: ["glossy", "#00140f", .55], midnight: ["glossy", "#000", .55],
  ocean: ["glossy", "#06245e", .4], sunset: ["glossy", "#5a1f4a", .4], rose: ["rosegold", "#000", .55]
};

/* ---------- build ---------- */
fs.mkdirSync("src/assets/app-icons", { recursive: true });
const previews = {};
const roundMask = size => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`);
const squircleMask = size => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * .23}"/></svg>`);

for (const icon of icons) {
  let full; // full 1024 composite (background + shield)
  {
    // The default icon uses the same layout as the themed ones (same shield size), but stays flat:
    // a plain white shield on Keykeep orange, without gloss or shadow.
    const isDefault = icon.id === "default";
    const bg = isDefault
      ? await sharp({ create: { width: S, height: S, channels: 4, background: "#ff5a36" } }).png().toBuffer()
      : await sharp(BACKGROUNDS[icon.id]()).png().toBuffer();
    const fg = isDefault ? await flatShield() : await shield(...STYLE[icon.id]);
    full = await sharp(bg).composite([{ input: fg }]).png().toBuffer();
    // The default icon replaces the standard ic_launcher resources used by the IconDefault launcher entry.
    const base = isDefault ? "ic_launcher" : `ic_kk_${icon.id}`;
    // Adaptive layers + legacy icons at every density.
    for (const [density, scale] of Object.entries(DPI)) {
      const dir = path.join(RES, `mipmap-${density}`); fs.mkdirSync(dir, { recursive: true });
      const layer = Math.round(108 * scale), legacy = Math.round(48 * scale);
      await sharp(bg).resize(layer, layer).png().toFile(path.join(dir, `${base}_bg.png`));
      await sharp(fg).resize(layer, layer).png().toFile(path.join(dir, `${base}_fg.png`));
      const visible = await sharp(full).extract({ left: (S - VIS) / 2 | 0, top: (S - VIS) / 2 | 0, width: VIS, height: VIS }).resize(legacy, legacy).png().toBuffer();
      await sharp(visible).composite([{ input: squircleMask(legacy), blend: "dest-in" }]).png().toFile(path.join(dir, `${base}.png`));
      await sharp(visible).composite([{ input: roundMask(legacy), blend: "dest-in" }]).png().toFile(path.join(dir, `${base}_round.png`));
      for (const old of [`${base}_bg.xml`]) fs.rmSync(path.join(RES, "drawable", old), { force: true });
    }
    fs.mkdirSync(path.join(RES, "mipmap-anydpi-v26"), { recursive: true });
    for (const suffix of ["", "_round"]) {
      fs.writeFileSync(path.join(RES, "mipmap-anydpi-v26", `${base}${suffix}.xml`),
`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/${base}_bg" />
    <foreground android:drawable="@mipmap/${base}_fg" />
</adaptive-icon>
`);
    }
  }
  // Picker preview = what a launcher shows (centre 72dp), in a squircle.
  const crop = await sharp(full).extract({ left: (S - VIS) / 2 | 0, top: (S - VIS) / 2 | 0, width: VIS, height: VIS }).png().toBuffer();
  previews[icon.id] = await sharp(crop).resize(256, 256).composite([{ input: squircleMask(256), blend: "dest-in" }]).png().toBuffer();
  await sharp(previews[icon.id]).toFile(`src/assets/app-icons/${icon.id}.png`);
}

// README preview sheet.
const tile = 220, gap = 36, cols = 6, rows = Math.ceil(icons.length / cols);
const layers = [];
for (const [i, icon] of icons.entries()) {
  const x = gap + (i % cols) * (tile + gap), y = gap + Math.floor(i / cols) * (tile + 46 + gap);
  layers.push({ input: await sharp(previews[icon.id]).resize(tile, tile).png().toBuffer(), left: x, top: y });
  layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="40"><text x="50%" y="28" font-family="Segoe UI, Roboto, Arial" font-size="24" font-weight="600" fill="#6e6f76" text-anchor="middle">${icon.name}</text></svg>`), left: x, top: y + tile + 8 });
}
fs.mkdirSync("docs", { recursive: true });
await sharp({ create: { width: cols * tile + (cols + 1) * gap, height: rows * (tile + 46) + (rows + 1) * gap, channels: 4, background: "#f4f2ee" } })
  .composite(layers).png().toFile("docs/app-icons.png");
console.log(`alt icons ok (${icons.length - 1} alternatives)`);
