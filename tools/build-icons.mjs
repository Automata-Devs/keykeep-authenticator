// Builds all app icons from design/keykeep-mark.svg (white shield + key on transparent).
import sharp from "sharp";
import fs from "node:fs";

const ORANGE = "#ff5a36";
const mark = fs.readFileSync("design/keykeep-mark.svg", "utf8");

// icon.svg (web favicon / in-app logo): orange square behind the mark.
fs.writeFileSync("src/assets/icon.svg", mark.replace(/(<svg[^>]*>)/, `$1\n\t<rect width="1080" height="1080" fill="${ORANGE}"/>`));

const png = (file, size) => sharp(file, { density: 300 }).resize(size, size).png();
await png("src/assets/icon.svg", 1024).toFile("design/icon-only.png");

// Adaptive-icon foreground: mark at ~62% so it stays inside Android's safe zone.
const fg = await png("design/keykeep-mark.svg", 640).toBuffer();
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: fg, gravity: "center" }]).png().toFile("design/icon-foreground.png");
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: ORANGE } }).png().toFile("design/icon-background.png");

// Splash: rounded icon centred on the app background colours.
const rounded = await png("src/assets/icon.svg", 360)
  .composite([{ input: Buffer.from('<svg width="360" height="360"><rect width="360" height="360" rx="90"/></svg>'), blend: "dest-in" }])
  .toBuffer();
for (const [name, bg] of [["splash", "#f4f2ee"], ["splash-dark", "#111214"]]) {
  await sharp({ create: { width: 2732, height: 2732, channels: 4, background: bg } })
    .composite([{ input: rounded, gravity: "center" }]).png().toFile(`design/${name}.png`);
}
// Notification icon (status bar): the white mark on transparent, so Android shows the shield with the key cut out.
for (const [dpi, size] of [["mdpi", 24], ["hdpi", 36], ["xhdpi", 48], ["xxhdpi", 72], ["xxxhdpi", 96]]) {
  fs.mkdirSync(`android/app/src/main/res/drawable-${dpi}`, { recursive: true });
  await png("design/keykeep-mark.svg", size).toFile(`android/app/src/main/res/drawable-${dpi}/ic_stat_keykeep.png`);
}
console.log("icons ok");
