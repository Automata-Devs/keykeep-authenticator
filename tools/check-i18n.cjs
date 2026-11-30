// Checks the translations in src/i18n/: every key used in the code exists in en.json, every language
// has every key, and placeholders like {name} match English. Run: npm run i18n:check
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const dir = path.join(root, "src", "i18n");
const en = JSON.parse(fs.readFileSync(path.join(dir, "en.json"), "utf8"));
const problems = [];

// Keys used in the code: t("…"), data-i18n="…", data-i18n-attr="attr:…", and keys stored in tables.
const used = new Set();
function scan(folder) {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) { if (entry.name !== "vendor") scan(file); continue; }
    if (!/\.(js|html)$/.test(entry.name)) continue;
    const text = fs.readFileSync(file, "utf8");
    // A local variable called "t" would hide the translation function t() in that scope.
    if (/import \{[^}]*\bt\b[^}]*\} from "[^"]*i18n\.js"/.test(text)) {
      text.split("\n").forEach((line, i) => {
        if (/\b(const|let|var)\s+t\s*=/.test(line)) problems.push(`${path.relative(root, file)}:${i + 1}: local "t" hides the translation function t()`);
      });
    }
    for (const m of text.matchAll(/\b[tT]\(\s*"([a-zA-Z]+\.[a-zA-Z0-9.]+)"/g)) used.add(m[1]);
    for (const m of text.matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
    for (const m of text.matchAll(/data-i18n-attr="([^"]+)"/g)) {
      for (const pair of m[1].split(",")) {
        const key = pair.split(":")[1]?.trim();
        if (key && /^[a-zA-Z]+\.[a-zA-Z0-9.]+$/.test(key)) used.add(key);
      }
    }
    for (const m of text.matchAll(/"((?:page|guide|font|legal|list|update|settings)\.[a-zA-Z]+)"/g)) used.add(m[1]);
  }
}
scan(path.join(root, "src"));
for (const key of used) if (!(key in en)) problems.push(`en.json: missing "${key}" (used in the code)`);

const forms = value => typeof value === "object" ? Object.values(value) : [value];
const placeholders = value => new Set(forms(value).flatMap(s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1])));

const files = fs.readdirSync(dir).filter(f => f.endsWith(".json") && f !== "en.json");
for (const file of files) {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")); }
  catch (error) { problems.push(`${file}: invalid JSON (${error.message})`); continue; }
  for (const [key, value] of Object.entries(en)) {
    if (!(key in data)) { problems.push(`${file}: missing "${key}"`); continue; }
    const want = placeholders(value), have = placeholders(data[key]);
    for (const p of want) if (!have.has(p) && p !== "count") problems.push(`${file}: "${key}" is missing {${p}}`);
    for (const p of have) if (!want.has(p)) problems.push(`${file}: "${key}" has unknown {${p}}`);
    if (typeof value === "object" && typeof data[key] === "object" && !("other" in data[key])) problems.push(`${file}: "${key}" needs an "other" form`);
  }
  for (const key of Object.keys(data)) if (!(key in en)) problems.push(`${file}: extra key "${key}"`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`i18n: ${Object.keys(en).length} texts, ${files.length + 1} languages, ${used.size} keys used in the code — all OK`);
