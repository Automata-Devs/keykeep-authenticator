// Bundles the parts of the Firebase JS SDK and of Motion (animations) that Keykeep uses into local
// ES modules in src/vendor/, so the app needs no bundler and never loads code from the internet.
// Run after updating the `firebase` or `motion` package:  npm run vendor
const path = require("node:path");
const fs = require("node:fs");
const esbuild = require("esbuild");

const root = path.resolve(__dirname, "..");
const firebase = `
export { initializeApp } from "firebase/app";
export {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithCredential, signOut,
  sendPasswordResetEmail, deleteUser, reauthenticateWithCredential, EmailAuthProvider, GoogleAuthProvider,
  onAuthStateChanged
} from "firebase/auth";
export { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
`;

// Motion: the small animate() (Web Animations API) plus spring easing.
const motion = `
export { animate } from "motion/mini";
export { spring } from "motion";
`;

for (const [name, contents] of Object.entries({ firebase, motion })) {
  esbuild.build({
    stdin: { contents, resolveDir: root, sourcefile: `${name}-entry.js` },
    bundle: true,
    format: "esm",
    minify: true,
    target: "es2020",
    legalComments: "eof",
    // Motion has no licence comments in its code, so its MIT licence goes on top of the file.
    banner: name === "motion" ? { js: `/*! ${fs.readFileSync(path.join(root, "node_modules/motion/LICENSE.md"), "utf8").trim().replace(/\*\//g, "")} */` } : undefined,
    outfile: path.join(root, "src", "vendor", `${name}.js`),
    logLevel: "info"
  }).catch(() => process.exit(1));
}
