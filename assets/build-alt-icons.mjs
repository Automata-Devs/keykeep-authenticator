// Generates the alternative launcher icons listed in app-icons.json.
// Every icon uses the same white shield + key (assets/keykeep-mark.svg) on its own colour gradient.
//
//  - Android 8+: adaptive icons (shared foreground + a gradient drawable per icon)
//  - Android 7:  legacy square and round PNGs at every density
//  - In-app picker previews use the same colours via CSS, plus mark.svg.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const icons = JSON.parse(fs.readFileSync("app-icons.json", "utf8"));
const res = "android/app/src/main/res";
const DENSITIES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

const markPng = size => sharp("assets/keykeep-mark.svg", { density: 300 }).resize(size, size).png().toBuffer();
const gradientSvg = ([a, b], size, round) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    ${round ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="url(#g)"/>` : `<rect width="${size}" height="${size}" rx="${size * 0.22}" fill="url(#g)"/>`}
  </svg>`);

// Web copy of the white mark for the in-app icon picker.
fs.copyFileSync("assets/keykeep-mark.svg", "mark.svg");

for (const icon of icons) {
  if (icon.id === "default") continue; // the default icon is ic_launcher, built by `npm run icons`
  const base = `ic_kk_${icon.id}`;

  // Adaptive background: a simple diagonal gradient drawable.
  fs.mkdirSync(path.join(res, "drawable"), { recursive: true });
  fs.writeFileSync(path.join(res, "drawable", `${base}_bg.xml`),
`<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient android:angle="315" android:startColor="${icon.colors[0]}" android:endColor="${icon.colors[1]}" android:type="linear" />
</shape>
`);
  fs.mkdirSync(path.join(res, "mipmap-anydpi-v26"), { recursive: true });
  for (const suffix of ["", "_round"]) {
    fs.writeFileSync(path.join(res, "mipmap-anydpi-v26", `${base}${suffix}.xml`),
`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/${base}_bg" />
    <foreground>
        <inset android:drawable="@mipmap/ic_launcher_foreground" android:inset="16.7%" />
    </foreground>
</adaptive-icon>
`);
  }

  // Legacy PNGs (Android 7).
  for (const [density, size] of Object.entries(DENSITIES)) {
    const dir = path.join(res, `mipmap-${density}`);
    fs.mkdirSync(dir, { recursive: true });
    const mark = await markPng(Math.round(size * 0.62));
    for (const round of [false, true]) {
      await sharp(gradientSvg(icon.colors, size, round))
        .composite([{ input: mark, gravity: "center" }])
        .png().toFile(path.join(dir, `${base}${round ? "_round" : ""}.png`));
    }
  }
}

// A preview sheet of every icon, for the README.
const tile = 220, gap = 36, cols = 6, rows = Math.ceil(icons.length / cols);
const sheetW = cols * tile + (cols + 1) * gap, sheetH = rows * (tile + 46) + (rows + 1) * gap;
const mark = await markPng(Math.round(tile * 0.62));
const layers = [];
for (const [i, icon] of icons.entries()) {
  const x = gap + (i % cols) * (tile + gap), y = gap + Math.floor(i / cols) * (tile + 46 + gap);
  layers.push({ input: await sharp(gradientSvg(icon.colors, tile, false)).composite([{ input: mark, gravity: "center" }]).png().toBuffer(), left: x, top: y });
  layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="40"><text x="50%" y="28" font-family="Segoe UI, Roboto, Arial" font-size="24" font-weight="600" fill="#6e6f76" text-anchor="middle">${icon.name}</text></svg>`), left: x, top: y + tile + 8 });
}
fs.mkdirSync("docs", { recursive: true });
await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: "#f4f2ee" } }).composite(layers).png().toFile("docs/app-icons.png");

console.log(`alt icons ok (${icons.length - 1} alternatives)`);
