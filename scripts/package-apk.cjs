const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const version = require(path.join(root, "package.json")).version;
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error(`Expected a semantic app version in package.json, received "${version}".`);
}
const androidBuild = fs.readFileSync(path.join(root, "android", "app", "build.gradle"), "utf8");
const androidVersion = androidBuild.match(/\bversionName\s+"([^"]+)"/)?.[1];
const androidVersionCode = Number(androidBuild.match(/\bversionCode\s+(\d+)/)?.[1]);
if (androidVersion !== version || !Number.isSafeInteger(androidVersionCode) || androidVersionCode < 1) {
  throw new Error(`Android version metadata must match package.json (${version}) and include a positive versionCode.`);
}

const source = path.join(root, "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk");
const outputDirectory = path.join(root, "build");
const destination = path.join(outputDirectory, `keykeep-${version}.apk`);

if (!fs.existsSync(source)) {
  throw new Error(`Android APK not found at ${source}. Build the Android debug APK first.`);
}
fs.mkdirSync(outputDirectory, { recursive: true });

try {
  fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
} catch (error) {
  if (error.code === "EEXIST") {
    throw new Error(`Refusing to overwrite ${destination}. Increment the app version before building again.`);
  }
  throw error;
}

const digest = crypto.createHash("sha256").update(fs.readFileSync(destination)).digest("hex");
console.log(`Created ${path.relative(root, destination)} (${digest})`);
