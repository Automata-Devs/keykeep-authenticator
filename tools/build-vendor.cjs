// Bundles the parts of the Firebase JS SDK that Keykeep uses into one local ES module,
// src/vendor/firebase.js, so the app needs no bundler and never loads code from the internet.
// Run after updating the `firebase` package:  npm run vendor
const path = require("node:path");
const esbuild = require("esbuild");

const root = path.resolve(__dirname, "..");
const entry = `
export { initializeApp } from "firebase/app";
export {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithCredential, signOut,
  sendPasswordResetEmail, deleteUser, reauthenticateWithCredential, EmailAuthProvider, GoogleAuthProvider,
  onAuthStateChanged
} from "firebase/auth";
export { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
`;

esbuild.build({
  stdin: { contents: entry, resolveDir: root, sourcefile: "firebase-entry.js" },
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2020",
  legalComments: "eof",
  outfile: path.join(root, "src", "vendor", "firebase.js"),
  logLevel: "info"
}).catch(() => process.exit(1));
