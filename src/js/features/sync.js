// Keykeep accounts and end-to-end encrypted sync (Firebase Authentication + Firestore).
//
// What is synced: accounts, categories and deletions ("tombstones"). Settings stay per device.
// How: the vault is encrypted on the device with a key derived from the account password
// (Google users choose a separate sync password), and stored as ciphertext in vaults/{uid}.
// Firebase is only loaded when src/data/firebase.config.json is filled in.
import { FEATURES, TIMINGS } from "../core/config.js";
import { decryptJson, deriveKey, encryptJson, exportKey, importKey, randomB64, ITERATIONS } from "../core/crypto.js";
import { t } from "../core/i18n.js";
import { P } from "../core/platform.js";
import { passwordLimit, takeResetEmail, takeSync, waitText } from "../core/ratelimit.js";
import { S, save, saveHooks, secure } from "../core/state.js";

const KEY_STORE = "keykeep.syncKey";
const TOMBSTONE_TTL = TIMINGS.forgetDeletionsAfter; // timings.forgetDeletionsAfterDays in app.config.json
const UPLOAD_DELAY = TIMINGS.syncUploadDelay;

/** Public sync status, read by the account page and settings. */
export const account = {
  configured: false, // Firebase config present in this build
  ready: false,      // auth state known
  user: null,        // { uid, email, google }
  needsPassword: false, // signed in with Google (or data from another password) and no sync key yet
  syncing: false,
  lastSynced: null,
  error: null
};

let fb, auth, db, config;
let syncKey = null, salt = null;
let snapshot = new Map();
let uploadTimer = null, lastUploaded = "", busySigningIn = false;
let onRemoteChange = () => {};
const listeners = new Set();
export const onAccountChange = fn => listeners.add(fn);
const notify = () => listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

/* ---------- start ---------- */
export async function initSync({ onChange } = {}) {
  if (onChange) onRemoteChange = onChange;
  S.tombstones ||= {};
  takeSnapshot();
  saveHooks.push(trackChanges);

  if (!FEATURES.sync) { account.ready = true; return; } // turned off in app.config.json
  try { config = await (await fetch("data/firebase.config.json")).json(); } catch { config = null; }
  if (!config?.apiKey || !config?.projectId) { account.ready = true; return; } // accounts not set up in this build
  account.configured = true;
  try {
    fb = await import("../../vendor/firebase.js");
    const app = fb.initializeApp({ apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId, appId: config.appId });
    auth = fb.initializeAuth(app, { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence] });
    db = fb.getFirestore(app);
  } catch (error) {
    console.error("Could not start Keykeep accounts.", error);
    account.configured = false; account.ready = true; notify();
    return;
  }
  fb.onAuthStateChanged(auth, async user => {
    account.user = user ? { uid: user.uid, email: user.email, google: user.providerData.some(p => p.providerId === "google.com") } : null;
    account.ready = true;
    if (!user) { syncKey = null; salt = null; account.needsPassword = false; notify(); return; }
    if (busySigningIn) return notify(); // the sign-in flow handles keys itself
    const stored = await loadKey(user.uid);
    if (stored) { syncKey = await importKey(stored.key); salt = stored.salt; account.needsPassword = false; notify(); await pull(); }
    else { account.needsPassword = true; notify(); }
  });
}

/* ---------- change tracking ---------- */
const strip = ({ updatedAt, ...rest }) => JSON.stringify(rest);
function takeSnapshot() {
  snapshot = new Map([
    ...S.accounts.map(a => ["a:" + a.id, strip(a)]),
    ...S.groups.map(g => ["g:" + g.id, strip(g)])
  ]);
}
// Runs on every save(): stamps changed items, records deletions, schedules an upload.
function trackChanges() {
  const now = Date.now(), seen = new Set();
  S.tombstones ||= {};
  for (const [prefix, list] of [["a:", S.accounts], ["g:", S.groups]]) {
    for (const item of list) {
      const key = prefix + item.id;
      seen.add(key);
      if (snapshot.get(key) !== strip(item)) item.updatedAt = now;
    }
  }
  for (const key of snapshot.keys()) if (!seen.has(key)) S.tombstones[key] = now;
  takeSnapshot();
  if (account.user && syncKey) scheduleUpload();
}

/** Call after erasing all local data, so the erase isn't synced as deletions. */
export function resetTracking() {
  S.tombstones = {};
  takeSnapshot();
}

/* ---------- merge ---------- */
function mergeLists(local, remote, prefix, tombstones) {
  const map = new Map(), order = [];
  for (const item of local) { map.set(item.id, item); order.push(item.id); }
  for (const item of remote) {
    const current = map.get(item.id);
    if (!current) { map.set(item.id, item); order.push(item.id); }
    else if ((item.updatedAt || 0) > (current.updatedAt || 0)) map.set(item.id, item);
  }
  return order.map(id => map.get(id)).filter(item => !((tombstones[prefix + item.id] || 0) >= (item.updatedAt || 0) && tombstones[prefix + item.id]));
}

export function merge(local, remote) {
  const now = Date.now(), tombstones = {};
  for (const source of [local.tombstones || {}, remote.tombstones || {}]) {
    for (const [key, at] of Object.entries(source)) if (now - at < TOMBSTONE_TTL) tombstones[key] = Math.max(tombstones[key] || 0, at);
  }
  const groups = mergeLists(local.groups || [], remote.groups || [], "g:", tombstones);
  let accounts = mergeLists(local.accounts || [], remote.accounts || [], "a:", tombstones);
  // The same key added separately on two devices: keep the most recently changed copy.
  const bySecret = new Map();
  for (const a of accounts) {
    const k = String(a.secret).toUpperCase().replace(/[\s=-]/g, "");
    const other = bySecret.get(k);
    if (!other || (a.updatedAt || 0) > (other.updatedAt || 0)) bySecret.set(k, a);
  }
  const keep = new Set(bySecret.values());
  accounts = accounts.filter(a => keep.has(a));
  const groupIds = new Set(groups.map(g => g.id));
  for (const a of accounts) if (a.group && !groupIds.has(a.group)) a.group = null;
  return { accounts, groups, tombstones };
}

const vaultOf = state => ({ accounts: state.accounts, groups: state.groups, tombstones: state.tombstones || {} });
const vaultRef = () => fb.doc(db, "vaults", account.user.uid);

/* ---------- pull / upload ---------- */
async function pull() {
  if (!account.user || !syncKey) return;
  account.syncing = true; account.error = null; notify();
  try {
    const snap = await fb.getDoc(vaultRef());
    if (snap.exists()) {
      let remote;
      try { remote = await decryptJson(syncKey, snap.data()); }
      catch { account.needsPassword = true; syncKey = null; await clearKey(); account.error = "password"; return; }
      apply(merge(vaultOf(S), remote));
    }
    await upload();
    account.lastSynced = Date.now();
  } catch (error) {
    console.error("Sync failed.", error);
    account.error = "network";
  } finally {
    account.syncing = false; notify();
  }
}

function apply(merged) {
  const before = JSON.stringify(vaultOf(S));
  if (JSON.stringify(merged) === before) return;
  S.accounts = merged.accounts; S.groups = merged.groups; S.tombstones = merged.tombstones;
  takeSnapshot(); // merged items keep their timestamps
  save();
  onRemoteChange();
}

async function upload(force = false) {
  if (!account.user || !syncKey) return;
  const vault = vaultOf(S), json = JSON.stringify(vault);
  if (!force && json === lastUploaded) return;
  const { iv, data } = await encryptJson(syncKey, vault);
  await fb.setDoc(vaultRef(), { v: 1, kdf: "PBKDF2-SHA256", iterations: ITERATIONS, salt, iv, data, updatedAt: fb.serverTimestamp() });
  lastUploaded = json;
  account.lastSynced = Date.now();
}

function scheduleUpload() {
  clearTimeout(uploadTimer);
  uploadTimer = setTimeout(async () => {
    try { await upload(); account.error = null; } catch (error) { console.error("Upload failed.", error); account.error = "network"; }
    notify();
  }, UPLOAD_DELAY);
}

/** Pull and merge now (e.g. when the app is opened again). At most limits.syncsPerMinute times a minute. */
export const syncNow = () => takeSync() ? Promise.resolve() : pull();

/* ---------- sync key storage (on-device, encrypted on Android) ---------- */
async function storeKey(uid) {
  const value = JSON.stringify({ uid, key: await exportKey(syncKey), salt });
  if (secure()) await secure().internalSetItem({ prefixedKey: KEY_STORE, data: value });
  else localStorage.setItem(KEY_STORE, value);
}
async function loadKey(uid) {
  try {
    const raw = secure() ? (await secure().internalGetItem({ prefixedKey: KEY_STORE })).data : localStorage.getItem(KEY_STORE);
    const parsed = raw && (typeof raw === "string" ? JSON.parse(raw) : raw);
    return parsed?.uid === uid ? parsed : null;
  } catch { return null; }
}
async function clearKey() {
  if (secure()) await secure().internalRemoveItem({ prefixedKey: KEY_STORE }).catch(() => {});
  else localStorage.removeItem(KEY_STORE);
}

/* ---------- unlocking the vault with a password ---------- */
// Returns "ok", "wrong" (existing vault uses another password) or throws on network errors.
async function unlockVault(password, { replace = false } = {}) {
  const snap = await fb.getDoc(vaultRef());
  if (snap.exists() && !replace) {
    const doc = snap.data();
    const key = await deriveKey(password, doc.salt, doc.iterations || ITERATIONS);
    let remote;
    try { remote = await decryptJson(key, doc); } catch { return "wrong"; }
    syncKey = key; salt = doc.salt;
    await storeKey(account.user.uid);
    apply(merge(vaultOf(S), remote));
  } else {
    // New vault (or replacing one whose password was lost): encrypt this device's data.
    salt = randomB64(16);
    syncKey = await deriveKey(password, salt);
    await storeKey(account.user.uid);
  }
  account.needsPassword = false;
  await upload(true);
  account.lastSynced = Date.now();
  notify();
  return "ok";
}

/* ---------- password rate limit ----------
   After limits.passwordTriesBeforeWait wrong passwords, each next try has to wait longer
   (limits.passwordWaitSeconds, doubling up to limits.passwordMaxWaitMinutes). */
const WRONG_PASSWORD = new Set(["auth/invalid-credential", "auth/invalid-login-credentials", "auth/wrong-password", "auth/user-not-found"]);
async function withPasswordLimit(fn) {
  const limit = passwordLimit(), wait = limit.wait();
  if (wait) throw Object.assign(new Error(t("sync.tooManyPasswords", { wait: waitText(wait) })), { code: "keykeep/rate-limited" });
  try {
    const result = await fn();
    if (result === "wrong") limit.fail(); else limit.reset();
    return result;
  } catch (error) {
    if (WRONG_PASSWORD.has(error?.code)) limit.fail();
    throw error;
  }
}

/** For Google users and after a password reset: unlock (or create) the vault with a password. */
export function setSyncPassword(password, options) {
  return withPasswordLimit(async () => {
    account.error = null;
    const result = await unlockVault(password, options);
    notify();
    return result;
  });
}

/** True if this account already has synced data in the cloud. */
export async function hasRemoteVault() {
  return (await fb.getDoc(vaultRef())).exists();
}

/* ---------- account actions ---------- */
async function withSignIn(fn) {
  busySigningIn = true;
  try { return await fn(); } finally { busySigningIn = false; }
}

export function createAccount(email, password) {
  return withSignIn(async () => {
    await fb.createUserWithEmailAndPassword(auth, email, password);
    return unlockVault(password, { replace: true });
  });
}

export function signIn(email, password) {
  return withPasswordLimit(() => withSignIn(async () => {
    await fb.signInWithEmailAndPassword(auth, email, password);
    return unlockVault(password); // "wrong" if the password was reset since the data was synced
  }));
}

export function signInWithGoogle() {
  return withSignIn(async () => {
    if (!P.SocialLogin) throw Object.assign(new Error(t("auth.googleAndroidOnly")), { code: "keykeep/google-unavailable" });
    await P.SocialLogin.initialize({ google: { webClientId: config.googleWebClientId } });
    const { result } = await P.SocialLogin.login({ provider: "google", options: {} });
    if (!result?.idToken) throw Object.assign(new Error(t("auth.googleCancelled")), { code: "keykeep/cancelled" });
    await fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(result.idToken));
    const stored = await loadKey(auth.currentUser.uid);
    if (stored) { syncKey = await importKey(stored.key); salt = stored.salt; account.needsPassword = false; await pull(); }
    else account.needsPassword = true;
    notify();
    return account.needsPassword ? "needs-password" : "ok";
  });
}

/** At most limits.resetEmailsPerHour reset emails an hour. */
export function resetPassword(email) {
  const wait = takeResetEmail();
  if (wait) return Promise.reject(Object.assign(new Error(t("sync.tooManyResets", { wait: waitText(wait) })), { code: "keykeep/rate-limited" }));
  return fb.sendPasswordResetEmail(auth, email);
}

/** Signs out. Codes stay on this device. */
export async function signOut() {
  clearTimeout(uploadTimer);
  try { if (account.user && syncKey) await upload(); } catch {}
  await clearKey();
  syncKey = null; salt = null; lastUploaded = "";
  if (auth) await fb.signOut(auth);
  if (P.SocialLogin) P.SocialLogin.logout({ provider: "google" }).catch(() => {});
}

/** Deletes the synced data and the account. Codes stay on this device. */
export async function deleteAccount({ password } = {}) {
  const user = auth.currentUser;
  if (password) await withPasswordLimit(() => fb.reauthenticateWithCredential(user, fb.EmailAuthProvider.credential(user.email, password)));
  else if (account.user.google && P.SocialLogin) {
    const { result } = await P.SocialLogin.login({ provider: "google", options: {} });
    await fb.reauthenticateWithCredential(user, fb.GoogleAuthProvider.credential(result.idToken));
  }
  clearTimeout(uploadTimer);
  await fb.deleteDoc(vaultRef());
  await fb.deleteUser(user);
  await clearKey();
  syncKey = null; salt = null; lastUploaded = "";
}

/** Human-readable messages for Firebase errors. */
export function authMessage(error) {
  const code = error?.code || "";
  const key = {
    "auth/invalid-email": "auth.invalidEmail",
    "auth/invalid-credential": "auth.wrongCredentials",
    "auth/invalid-login-credentials": "auth.wrongCredentials",
    "auth/wrong-password": "auth.wrongCredentials",
    "auth/user-not-found": "auth.wrongCredentials",
    "auth/email-already-in-use": "auth.emailInUse",
    "auth/weak-password": "auth.weakPassword",
    "auth/too-many-requests": "auth.tooManyRequests",
    "auth/network-request-failed": "auth.offline",
    "auth/requires-recent-login": "auth.recentLogin",
    "keykeep/google-unavailable": "auth.googleAndroidOnly",
    "keykeep/cancelled": "auth.googleCancelled"
  }[code];
  return key ? t(key) : error?.message || t("auth.generic");
}
