// Copies the "app" section of src/data/app.config.json (name, id, version, versionCode)
// into every file that needs it, so the config is the only place to change them.
// Runs automatically before every web build (npm run web / sync / apk), or on its own: npm run config
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const configPath = path.join(root, "src", "data", "app.config.json");

function fail(message) {
  throw new Error(`app.config.json: ${message}`);
}

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const app = config.app || fail('missing the "app" section');
const { name, id, version, versionCode } = app;

if (typeof name !== "string" || !name.trim()) fail('"app.name" must be a non-empty text');
if (/[<>&"]/.test(name)) fail('"app.name" can\'t contain < > & or "');
if (typeof id !== "string" || !/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(id)) {
  fail('"app.id" must look like com.company.app (letters, digits, underscores, at least one dot)');
}
if (typeof version !== "string" || !/^\d+\.\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  fail('"app.version" must look like 1.2.3 (or 1.2.3.4 for a small fix release)');
}
// npm only accepts three-part versions: a fourth part (0.6.1.1) is written as build metadata (0.6.1+1).
const npmVersion = version.replace(/^(\d+\.\d+\.\d+)\.(\d+)/, "$1+$2");
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
  fail('"app.versionCode" must be a whole number of at least 1 (raise it by 1 for every release)');
}

const changed = [];
function update(relative, transform) {
  const file = path.join(root, relative);
  if (!fs.existsSync(file)) return;
  const before = fs.readFileSync(file, "utf8");
  const after = transform(before);
  if (after !== before) {
    fs.writeFileSync(file, after);
    changed.push(relative);
  }
}
function replaceOnce(text, pattern, replacement, file) {
  if (!pattern.test(text)) fail(`couldn't find ${pattern} in ${file}`);
  return text.replace(pattern, replacement);
}
// Only rewrites a JSON file when a value actually changes, so its formatting is left alone otherwise.
const editJson = (relative, edit) => update(relative, text => {
  const data = JSON.parse(text);
  const before = JSON.stringify(data);
  edit(data);
  return JSON.stringify(data) === before ? text : JSON.stringify(data, null, 2) + "\n";
});

editJson("package.json", data => { data.version = npmVersion; });
editJson("package-lock.json", data => {
  data.version = npmVersion;
  if (data.packages?.[""]) data.packages[""].version = npmVersion;
});
editJson("capacitor.config.json", data => { data.appId = id; data.appName = name; });

const gradle = "android/app/build.gradle";
update(gradle, text => {
  text = replaceOnce(text, /(\bapplicationId\s+)"[^"]*"/, `$1"${id}"`, gradle);
  text = replaceOnce(text, /(\bversionCode\s+)\d+/, `$1${versionCode}`, gradle);
  return replaceOnce(text, /(\bversionName\s+)"[^"]*"/, `$1"${version}"`, gradle);
});

const strings = "android/app/src/main/res/values/strings.xml";
update(strings, text => {
  for (const [key, value] of [["app_name", name], ["title_activity_main", name], ["package_name", id], ["custom_url_scheme", id]]) {
    text = replaceOnce(text, new RegExp(`(<string name="${key}">)[^<]*(</string>)`), `$1${value}$2`, strings);
  }
  return text;
});

update("src/index.html", text => text
  .replace(/(<title>)[^<]*(<\/title>)/, `$1${name}$2`)
  .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*(")/, `$1${name}$2`));
editJson("src/manifest.webmanifest", data => { data.short_name = name; });

console.log(`app.config.json: ${name} ${version} (${versionCode}), ${id}` +
  (changed.length ? ` → updated ${changed.join(", ")}` : " (all files up to date)"));
