// Writes js/firebase-config.js for the account page: from the FIREBASE_WEB_CONFIG secret on GitHub Actions,
// or locally from ../src/data/firebase.config.json (neither is committed). Firebase web settings are not secret,
// but the project keeps them out of git.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
const local = new URL("../src/data/firebase.config.json", import.meta.url);
const json = process.env.FIREBASE_WEB_CONFIG || (existsSync(local) ? readFileSync(local, "utf8") : "");
if (!json) { console.warn("No Firebase config: the account page will show 'Accounts can't be reached'."); process.exit(0); }
const { apiKey, authDomain, projectId, appId } = JSON.parse(json);
writeFileSync(new URL("./js/firebase-config.js", import.meta.url), `export default ${JSON.stringify({ apiKey, authDomain, projectId, appId })};\n`);
console.log("Wrote js/firebase-config.js");
