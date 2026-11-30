// Prepares www/ (the folder Capacitor packages into the Android app) from src/.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const src = path.join(root, "src");
const www = path.join(root, "www");

// Copy name, id and version from src/data/app.config.json into package.json, Android, etc.
require("./apply-config.cjs");
// fonts.css is generated from the font folders.
require("./build-fonts.cjs");

fs.rmSync(www, { recursive: true, force: true });
fs.cpSync(src, www, { recursive: true });
// Legal documents shipped with the app.
for (const doc of ["PRIVACY.md", "TERMS.md", "THIRD_PARTY_NOTICES.md"]) fs.copyFileSync(path.join(root, doc), path.join(www, doc));

console.log(`www/ ready (${fs.readdirSync(www).length} entries)`);
