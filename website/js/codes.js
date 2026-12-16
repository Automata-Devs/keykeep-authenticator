// The codes page (keykeepapp.com/codes): sign in with a Keykeep account, unlock the synced vault
// (Firestore "vaults/{uid}") with the sync password, and see and edit the codes like in the app.
// Decryption and encryption happen in this browser with the same PBKDF2 + AES-GCM scheme as the app
// (src/js/core/crypto.js); the password, key and codes are never sent anywhere and are only kept in
// memory until the vault locks. Saving merges with the cloud copy the same way the app does
// (src/js/features/sync.js: newest change wins, deletions are kept as tombstones), inside a
// Firestore transaction, so changes made in the app at the same time are never lost.
import { loadFirebase } from "./firebase.js";

const $ = s => document.querySelector(s);
const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
const SECTIONS = ["#loading", "#signed-out", "#locked", "#empty", "#vault", "#unavailable"];
const only = id => { for (const s of SECTIONS) show(s, s === id); show("#sign-out", ["#locked", "#empty", "#vault"].includes(id)); show("#lock", id === "#vault"); };
const LOCK_AFTER = 5 * 60_000;
const FORGET_DELETIONS_AFTER = 120 * 24 * 60 * 60_000; // timings.forgetDeletionsAfterDays in src/data/app.config.json
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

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
const toB64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromB64 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
async function deriveKey(password, doc) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: fromB64(doc.salt), iterations: doc.iterations || 600_000 },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function decryptJson(key, doc) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(doc.iv) }, key, fromB64(doc.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function encryptJson(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return { iv: toB64(iv), data: toB64(data) };
}
function decodeBase32(secret) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of String(secret).toUpperCase().replace(/[\s=-]/g, "")) {
    const v = A.indexOf(ch);
    if (v < 0) throw new Error("The key has characters that aren't allowed. Use only A–Z and 2–7.");
    bits += v.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  if (bytes.length < 10) throw new Error("That key is too short.");
  return new Uint8Array(bytes);
}
function parseUri(text) {
  const u = new URL(text.trim());
  if (u.protocol !== "otpauth:" || u.host !== "totp") throw new Error("Only otpauth://totp/ links are supported.");
  const label = decodeURIComponent(u.pathname.slice(1));
  const [li, la] = label.includes(":") ? label.split(/:(.*)/) : ["", label];
  return {
    issuer: u.searchParams.get("issuer") || li || la,
    account: li || u.searchParams.get("issuer") ? la.trim() : "",
    secret: (u.searchParams.get("secret") || "").toUpperCase(),
    digits: +u.searchParams.get("digits") || 6,
    period: +u.searchParams.get("period") || 30
  };
}
const hmacKeys = new Map();
async function totp(a) {
  const period = a.period || 30, digits = a.digits || 6;
  let key = hmacKeys.get(a.secret);
  if (!key) { key = await crypto.subtle.importKey("raw", decodeBase32(a.secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]); hmacKeys.set(a.secret, key); }
  const msg = new ArrayBuffer(8);
  new DataView(msg).setUint32(4, Math.floor(Date.now() / 1000 / period));
  const d = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = d[d.length - 1] & 15;
  const bin = ((d[o] & 127) << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}
const fmt = c => c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c;

/* ---------- merge (same as merge() in src/js/features/sync.js) ---------- */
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
function merge(local, remote) {
  const now = Date.now(), tombstones = {};
  for (const source of [local.tombstones || {}, remote.tombstones || {}]) {
    for (const [key, at] of Object.entries(source)) if (now - at < FORGET_DELETIONS_AFTER) tombstones[key] = Math.max(tombstones[key] || 0, at);
  }
  const groups = mergeLists(local.groups || [], remote.groups || [], "g:", tombstones);
  let accounts = mergeLists(local.accounts || [], remote.accounts || [], "a:", tombstones);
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

/* ---------- vault ---------- */
// vault: the decrypted { accounts, groups, tombstones }, exactly as the app stores it (nothing else is added to it).
let fb = null, user = null, vaultDoc = null, key = null, vault = null;
let lastActive = Date.now(), pendingPassword = null, filterBy = "all", stopWatching = null;
const rows = new Map(); // account id -> list item
const vaultRef = () => fb.doc(fb.db, "vaults", user.uid);
const groupName = id => vault.groups.find(g => g.id === id)?.name || "";

function lock() {
  key = null; vault = null; rows.clear(); hmacKeys.clear();
  $("#list").replaceChildren(); $("#filters").replaceChildren(); $("#search").value = ""; filterBy = "all";
  $("#save-status").textContent = "";
  if ($("#dialog").open) $("#dialog").close();
  $("#unlock-form").reset(); show("#unlock-error", false);
  if (vaultDoc) only("#locked");
}

async function unlock(password) {
  const k = await deriveKey(password, vaultDoc);
  open(k, await decryptJson(k, vaultDoc)); // throws on a wrong password
}
function open(k, v) {
  key = k; vault = { accounts: v.accounts || [], groups: v.groups || [], tombstones: v.tombstones || {} };
  render();
  lastActive = Date.now();
  only("#vault");
  tick();
}

// No vault yet: create one, exactly like the app does for a new account (src/js/features/sync.js unlockVault):
// a random salt, a key from the password with PBKDF2 (600,000 rounds), and an empty encrypted vault.
// If the app created one meanwhile, that one is kept and unlocked instead.
async function createVault(password) {
  const salt = toB64(crypto.getRandomValues(new Uint8Array(16)));
  const doc = { salt, iterations: 600_000 };
  const k = await deriveKey(password, doc);
  const empty = { accounts: [], groups: [], tombstones: {} };
  let existing = null;
  await fb.runTransaction(fb.db, async tx => {
    const snap = await tx.get(vaultRef());
    if (snap.exists()) { existing = snap.data(); return; }
    const { iv, data } = await encryptJson(k, empty);
    Object.assign(doc, { v: 1, kdf: "PBKDF2-SHA256", iv, data });
    tx.set(vaultRef(), { ...doc, updatedAt: fb.serverTimestamp() });
  });
  if (existing) { vaultDoc = existing; return unlock(password); }
  vaultDoc = doc;
  open(k, empty);
}
const googleOnly = () => !!user && !user.providerData?.some(p => p.providerId === "password");
function showCreate() {
  const google = googleOnly();
  $("#create-form").reset(); show("#create-error", false);
  $("#create-label").textContent = google ? "New sync password" : "Account password";
  $("#create-form").password.autocomplete = google ? "new-password" : "current-password";
  show("#create-repeat", google);
  $("#create-hint").textContent = google
    ? "Choose a password of at least 8 characters to encrypt your codes. You'll need it in the app too, and it can't be recovered."
    : "Your codes are encrypted with your account password before they leave this browser.";
  only("#empty");
}

// A change from another device arrived: merge it in (the newest change of each item wins).
async function remoteChanged(doc) {
  vaultDoc = doc;
  if (!key || !vault) return;
  let remote;
  try { remote = await decryptJson(key, doc); }
  catch { lock(); return fail("#unlock-error", "Your sync password was changed on another device. Unlock with the new one."); }
  vault = merge(vault, remote);
  render();
}

// Applies a change, then saves: re-reads the cloud copy, merges, encrypts and writes in one transaction.
let saving = Promise.resolve();
function change(fn) {
  const now = Date.now();
  fn(now);
  render();
  const status = $("#save-status");
  status.textContent = "Saving…";
  saving = saving.then(async () => {
    try {
      await fb.runTransaction(fb.db, async tx => {
        const snap = await tx.get(vaultRef());
        let merged = vault, doc = vaultDoc;
        if (snap.exists()) {
          doc = snap.data();
          if (doc.salt !== vaultDoc.salt) throw Object.assign(new Error("password changed"), { code: "keykeep/password-changed" });
          merged = merge(vault, await decryptJson(key, doc));
        }
        const { iv, data } = await encryptJson(key, merged);
        const next = { v: 1, kdf: "PBKDF2-SHA256", iterations: doc.iterations || 600_000, salt: doc.salt, iv, data };
        tx.set(vaultRef(), { ...next, updatedAt: fb.serverTimestamp() });
        vault = merged; vaultDoc = next;
      });
      status.textContent = "Saved.";
      render();
    } catch (error) {
      console.error("Saving failed.", error);
      if (error?.code === "keykeep/password-changed") { lock(); return fail("#unlock-error", "Your sync password was changed on another device. Unlock with the new one."); }
      status.textContent = "Not saved: check your connection. Your change will be sent with the next one.";
    }
  });
  return saving;
}

/* ---------- list ---------- */
const chip = (value, label, count) => `<button type="button" data-filter="${esc(value)}" class="shrink-0 rounded-full border px-4 py-2 ${filterBy === value ? "border-ink bg-ink text-paper" : "border-line bg-card hover:bg-soft"}">${esc(label)} <span class="opacity-60">${count}</span></button>`;

function render() {
  if (!vault) return;
  if (filterBy !== "all" && filterBy !== "fav" && filterBy !== "none" && !vault.groups.some(g => g.id === filterBy)) filterBy = "all";
  const n = f => vault.accounts.filter(f).length;
  $("#filters").innerHTML = [
    chip("all", "All", vault.accounts.length),
    n(a => a.fav) ? chip("fav", "★ Favorites", n(a => a.fav)) : "",
    ...vault.groups.map(g => chip(g.id, g.name, n(a => a.group === g.id))),
    vault.groups.length && n(a => !a.group) ? chip("none", "Uncategorized", n(a => !a.group)) : ""
  ].join("");

  const list = $("#list"), seen = new Set();
  rows.forEach(li => li.remove());
  for (const a of vault.accounts) {
    seen.add(a.id);
    let li = rows.get(a.id);
    if (!li) {
      li = document.createElement("li");
      li.className = "flex items-center gap-3 rounded-3xl bg-card p-4 shadow-sm sm:gap-4 sm:p-5";
      li.innerHTML = `<div class="min-w-0 flex-1">
          <p class="flex items-center gap-1.5 font-bold"><span class="name truncate"></span><span class="star hidden text-accent" aria-label="Favorite">★</span></p>
          <p class="sub truncate text-sm text-muted"></p>
          <p class="code mt-1 font-mono text-2xl font-bold tracking-wider text-accent tabular-nums">··· ···</p>
        </div>
        <span class="left w-8 text-right text-sm font-semibold text-muted tabular-nums"></span>
        <button type="button" class="copy rounded-2xl bg-soft px-4 py-2.5 text-sm font-semibold hover:bg-line">Copy</button>
        <button type="button" class="more rounded-2xl px-2 py-2.5 text-xl leading-none text-muted hover:bg-soft hover:text-ink" aria-label="More actions">⋮</button>`;
      li.querySelector(".copy").addEventListener("click", e => copy(vault.accounts.find(x => x.id === a.id), e.currentTarget));
      li.querySelector(".more").addEventListener("click", () => actions(a.id));
      rows.set(a.id, li);
    }
    li.querySelector(".name").textContent = a.issuer || a.account || "Unnamed";
    li.querySelector(".sub").textContent = [a.issuer ? a.account : "", groupName(a.group)].filter(Boolean).join(" · ");
    li.querySelector(".star").classList.toggle("hidden", !a.fav);
    list.append(li);
  }
  for (const id of rows.keys()) if (!seen.has(id)) rows.delete(id);
  filter();
  tick();
}

function filter() {
  const q = $("#search").value.trim().toLowerCase();
  let shown = 0;
  for (const a of vault.accounts) {
    const inView = filterBy === "all" || (filterBy === "fav" ? a.fav : filterBy === "none" ? !a.group : a.group === filterBy);
    const on = inView && (!q || [a.issuer, a.account, groupName(a.group)].some(v => String(v || "").toLowerCase().includes(q)));
    rows.get(a.id)?.classList.toggle("hidden", !on); shown += on;
  }
  $("#list").querySelector(".empty-note")?.remove();
  show("#no-results", vault.accounts.length > 0 && !shown);
  if (!vault.accounts.length) {
    const li = document.createElement("li"); li.className = "empty-note text-center text-sm text-muted";
    li.textContent = "No accounts yet. Add one with the button above, or in the app.";
    $("#list").append(li);
  }
}

async function copy(a, button) {
  try { await navigator.clipboard.writeText(await totp(a)); button.textContent = "Copied"; }
  catch { button.textContent = "Can't copy"; }
  setTimeout(() => { button.textContent = "Copy"; }, 1500);
}

async function tick() {
  if (!vault) return;
  if (Date.now() - lastActive > LOCK_AFTER) return lock();
  const now = Date.now() / 1000;
  for (const a of vault.accounts) {
    const li = rows.get(a.id);
    if (!li) continue;
    const period = a.period || 30;
    try { li.querySelector(".code").textContent = fmt(await totp(a)); }
    catch { li.querySelector(".code").textContent = "Invalid key"; }
    li.querySelector(".left").textContent = Math.ceil(period - (now % period)) + "s";
  }
}
setInterval(tick, 1000);
for (const type of ["pointerdown", "keydown", "scroll", "touchstart"]) addEventListener(type, () => { lastActive = Date.now(); }, { passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
$("#search").addEventListener("input", filter);
$("#filters").addEventListener("click", e => { const b = e.target.closest("[data-filter]"); if (b) { filterBy = b.dataset.filter; render(); } });
$("#lock").addEventListener("click", lock);

/* ---------- dialogs ---------- */
const INPUT = "mt-1.5 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-base outline-none focus:border-accent";
const BTN = "rounded-2xl px-5 py-3 text-sm font-semibold";
const field = (label, input) => `<label class="block"><span class="font-semibold">${label}</span>${input}</label>`;
const groupSelect = selected => `<select name="group" class="${INPUT}"><option value="">Uncategorized</option>${vault.groups.map(g => `<option value="${esc(g.id)}"${g.id === selected ? " selected" : ""}>${esc(g.name)}</option>`).join("")}</select>`;

// Opens the dialog. buttons: [{ label, value, kind: "primary" | "danger" | undefined }]. onSubmit(form, value) returns an
// error message to keep it open, or nothing to close it.
function dialog({ title, body, buttons, onSubmit, onOpen }) {
  const d = $("#dialog"), form = $("#dialog-form");
  $("#dialog-title").textContent = title;
  $("#dialog-body").innerHTML = body;
  show("#dialog-error", false);
  $("#dialog-buttons").innerHTML = buttons.map(b => `<button value="${b.value}" class="${BTN} ${b.kind === "primary" ? "bg-accent font-bold text-white" : b.kind === "danger" ? "bg-red-600 font-bold text-white" : "bg-soft hover:bg-line"}">${esc(b.label)}</button>`).join("");
  form.onsubmit = e => {
    const value = e.submitter?.value || buttons.find(b => b.kind)?.value;
    if (!value || value === "cancel") return; // closes
    e.preventDefault();
    const error = onSubmit(form, value);
    if (error) return fail("#dialog-error", error);
    d.close();
  };
  d.showModal();
  onOpen?.(form);
}
const confirm = (title, text, label, then) => dialog({
  title, body: `<p class="text-muted">${esc(text)}</p>`,
  buttons: [{ label: "Cancel", value: "cancel" }, { label, value: "ok", kind: "danger" }],
  onSubmit: () => { then(); }
});

const acc = id => vault?.accounts.find(x => x.id === id);
const grp = id => vault?.groups.find(x => x.id === id);

function actions(id) {
  const a = acc(id);
  if (!a) return;
  dialog({
    title: a.issuer || a.account || "Account",
    body: `${a.issuer && a.account ? `<p class="-mt-2 text-muted">${esc(a.account)}</p>` : ""}
      <div class="grid gap-2">
        ${[["fav", a.fav ? "Remove from favorites" : "Add to favorites"], ["edit", "Edit details"], ["delete", "Delete"]].map(([v, l]) =>
          `<button value="${v}" class="${BTN} w-full text-left ${v === "delete" ? "bg-red-50 text-red-700" : "bg-soft hover:bg-line"}">${l}</button>`).join("")}
      </div>`,
    buttons: [{ label: "Close", value: "cancel" }],
    onSubmit: (form, value) => {
      if (!acc(id)) return;
      if (value === "fav") change(now => { const x = acc(id); x.fav = !x.fav; x.updatedAt = now; });
      if (value === "edit") setTimeout(() => editor(acc(id)));
      if (value === "delete") setTimeout(() => confirm(`Delete ${a.issuer || "this account"}?`,
        "It's removed from the app on all your devices too. Make sure you can still sign in to this service another way.",
        "Delete", () => change(now => { vault.accounts = vault.accounts.filter(x => x.id !== id); vault.tombstones["a:" + id] = now; })));
    }
  });
}

// Add (a = undefined) or edit an account, with the same fields and limits as the app.
function editor(a) {
  dialog({
    title: a ? "Edit account" : "Add account",
    body: `${field("Service", `<input name="issuer" maxlength="40" placeholder="e.g. GitHub" autocomplete="off" class="${INPUT}" value="${esc(a?.issuer)}" />`)}
      ${field(`Account <small class="font-normal text-muted">(optional)</small>`, `<input name="account" maxlength="80" placeholder="you@example.com" autocomplete="off" class="${INPUT}" value="${esc(a?.account)}" />`)}
      ${a ? "" : field(`Secret key <small class="font-normal text-muted">or otpauth:// link</small>`, `<input name="secret" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="JBSW Y3DP EHPK 3PXP" class="${INPUT} font-mono" />`)}
      ${field("Category", groupSelect(a ? a.group || "" : vault.groups.some(g => g.id === filterBy) ? filterBy : ""))}`,
    buttons: [{ label: "Cancel", value: "cancel" }, { label: a ? "Save" : "Add account", value: "save", kind: "primary" }],
    onOpen: f => {
      f.secret?.addEventListener("input", () => {
        if (!f.secret.value.startsWith("otpauth://")) return;
        try { const p = parseUri(f.secret.value); f.issuer.value ||= p.issuer; f.account.value ||= p.account; } catch {}
      });
      (a ? f.issuer : f.secret || f.issuer).focus();
    },
    onSubmit: f => {
      const data = { issuer: f.issuer.value.trim(), account: f.account.value.trim(), group: f.group.value || null };
      if (a) {
        if (!data.issuer) return "Type the name of the service.";
        if (!acc(a.id)) return "This account was deleted on another device.";
        if (data.group && !grp(data.group)) data.group = null;
        change(now => Object.assign(acc(a.id), data, { updatedAt: now }));
        return;
      }
      let extra;
      try {
        const raw = f.secret.value.trim();
        if (!raw) return "Paste the secret key or otpauth:// link the service showed you.";
        extra = raw.startsWith("otpauth://") ? parseUri(raw) : { secret: raw.toUpperCase().replace(/[\s-]/g, "") };
        decodeBase32(extra.secret);
      } catch (error) { return error.message; }
      const k = extra.secret.replace(/=/g, "");
      if (vault.accounts.some(x => String(x.secret).toUpperCase().replace(/[\s=-]/g, "") === k)) return "This key is already in your codes.";
      const issuer = data.issuer || extra.issuer;
      if (!issuer) return "Type the name of the service.";
      if (data.group && !grp(data.group)) data.group = null;
      change(now => vault.accounts.push({ id: crypto.randomUUID(), ...extra, ...data, issuer, updatedAt: now }));
    }
  });
}

function groupEditor(g) {
  dialog({
    title: g ? "Rename category" : "New category",
    body: field("Name", `<input name="name" maxlength="24" placeholder="e.g. Work" autocomplete="off" class="${INPUT}" value="${esc(g?.name)}" />`),
    buttons: [{ label: "Cancel", value: "cancel" }, { label: g ? "Save" : "Create", value: "save", kind: "primary" }],
    onOpen: f => f.name.focus(),
    onSubmit: f => {
      const name = f.name.value.trim();
      if (!name) return "Type a name.";
      if (vault.groups.some(x => x.id !== g?.id && x.name.toLowerCase() === name.toLowerCase())) return "There's already a category with that name.";
      if (g && !grp(g.id)) return "This category was deleted on another device.";
      change(now => {
        if (g) Object.assign(grp(g.id), { name, updatedAt: now });
        else vault.groups.push({ id: "g-" + crypto.randomUUID().slice(0, 8), name, updatedAt: now });
      });
      setTimeout(groups);
    }
  });
}

function groups() {
  dialog({
    title: "Categories",
    body: vault.groups.length
      ? `<ul class="divide-y divide-line">${vault.groups.map(g => `<li class="flex items-center gap-2 py-2">
          <span class="min-w-0 flex-1 truncate font-semibold">${esc(g.name)}</span>
          <span class="text-muted">${vault.accounts.filter(a => a.group === g.id).length}</span>
          <button value="rename:${esc(g.id)}" class="${BTN} bg-soft px-3 py-2 hover:bg-line">Rename</button>
          <button value="delete:${esc(g.id)}" class="${BTN} bg-red-50 px-3 py-2 text-red-700">Delete</button></li>`).join("")}</ul>`
      : `<p class="text-muted">No categories yet. Use them to group your accounts, like Work and Personal.</p>`,
    buttons: [{ label: "Close", value: "cancel" }, { label: "New category", value: "new", kind: "primary" }],
    onSubmit: (f, value) => {
      const [act, id] = value.split(":"), g = vault.groups.find(x => x.id === id);
      if (act === "new") setTimeout(() => groupEditor());
      if (act === "rename" && g) setTimeout(() => groupEditor(g));
      if (act === "delete" && g) setTimeout(() => confirm(`Delete ${g.name}?`, "Its accounts are kept and become uncategorized.", "Delete", () => change(now => {
        vault.groups = vault.groups.filter(x => x.id !== g.id);
        vault.tombstones["g:" + g.id] = now;
        for (const a of vault.accounts) if (a.group === g.id) Object.assign(a, { group: null, updatedAt: now });
      })));
    }
  });
}
$("#add").addEventListener("click", () => editor());
$("#manage-groups").addEventListener("click", groups);

/* ---------- auth ---------- */
fb = await loadFirebase();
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
  $("#create-form").addEventListener("submit", e => {
    e.preventDefault(); show("#create-error", false);
    const f = e.currentTarget, password = f.password.value, google = googleOnly();
    if (password.length < 8) return fail("#create-error", google ? "Use at least 8 characters." : "Type your account password.");
    if (google && f.repeat.value !== password) return fail("#create-error", "The passwords don't match.");
    busy($("#create"), async () => {
      try {
        // Email accounts: the app encrypts with the account password, so check it is the right one.
        if (!google) await fb.reauthenticateWithCredential(fb.auth.currentUser, fb.EmailAuthProvider.credential(user.email, password));
        await createVault(password);
      } catch (error) {
        console.error(error);
        if (String(error?.message).includes("operation-specific") || error?.name === "OperationError") fail("#create-error", "That password doesn't unlock the codes this account already has.");
        else fail("#create-error", message(error));
      }
    });
  });
  $("#sign-out").addEventListener("click", async () => { await saving; vaultDoc = null; lock(); await fb.signOut(fb.auth); });

  fb.onAuthStateChanged(fb.auth, async u => {
    const password = pendingPassword; pendingPassword = null;
    stopWatching?.(); stopWatching = null;
    user = u; vaultDoc = null; lock();
    if (!u) return only("#signed-out");
    $("#who").textContent = u.email || u.displayName || "your account";
    only("#loading");
    try {
      const snap = await fb.getDoc(vaultRef());
      vaultDoc = snap.exists() ? snap.data() : null;
    } catch (error) { console.error(error); return only("#unavailable"); }
    // Changes made in the app show up here while the page is open.
    stopWatching = fb.onSnapshot(vaultRef(), snap => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      if (!vaultDoc) { vaultDoc = snap.data(); if (!$("#empty").classList.contains("hidden")) only("#locked"); return; } // created in the app meanwhile
      if (snap.data().iv !== vaultDoc.iv) remoteChanged(snap.data());
    }, error => console.error(error));
    if (!vaultDoc) {
      if (password) { try { return await createVault(password); } catch (error) { console.error(error); } } // just signed in with email: set up straight away
      return showCreate();
    }
    if (password) { try { return await unlock(password); } catch { /* password changed since the last sync: ask for it */ } }
    only("#locked");
  });
}
