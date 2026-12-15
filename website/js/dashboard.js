// The dashboard: sign in with a Keykeep account, unlock the synced vault (Firestore "vaults/{uid}")
// with the sync password, and show live TOTP codes. Read-only. Decryption happens in this browser
// with the same PBKDF2 + AES-GCM scheme as the app (src/js/core/crypto.js); the password, key and
// codes are never sent anywhere and are only kept in memory until the vault locks.
import { loadFirebase } from "./firebase.js";

const $ = s => document.querySelector(s);
const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
const SECTIONS = ["#loading", "#signed-out", "#locked", "#empty", "#vault", "#unavailable"];
const only = id => { for (const s of SECTIONS) show(s, s === id); show("#sign-out", ["#locked", "#empty", "#vault"].includes(id)); show("#lock", id === "#vault"); };
const LOCK_AFTER = 5 * 60_000;

const MESSAGES = {
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/invalid-login-credentials": "Wrong email or password.",
  "auth/wrong-password": "Wrong password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
  "auth/cancelled-popup-request": "Google sign-in was closed before it finished.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/unauthorized-domain": "Google sign-in isn't set up for this website yet. Use email and password for now.",
};
const message = e => MESSAGES[e?.code] || e?.message || "Something went wrong. Try again.";
const fail = (el, text) => { $(el).textContent = text; show(el); };
const busy = async (button, fn) => { button.disabled = true; try { await fn(); } finally { button.disabled = false; } };

/* ---------- crypto (same as src/js/core/crypto.js and totp.js) ---------- */
const fromB64 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
async function decryptVault(password, doc) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: fromB64(doc.salt), iterations: doc.iterations || 600_000 },
    material, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(doc.iv) }, key, fromB64(doc.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
function decodeBase32(secret) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of String(secret).toUpperCase().replace(/[\s=-]/g, "")) bits += A.indexOf(ch).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return new Uint8Array(bytes);
}
async function totp(a) {
  const period = a.period || 30, digits = a.digits || 6;
  a.hmac ||= await crypto.subtle.importKey("raw", decodeBase32(a.secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const msg = new ArrayBuffer(8);
  new DataView(msg).setUint32(4, Math.floor(Date.now() / 1000 / period));
  const d = new Uint8Array(await crypto.subtle.sign("HMAC", a.hmac, msg));
  const o = d[d.length - 1] & 15;
  const bin = ((d[o] & 127) << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}
const fmt = c => c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c;

/* ---------- vault ---------- */
let accounts = [], vaultDoc = null, lastActive = Date.now(), pendingPassword = null;

function lock() {
  accounts = []; $("#list").replaceChildren(); $("#search").value = "";
  $("#unlock-form").reset(); show("#unlock-error", false);
  if (vaultDoc) only("#locked");
}

async function unlock(password) {
  const vault = await decryptVault(password, vaultDoc); // throws on a wrong password
  const groups = new Map((vault.groups || []).map(g => [g.id, g.name]));
  accounts = (vault.accounts || []).filter(a => a.secret).map(a => ({ ...a, groupName: groups.get(a.group) || "" }));
  render();
  lastActive = Date.now();
  only("#vault");
  tick();
}

function render() {
  const list = $("#list");
  list.replaceChildren(...accounts.map(a => {
    const li = document.createElement("li");
    li.className = "flex items-center gap-4 rounded-3xl bg-card p-4 shadow-sm sm:p-5";
    li.innerHTML = `<div class="min-w-0 flex-1">
        <p class="truncate font-bold"></p><p class="truncate text-sm text-muted"></p>
        <p class="code mt-1 font-mono text-2xl font-bold tracking-wider text-accent tabular-nums">··· ···</p>
      </div>
      <span class="left w-8 text-right text-sm font-semibold text-muted tabular-nums"></span>
      <button type="button" class="copy rounded-2xl bg-soft px-4 py-2.5 text-sm font-semibold hover:bg-line">Copy</button>`;
    const [name, sub] = li.querySelectorAll("p");
    name.textContent = a.issuer || a.account || "Unnamed";
    sub.textContent = [a.issuer ? a.account : "", a.groupName].filter(Boolean).join(" · ");
    li.querySelector(".copy").addEventListener("click", async e => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(await totp(a)); b.textContent = "Copied"; }
      catch { b.textContent = "Can't copy"; }
      setTimeout(() => { b.textContent = "Copy"; }, 1500);
    });
    a.row = li;
    return li;
  }));
  filter();
}

function filter() {
  const q = $("#search").value.trim().toLowerCase();
  let shown = 0;
  for (const a of accounts) {
    const on = !q || [a.issuer, a.account, a.groupName].some(v => String(v || "").toLowerCase().includes(q));
    a.row.classList.toggle("hidden", !on); shown += on;
  }
  show("#no-results", accounts.length > 0 && !shown);
  if (!accounts.length) { const li = document.createElement("li"); li.className = "text-center text-sm text-muted"; li.textContent = "Your synced vault has no accounts yet."; $("#list").append(li); }
}

async function tick() {
  if (!accounts.length) return;
  if (Date.now() - lastActive > LOCK_AFTER) return lock();
  const now = Date.now() / 1000;
  for (const a of accounts) {
    const period = a.period || 30;
    try { a.row.querySelector(".code").textContent = fmt(await totp(a)); }
    catch { a.row.querySelector(".code").textContent = "Invalid key"; }
    a.row.querySelector(".left").textContent = Math.ceil(period - (now % period)) + "s";
  }
}
setInterval(tick, 1000);
for (const type of ["pointerdown", "keydown", "scroll", "touchstart"]) addEventListener(type, () => { lastActive = Date.now(); }, { passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
$("#search").addEventListener("input", filter);
$("#lock").addEventListener("click", lock);

/* ---------- auth ---------- */
const fb = await loadFirebase();
if (!fb) only("#unavailable");
else {
  const form = $("#auth-form");
  form.addEventListener("submit", e => {
    e.preventDefault(); show("#form-error", false);
    const email = form.email.value.trim(), password = form.password.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("#form-error", MESSAGES["auth/invalid-email"]);
    if (!password) return fail("#form-error", "Type your password.");
    busy($("#submit"), async () => {
      pendingPassword = password; // email accounts encrypt the vault with the account password
      try { await fb.signInWithEmailAndPassword(fb.auth, email, password); }
      catch (error) { pendingPassword = null; fail("#form-error", message(error)); }
      form.password.value = "";
    });
  });
  $("#google").addEventListener("click", e => {
    show("#form-error", false);
    busy(e.currentTarget, async () => {
      try { await fb.signInWithPopup(fb.auth, new fb.GoogleAuthProvider()); } catch (error) { fail("#form-error", message(error)); }
    });
  });
  $("#unlock-form").addEventListener("submit", e => {
    e.preventDefault(); show("#unlock-error", false);
    const password = e.currentTarget.password.value;
    if (!password) return fail("#unlock-error", "Type your sync password.");
    busy($("#unlock"), async () => {
      try { await unlock(password); }
      catch { fail("#unlock-error", "That password doesn't unlock your codes. Use the password you sync with in the app."); }
    });
  });
  $("#sign-out").addEventListener("click", async () => { vaultDoc = null; lock(); await fb.signOut(fb.auth); });

  fb.onAuthStateChanged(fb.auth, async user => {
    const password = pendingPassword; pendingPassword = null;
    vaultDoc = null; lock();
    if (!user) return only("#signed-out");
    $("#who").textContent = user.email || user.displayName || "your account";
    only("#loading");
    try {
      const snap = await fb.getDoc(fb.doc(fb.db, "vaults", user.uid));
      if (!snap.exists()) return only("#empty");
      vaultDoc = snap.data();
    } catch (error) { console.error(error); return only("#unavailable"); }
    if (password) { try { return await unlock(password); } catch { /* password changed since the last sync: ask for it */ } }
    only("#locked");
  });
}
