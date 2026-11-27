/* Keykeep — local-first TOTP authenticator */
const STORE = "keykeep-v3";
const APP_VERSION = "1.4.0";

// Lucide-style stroke icons (https://lucide.dev, ISC licence)
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="m2 2 20 20M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/>',
  upload: '<path d="M12 15V3m0 0L8 7m4-4 4 4M5 21h14"/>',
  sort: '<path d="m3 16 4 4 4-4M7 20V4M21 8l-4-4-4 4M17 4v16"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  fold: '<path d="m7 20 5-5 5 5M7 4l5 5 5-5"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  fingerprint: '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4M14 13.12c0 2.38 0 6.38-1 8.88M17.29 21.02c.12-.6.43-2.3.5-3.02M2 12a10 10 0 0 1 18-6M2 16h.01M21.8 16c.2-2 .131-5.354 0-6M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2M8.65 22c.21-.66.45-1.32.57-2M9 6.8a6 6 0 0 1 9 5.2v2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  type: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>'
};
const icon = name => `<span class="i"><svg viewBox="0 0 24 24">${ICONS[name]}</svg></span>`;
document.querySelectorAll("[data-icon]").forEach(el => (el.outerHTML = icon(el.dataset.icon)));

const demo = {
  groups: [],
  accounts: []
};

// Native plugins (only present inside the Android app).
const Cap = window.Capacitor;
const isNative = !!Cap?.isNativePlatform?.();
const P = isNative ? Cap.Plugins : {};
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

const DEFAULTS = {
  accounts: [], groups: [], hidden: false, sort: "manual", collapsed: [],
  autoHideOnBackground: true, screenshotProtection: true, theme: "system", haptics: true,
  font: "system", biometric: false
};
const S = structuredClone(DEFAULTS);
let filter = "all", query = "";
const revealed = new Set();
const pendingMigrationBatches = new Map();
const $ = s => document.querySelector(s);
const sheet = $("#sheet"), sheetBody = $("#sheetBody"), drawer = $("#drawer"), page = $("#page");

/* ---------- storage ----------
   Android: the whole state is encrypted with an AES key held in the Android Keystore
   (via @aparajita/capacitor-secure-storage). Browser preview: localStorage. */
const SECURE_KEY = "keykeep.state";
const secure = () => P.SecureStorage;

async function loadState() {
  if (secure()) {
    try {
      const { data } = await secure().internalGetItem({ prefixedKey: SECURE_KEY });
      if (data) return typeof data === "string" ? JSON.parse(data) : data;
    } catch (error) {
      console.error("Could not read encrypted storage.", error);
    }
  }
  return load(); // first run, or migrating unencrypted data from an older version
}

function load() {
  try {
    const v3 = JSON.parse(localStorage.getItem(STORE));
    if (v3) return v3;
    // Migrate from earlier versions.
    const old = JSON.parse(localStorage.getItem("keykeep-accounts"));
    if (Array.isArray(old)) {
      return {
        groups: [],
        accounts: old.map(a => {
          const [issuer, ...rest] = String(a.name).split(":");
          return { id: a.id, issuer: issuer.trim(), account: (rest.join(":") || a.detail || "").trim(), secret: a.secret, group: null };
        })
      };
    }
  } catch {}
  return structuredClone(demo);
}
let saveChain = Promise.resolve();
function save() {
  const json = JSON.stringify(S);
  if (secure()) {
    // Serialise writes so an older state never overwrites a newer one.
    saveChain = saveChain.then(() => secure().internalSetItem({ prefixedKey: SECURE_KEY, data: json }))
      .then(() => localStorage.removeItem(STORE)) // drop any old unencrypted copy
      .catch(error => { console.error("Could not write encrypted storage.", error); toast("Couldn't save on this device"); });
    return;
  }
  try { localStorage.setItem(STORE, json); } catch { toast("Couldn't save on this device"); }
}
async function eraseStorage() {
  localStorage.removeItem(STORE);
  localStorage.removeItem("keykeep-accounts");
  if (secure()) await secure().internalRemoveItem({ prefixedKey: SECURE_KEY }).catch(() => {});
}

/* ---------- TOTP ---------- */
function decodeBase32(secret) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secret.toUpperCase().replace(/[\s=-]/g, "")) {
    const v = A.indexOf(ch);
    if (v < 0) throw new Error("Key contains invalid characters");
    bits += v.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  if (bytes.length < 10) throw new Error("Key is too short");
  return new Uint8Array(bytes);
}
const keyCache = new Map();
async function totp(a, offset = 0) {
  const period = a.period || 30, digits = a.digits || 6;
  let key = keyCache.get(a.secret);
  if (!key) {
    key = await crypto.subtle.importKey("raw", decodeBase32(a.secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
    keyCache.set(a.secret, key);
  }
  const msg = new ArrayBuffer(8);
  new DataView(msg).setUint32(4, Math.floor(Date.now() / 1000 / period) + offset);
  const d = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = d[d.length - 1] & 15;
  const bin = ((d[o] & 127) << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}
const fmt = c => c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c;

function parseUri(text) {
  const u = new URL(text.trim());
  if (u.protocol !== "otpauth:" || u.host !== "totp") throw new Error("Only otpauth://totp links are supported");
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

/* ---------- helpers ---------- */
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const hue = s => [...s.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const byId = id => S.accounts.find(a => a.id === id);
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ---------- render ---------- */
function visible() {
  const q = query.trim().toLowerCase();
  let list = S.accounts.filter(a =>
    (filter === "all" || (filter === "fav" ? a.fav : a.group === filter)) &&
    `${a.issuer} ${a.account}`.toLowerCase().includes(q));
  if (S.sort === "az") list = [...list].sort((x, y) => x.issuer.localeCompare(y.issuer));
  return list;
}

function renderChips() {
  const count = f => S.accounts.filter(f).length;
  const chips = [
    { id: "all", label: "All", n: S.accounts.length },
    { id: "fav", label: "Favorites", n: count(a => a.fav), icon: "star" },
    ...S.groups.map(g => ({ id: g.id, label: g.name, n: count(a => a.group === g.id) }))
  ];
  $("#chips").innerHTML = chips.map(c =>
    `<button class="chip${filter === c.id ? " active" : ""}" data-filter="${esc(c.id)}">${c.icon ? icon(c.icon) : ""}${esc(c.label)} <span class="n">${c.n}</span></button>`
  ).join("") + `<button class="chip add" id="newGroup">${icon("plus")}Category</button>`;
}

function card(a) {
  return `<li class="card" data-id="${esc(a.id)}">
    <div class="card-top">
      <div class="avatar" style="--h:${hue(a.issuer)}">${esc(a.issuer.slice(0, 1).toUpperCase() || "?")}</div>
      <div class="names">
        <div class="issuer">${esc(a.issuer)}${a.fav ? icon("star") : ""}</div>
        <div class="acct">${esc(a.account)}</div>
      </div>
      <button class="more" data-more aria-label="Options for ${esc(a.issuer)}">${icon("more")}</button>
    </div>
    <div class="card-code"><span class="code" data-code></span><span class="next" data-next></span></div>
    <div class="bar" data-bar></div>
  </li>`;
}

function render(enter = false) {
  renderChips();
  $("#list").classList.toggle("enter", enter);
  applyAppearance();
  const items = visible();
  // "All" view (not searching): foldable sections — Favorites, each group, then ungrouped.
  const sections = filter === "all" && !query && (S.groups.length || items.some(a => a.fav)) ? [
    { id: "fav", name: "Favorites", items: items.filter(a => a.fav) },
    ...S.groups.map(g => ({ id: g.id, name: g.name, items: items.filter(a => !a.fav && a.group === g.id) })),
    { id: "none", name: S.groups.length ? "Uncategorized" : "Everything else", items: items.filter(a => !a.fav && !S.groups.some(g => g.id === a.group)) }
  ].filter(s => s.items.length) : null;
  $("#list").innerHTML = sections ? sections.map(s => {
    const open = !S.collapsed.includes(s.id);
    return `<li class="folder${open ? " open" : ""}" data-folder="${esc(s.id)}">
      <button class="folder-head" aria-expanded="${open}">${icon("chevron")}<span class="folder-name">${esc(s.name)}</span><span class="folder-count">${s.items.length}</span></button>
      <div class="folder-body"><ul class="folder-list">${s.items.map(card).join("")}</ul></div></li>`;
  }).join("") : items.map(card).join("");
  document.querySelectorAll("#list .card, #list .folder").forEach((el, i) => el.style.setProperty("--i", Math.min(i, 10)));
  const empty = $("#empty");
  empty.hidden = items.length > 0;
  empty.innerHTML = !S.accounts.length
    ? `<img class="empty-logo" src="icon.svg" alt="" /><strong>All your codes, one place</strong>Google, Microsoft, GitHub and every other 2FA code in one app.<br>Tap + to scan a QR code, or import from another authenticator.
       <button class="btn empty-import" type="button" data-empty-import>${icon("upload")}Import codes</button>`
    : query ? "<strong>Nothing found</strong>Try a different search."
    : "<strong>This category is empty</strong>Move accounts here from their ⋮ menu.";
  empty.querySelector("[data-empty-import]")?.addEventListener("click", importSheet);
  tick();
}

const FONTS = {
  system: { label: "System default", note: "Your phone's own font" },
  inter: { label: "Inter", note: "Neutral and highly legible" },
  geist: { label: "Geist", note: "Modern and technical" },
  manrope: { label: "Manrope", note: "Clean and geometric" },
  "dm-sans": { label: "DM Sans", note: "Simple and friendly" },
  "plus-jakarta-sans": { label: "Plus Jakarta Sans", note: "Bold and contemporary" },
  outfit: { label: "Outfit", note: "Round and modern" },
  nunito: { label: "Nunito", note: "Soft and rounded" },
  "ibm-plex-sans": { label: "IBM Plex Sans", note: "Precise and professional" }
};
function applyAppearance() {
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.dataset.font = FONTS[S.font] ? S.font : "system";
}

async function tick() {
  for (const li of document.querySelectorAll(".card")) {
    const a = byId(li.dataset.id);
    const period = a.period || 30;
    const t = Date.now() / 1000;
    const left = Math.ceil(period - (t % period));
    const ending = left <= 5;
    li.querySelector("[data-bar]").classList.toggle("ending", ending);
    const code = li.querySelector("[data-code]"), next = li.querySelector("[data-next]");
    const setCode = (text, cls) => {
      const changed = code.textContent && code.textContent !== text;
      code.textContent = text;
      code.className = cls;
      // Re-trigger the slide-in whenever the value changes.
      if (changed) { void code.offsetWidth; code.classList.add("tick"); }
    };
    try {
      if ((S.hidden || awayMasked) && !revealed.has(a.id)) {
        setCode("•".repeat(a.digits || 6), "code masked"); next.innerHTML = "Tap to reveal";
        continue;
      }
      setCode(fmt(await totp(a)), "code" + (ending ? " ending" : ""));
      next.innerHTML = ending ? `next<br><b>${fmt(await totp(a, 1))}</b>` : `${left}s`;
    } catch {
      code.textContent = "Invalid key"; code.className = "code invalid"; next.textContent = "";
    }
  }
}

// Smooth, per-frame countdown bars.
function animateBars() {
  const t = Date.now() / 1000;
  for (const li of document.querySelectorAll(".card")) {
    const p = byId(li.dataset.id)?.period || 30;
    li.querySelector("[data-bar]").style.transform = `scaleX(${1 - (t % p) / p})`;
  }
  requestAnimationFrame(animateBars);
}

/* ---------- actions ---------- */
async function copy(a) {
  try {
    const t = Date.now() / 1000, p = a.period || 30;
    // If the code is about to expire, copy the next one instead.
    const c = await totp(a, p - (t % p) < 2 ? 1 : 0);
    if (P.Clipboard) await P.Clipboard.write({ string: c });
    else await navigator.clipboard.writeText(c);
    haptic();
    const li = document.querySelector(`.card[data-id="${CSS.escape(a.id)}"]`);
    if (li) { li.classList.remove("copied"); void li.offsetWidth; li.classList.add("copied"); }
    toast(`${a.issuer} code copied`);
  } catch { toast("Couldn't copy code"); }
}

function haptic() {
  if (!S.haptics) return;
  if (P.Haptics) P.Haptics.impact({ style: "LIGHT" }).catch(() => {});
  else navigator.vibrate?.(15);
}

/* ---------- dialogs: bottom sheet + side drawer ---------- */
const CLOSE_MS = 300;
function openSheet(html, bind) {
  const swapping = sheet.open && !sheet.classList.contains("closing");
  sheet.classList.remove("closing");
  sheetBody.innerHTML = html;
  bind?.(sheetBody);
  if (swapping) { sheetBody.classList.remove("swap"); void sheetBody.offsetWidth; sheetBody.classList.add("swap"); }
  if (!sheet.open) { resetDrag(sheet); sheet.showModal(); sheet.scrollTop = 0; }
}
function closeDialog(d) {
  if (!d.open || d.classList.contains("closing")) return;
  if (reduceMotion.matches) { d.close(); resetDrag(d); return; }
  // Sheet and blurred backdrop animate out together (see .closing in CSS).
  d.classList.add("closing");
  setTimeout(() => { if (d.classList.contains("closing")) { d.classList.remove("closing"); d.close(); resetDrag(d); } }, CLOSE_MS);
}
function closeSheet() { stopScan(); closeDialog(sheet); }
function closeDrawer() { closeDialog(drawer); }
function resetDrag(d) { d.classList.remove("dragging"); d.style.removeProperty("--drag"); d.style.removeProperty("--bd"); }

for (const d of [sheet, drawer]) {
  // Escape / Android back / tapping the dimmed area all animate out.
  d.addEventListener("cancel", e => { e.preventDefault(); d === sheet ? closeSheet() : closeDrawer(); });
  d.addEventListener("click", e => { if (e.target === d) d === sheet ? closeSheet() : closeDrawer(); });
}
sheet.addEventListener("close", stopScan);

// Swipe a sheet down (or the drawer right) to dismiss it.
function enableSwipe(d, axis, onClose) {
  let start = null;
  const size = () => axis === "y" ? d.offsetHeight : d.offsetWidth;
  d.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || e.target.closest("input, textarea, video, .select.open")) return;
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY, time: Date.now(), delta: 0, active: false, scrollTop: d.scrollTop };
  }, { passive: true });
  d.addEventListener("touchmove", e => {
    if (!start) return;
    const t = e.touches[0];
    const main = axis === "y" ? t.clientY - start.y : t.clientX - start.x;
    const cross = axis === "y" ? t.clientX - start.x : t.clientY - start.y;
    if (!start.active) {
      // Only start dragging for a clear move in the closing direction, from the top of the content.
      if (main < 8 || Math.abs(cross) > main || (axis === "y" && start.scrollTop > 0)) {
        if (Math.abs(main) > 8 || Math.abs(cross) > 8) start = null;
        return;
      }
      start.active = true;
      d.classList.add("dragging");
    }
    e.preventDefault();
    start.delta = Math.max(0, main);
    d.style.setProperty("--drag", `${start.delta}px`);
    d.style.setProperty("--bd", String(Math.max(0, 1 - start.delta / size())));
  }, { passive: false });
  const end = () => {
    if (!start?.active) { start = null; return; }
    const speed = start.delta / Math.max(1, Date.now() - start.time);
    const shouldClose = start.delta > size() * .3 || speed > .6;
    d.classList.remove("dragging");
    start = null;
    if (shouldClose) onClose();
    else { d.style.setProperty("--drag", "0px"); d.style.setProperty("--bd", "1"); }
  };
  d.addEventListener("touchend", end);
  d.addEventListener("touchcancel", end);
}
enableSwipe(sheet, "y", closeSheet);
enableSwipe(drawer, "x", closeDrawer);

/* ---------- custom dropdown ---------- */
function selectField(name, options, value) {
  const current = options.find(o => o.value === value) || options[0];
  return `<div class="select" data-select>
    <input type="hidden" name="${esc(name)}" value="${esc(current.value)}" />
    <button type="button" class="select-btn" aria-haspopup="listbox" aria-expanded="false"><span>${esc(current.label)}</span>${icon("chevron")}</button>
    <ul class="select-list" role="listbox">${options.map(o =>
      `<li><button type="button" role="option" data-value="${esc(o.value)}" aria-selected="${o.value === current.value}">
        <span>${esc(o.label)}${o.note ? `<small>${esc(o.note)}</small>` : ""}</span>${icon("check")}</button></li>`).join("")}</ul>
  </div>`;
}
function enhanceSelects(root, onChange) {
  root.querySelectorAll("[data-select]").forEach(box => {
    const input = box.querySelector("input"), btn = box.querySelector(".select-btn");
    const setOpen = open => { box.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); };
    btn.addEventListener("click", () => setOpen(!box.classList.contains("open")));
    box.querySelectorAll("[data-value]").forEach(opt => opt.addEventListener("click", () => {
      input.value = opt.dataset.value;
      btn.querySelector("span").textContent = opt.querySelector("span").firstChild.textContent;
      box.querySelectorAll("[data-value]").forEach(o => o.setAttribute("aria-selected", o === opt));
      setOpen(false);
      onChange?.(input.name, input.value);
    }));
  });
}
document.addEventListener("click", e => {
  document.querySelectorAll(".select.open").forEach(box => { if (!box.contains(e.target)) box.classList.remove("open"); });
});

const categoryOptions = () => [{ value: "", label: "Uncategorized" }, ...S.groups.map(g => ({ value: g.id, label: g.name }))];

function accountSheet(a) {
  const scanOk = !a && scanAvailable();
  openSheet(`
    <h2>${a ? "Edit account" : "Add account"}</h2>
    ${scanOk ? `<p class="scan-progress" id="scanProgress" aria-live="polite" hidden></p><button class="btn primary" type="button" id="scanBtn" style="width:100%">${icon("scan")}Scan QR code</button><div class="divider">or enter manually</div>` : ""}
    <form id="accForm">
      <label class="field"><span>Service</span><input name="issuer" required maxlength="40" placeholder="e.g. GitHub" value="${esc(a?.issuer)}" /></label>
      <label class="field"><span>Account <small>(optional)</small></span><input name="account" maxlength="80" placeholder="you@example.com" value="${esc(a?.account)}" /></label>
      ${a ? "" : `<label class="field"><span>Setup key or otpauth:// link</span><input name="secret" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="JBSW Y3DP EHPK 3PXP" /></label>`}
      <div class="field"><span>Category</span>${selectField("group", categoryOptions(), a ? (a.group || "") : (S.groups.some(g => g.id === filter) ? filter : ""))}</div>
      <div class="btns"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">${a ? "Save" : "Add account"}</button></div>
    </form>`, root => {
    const f = root.querySelector("#accForm");
    enhanceSelects(root);
    root.querySelector("[data-cancel]").onclick = closeSheet;
    root.querySelector("#scanBtn")?.addEventListener("click", () => startScan(root));
    // Pasting an otpauth link fills the other fields automatically.
    f.secret?.addEventListener("input", () => {
      if (!f.secret.value.startsWith("otpauth://")) return;
      try { const p = parseUri(f.secret.value); f.issuer.value ||= p.issuer; f.account.value ||= p.account; } catch {}
    });
    f.onsubmit = e => {
      e.preventDefault();
      const data = { issuer: f.issuer.value.trim(), account: f.account.value.trim(), group: f.group.value || null };
      if (a) Object.assign(a, data);
      else {
        let extra;
        try {
          const raw = f.secret.value.trim();
          extra = raw.startsWith("otpauth://") ? parseUri(raw) : { secret: raw.toUpperCase().replace(/[\s-]/g, "") };
          decodeBase32(extra.secret);
        } catch (err) { toast(err.message); return; }
        if (!withinLimit("codes")) return;
        S.accounts.push({ id: crypto.randomUUID(), ...extra, ...data, issuer: data.issuer || extra.issuer });
        toast(`${data.issuer} added`);
      }
      save(); closeSheet(); render();
    };
    if (!a) setTimeout(() => f.issuer.focus(), 300);
  });
}

function addFromUri(uri) {
  try {
    const p = parseUri(uri);
    decodeBase32(p.secret);
    const group = S.groups.some(g => g.id === filter) ? filter : null;
    if (!withinLimit("codes")) return;
    S.accounts.push({ id: crypto.randomUUID(), ...p, group });
    save(); closeSheet(); render(); toast(`${p.issuer} added`);
  } catch (err) { toast(err.message); }
}

let scanStream, scanTimer, scanBusy = false, lastScannedRaw = "", lastScanAt = 0;
async function startScan(root) {
  if (P.BarcodeScanner) return nativeScan(root);
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
  } catch { toast("Camera unavailable"); return; }
  root.innerHTML = `<h2>Scan QR code</h2><p class="sub">Point your camera at the setup QR code.</p>
    <p class="scan-progress" id="scanProgress" aria-live="polite" hidden></p>
    <video class="scanner" playsinline muted autoplay></video>
    <div class="btns"><button class="btn" type="button" data-cancel>Cancel</button></div>`;
  root.querySelector("[data-cancel]").onclick = closeSheet;
  const video = root.querySelector("video");
  video.srcObject = scanStream;
  const detector = new BarcodeDetector({ formats: ["qr_code"] });
  scanBusy = false;
  lastScannedRaw = "";
  lastScanAt = 0;
  scanTimer = setInterval(async () => {
    if (scanBusy || !video.videoWidth) return;
    scanBusy = true;
    try {
      const hits = await detector.detect(video);
      const hit = hits.find(barcode => barcode.rawValue?.startsWith("otpauth"));
      if (hit && (hit.rawValue !== lastScannedRaw || Date.now() - lastScanAt > 1500)) {
        lastScannedRaw = hit.rawValue;
        lastScanAt = Date.now();
        if (handleScanned(hit.rawValue, root) !== "pending") stopScan();
      }
    } catch (error) {
      console.error("Could not read the authenticator QR code.", error);
    } finally {
      scanBusy = false;
    }
  }, 300);
}
function handleScanned(raw, root) {
  if (!raw.startsWith("otpauth-migration://")) {
    addFromUri(raw);
    return "done";
  }
  try {
    const result = collectMigrationPart(pendingMigrationBatches, parseMigration(raw));
    if (!result.complete) {
      const message = result.isNew
        ? `QR code ${result.partsReceived} of ${result.batchSize} scanned. In Google Authenticator, tap Next, then scan the next QR code.`
        : `You already scanned QR code ${result.partIndex}. In Google Authenticator, tap Next to show the next one.`;
      if (P.BarcodeScanner) {
        // Wait for the user instead of reopening the scanner straight away: reopening at once
        // kept re-reading the same QR code in a loop.
        openSheet(`<h2>Scan the next QR code</h2>
          <p class="scan-progress">${esc(message)}</p>
          <div class="btns"><button class="btn" type="button" data-cancel>Cancel</button>
          <button class="btn primary" type="button" data-scan-next>${icon("scan")}Scan next</button></div>`, r => {
          r.querySelector("[data-cancel]").onclick = () => { pendingMigrationBatches.clear(); closeSheet(); };
          r.querySelector("[data-scan-next]").onclick = () => nativeScan(r);
        });
      } else if (result.isNew) {
        toast(message);
        const progress = root?.querySelector("#scanProgress");
        if (progress) { progress.hidden = false; progress.textContent = message; }
      }
      return "pending";
    }
    importAccounts({ accounts: result.accounts, unsupported: result.unsupported });
    return "done";
  } catch (error) {
    console.error("Could not read the Google Authenticator transfer QR.", error);
    toast(error.message || "Couldn't read that transfer code");
    return "done";
  }
}
const scanAvailable = () => !!(P.BarcodeScanner || ("BarcodeDetector" in window && navigator.mediaDevices));

// Android: Google's code scanner (no camera permission needed).
async function nativeScan(root) {
  const B = P.BarcodeScanner;
  try {
    const { available } = await B.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
      toast("Preparing scanner… try again in a moment");
      await B.installGoogleBarcodeScannerModule();
      return;
    }
    const { barcodes } = await B.scan({ formats: ["QR_CODE"] });
    const hit = barcodes?.find(b => b.rawValue?.startsWith("otpauth"));
    if (hit) handleScanned(hit.rawValue, root);
    else if (barcodes?.length) toast("That QR code isn't an authenticator code");
  } catch (err) {
    if (!/cancel/i.test(err?.message || "")) toast("Couldn't open the scanner");
  }
}

function stopScan() {
  clearInterval(scanTimer);
  scanStream?.getTracks().forEach(t => t.stop());
  scanStream = null;
}

function actionSheet(a) {
  openSheet(`
    <div class="sheet-head"><div class="avatar" style="--h:${hue(a.issuer)}">${esc(a.issuer[0]?.toUpperCase())}</div>
      <div class="names"><h2>${esc(a.issuer)}</h2><div class="acct">${esc(a.account)}</div></div></div>
    <ul class="menu">
      <li><button data-act="copy">${icon("copy")}Copy code</button></li>
      <li><button data-act="fav">${icon("star")}${a.fav ? "Remove from favorites" : "Add to favorites"}</button></li>
      <li><button data-act="move">${icon("folder")}<span>Move to category<small>${esc(S.groups.find(g => g.id === a.group)?.name || "Uncategorized")}</small></span></button></li>
      <li><button data-act="edit">${icon("edit")}Edit details</button></li>
      <li><button data-act="del" class="danger">${icon("trash")}Delete</button></li>
    </ul>`, root => root.querySelectorAll("[data-act]").forEach(b => b.onclick = () => {
    const act = b.dataset.act;
    if (act === "copy") { copy(a); closeSheet(); }
    if (act === "fav") { a.fav = !a.fav; save(); render(); closeSheet(); toast(a.fav ? "Added to favorites" : "Removed from favorites"); }
    if (act === "edit") accountSheet(a);
    if (act === "move") moveSheet(a);
    if (act === "del") confirmSheet(`Delete ${a.issuer}?`, "Removing this key won't turn off two-step verification on the service. You might lose access.", () => {
      S.accounts = S.accounts.filter(x => x !== a); save(); toast("Account deleted");
      const li = document.querySelector(`.card[data-id="${CSS.escape(a.id)}"]`);
      if (!li || reduceMotion.matches) return render();
      li.classList.add("leaving");
      setTimeout(render, 280);
    });
  }));
}

function moveSheet(a) {
  openSheet(`<h2>Move ${esc(a.issuer)}</h2><ul class="menu">
    ${[{ id: null, name: "Uncategorized" }, ...S.groups].map(g =>
      `<li><button data-g="${esc(g.id ?? "")}">${icon(a.group === g.id || (!a.group && !g.id) ? "check" : "folder")}${esc(g.name)}</button></li>`).join("")}
    <li><button data-new>${icon("plus")}New category…</button></li></ul>`, root => {
    root.querySelectorAll("[data-g]").forEach(b => b.onclick = () => {
      a.group = b.dataset.g || null; save(); render(); closeSheet(); toast("Moved");
    });
    root.querySelector("[data-new]").onclick = () => groupSheet(null, g => { a.group = g.id; });
  });
}

function groupSheet(g, after) {
  openSheet(`<h2>${g ? "Rename category" : "New category"}</h2>
    <form id="gForm">
      <label class="field"><span>Name</span><input name="name" required maxlength="24" placeholder="e.g. Banking" value="${esc(g?.name)}" /></label>
      <div class="btns"><button type="button" class="btn" data-cancel>Cancel</button>
      <button class="btn primary">${g ? "Save" : "Create"}</button></div>
    </form>`, root => {
    const f = root.querySelector("#gForm");
    root.querySelector("[data-cancel]").addEventListener("click", closeSheet);
    f.onsubmit = e => {
      e.preventDefault();
      const name = f.name.value.trim();
      if (S.groups.some(x => x !== g && x.name.toLowerCase() === name.toLowerCase())) { toast("That category already exists"); return; }
      if (g) g.name = name;
      else { if (!withinLimit("categories")) return; g = { id: "g-" + crypto.randomUUID().slice(0, 8), name }; S.groups.push(g); after?.(g); }
      save(); closeSheet(); render(); refreshPage();
    };
    setTimeout(() => f.name.focus(), 300);
  });
}

function deleteGroup(g) {
  confirmSheet(`Delete “${g.name}”?`, "Accounts in this category are kept and become uncategorized.", () => {
    S.groups = S.groups.filter(x => x !== g);
    S.accounts.forEach(a => { if (a.group === g.id) a.group = null; });
    S.collapsed = S.collapsed.filter(id => id !== g.id);
    if (filter === g.id) filter = "all";
    save(); render(); refreshPage(); toast("Category deleted");
  });
}

function confirmSheet(title, text, onYes, yesLabel = "Delete") {
  openSheet(`<h2>${esc(title)}</h2><p class="sub" style="margin-top:-8px">${esc(text)}</p>
    <div class="btns"><button class="btn" data-no>Cancel</button><button class="btn primary" data-yes>${esc(yesLabel)}</button></div>`, root => {
    root.querySelector("[data-no]").onclick = closeSheet;
    root.querySelector("[data-yes]").onclick = () => { onYes(); closeSheet(); };
  });
}

/* ---------- side drawer (top-right menu) ---------- */
function openDrawer() {
  drawer.innerHTML = `<div class="drawer-head"><button class="icon-btn" data-close aria-label="Close menu">${icon("close")}</button></div>
    <ul class="menu">
      <li><button data-m="plus" class="plus-item">${icon("star")}<span>Keykeep Plus<small>${isPlus() ? "Active — thank you!" : "Unlimited codes, more icons"}</small></span></button></li>
      <li><button data-m="categories">${icon("grid")}<span>Categories<small>Create, rename, delete and reorder</small></span></button></li>
      <li><button data-m="fold">${icon("fold")}<span>${S.collapsed.length ? "Expand all" : "Collapse all"}<small>Fold sections for a quick overview</small></span></button></li>
      <li><button data-m="import">${icon("upload")}<span>Import codes<small>Google Authenticator, files or links</small></span></button></li>
      <li><button data-m="export">${icon("download")}<span>Export codes<small>Backup file or links for other apps</small></span></button></li>
    </ul>
    <ul class="menu drawer-bottom">
      <li><button data-m="settings">${icon("settings")}<span>Settings<small>Security, appearance and data</small></span></button></li>
      <li><button data-m="about">${icon("shield")}<span>Privacy &amp; legal</span></button></li>
    </ul>`;
  drawer.querySelector("[data-close]").onclick = closeDrawer;
  drawer.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
    const m = b.dataset.m;
    closeDrawer();
    if (m === "fold") { S.collapsed = S.collapsed.length ? [] : ["fav", "none", ...S.groups.map(g => g.id)]; save(); render(); }
    if (m === "import") importSheet();
    if (m === "export") exportSheet();
    if (m === "plus") openPlus();
    if (m === "categories") openPage("categories");
    if (m === "settings") openPage("settings");
    if (m === "about") openPage("about");
  });
  resetDrag(drawer);
  drawer.classList.remove("closing");
  drawer.showModal();
}

/* ---------- full-screen pages ---------- */
let currentPage = null;
const PAGES = { settings: settingsPage, categories: categoriesPage, about: aboutPage, icons: iconsPage, plus: plusPage };
const PAGE_TITLES = { settings: "Settings", categories: "Categories", about: "Privacy & legal", icons: "App icon", plus: "Keykeep Plus" };
let pageStack = [];

function openPage(name, push = true) {
  if (push && currentPage && currentPage !== name) pageStack.push(currentPage);
  currentPage = name;
  page.querySelector(".page-title").textContent = PAGE_TITLES[name];
  refreshPage();
  page.querySelector(".page-body").scrollTop = 0;
  page.hidden = false;
  requestAnimationFrame(() => page.classList.add("open"));
}
function closePage() {
  if (!currentPage) return;
  const previous = pageStack.pop();
  if (previous) return openPage(previous, false);
  page.classList.remove("open");
  currentPage = null;
  setTimeout(() => { if (!currentPage) page.hidden = true; }, 380);
}
function refreshPage() {
  if (!currentPage) return;
  const body = page.querySelector(".page-body");
  body.innerHTML = "";
  PAGES[currentPage](body);
}
page.querySelector("[data-page-back]").addEventListener("click", closePage);

const toggleRow = (key, title, note, { disabled = false } = {}) =>
  `<label class="setting-row${disabled ? " unavailable" : ""}"><span><strong>${title}</strong><small>${note}</small></span>
    <input type="checkbox" data-setting="${key}"${S[key] ? " checked" : ""}${disabled ? " disabled" : ""}><span class="switch" aria-hidden="true"></span></label>`;
const linkRow = (action, ico, title, note = "", cls = "") =>
  `<button class="setting-row link-row ${cls}" type="button" data-action="${action}">${icon(ico)}<span><strong>${title}</strong>${note ? `<small>${note}</small>` : ""}</span>${icon("right")}</button>`;
const segmented = (key, options) => `<div class="segmented" role="radiogroup">${options.map(([v, l]) =>
  `<button type="button" role="radio" data-seg="${key}" data-value="${v}" aria-checked="${S[key] === v}">${l}</button>`).join("")}</div>`;

function settingsPage(root) {
  const bio = !!P.BiometricAuthNative;
  root.innerHTML = `
    <div class="settings-group">${linkRow("plus", "star", "Keykeep Plus", isPlus() ? "Active" : `Free plan · ${S.accounts.length} of ${limits().codes} codes`, "plus-row")}</div>
    <h3 class="settings-label">Security</h3>
    <div class="settings-group">
      ${toggleRow("biometric", "Biometric unlock", bio ? "Unlock Keykeep with your fingerprint, face or screen lock." : "Available in the Android app.", { disabled: !bio })}
      ${toggleRow("hidden", "Hide codes", "Show dots until you tap a code.")}
      ${toggleRow("autoHideOnBackground", "Hide codes when you leave", "Codes are hidden again when you switch apps.")}
      ${toggleRow("screenshotProtection", "Block screenshots", P.PrivacyScreen ? "Hide Keykeep in screenshots and the app switcher." : "Available in the Android app.", { disabled: !P.PrivacyScreen })}
      <div class="setting-row info-row">${icon("lock")}<span><strong>${secure() ? "Keys are encrypted" : "Encryption"}</strong>
        <small>${secure() ? "Stored with AES-256, using a key kept in your phone's secure hardware (Android Keystore)." : "In the Android app your keys are encrypted on the device. This browser preview stores them unencrypted."}</small></span></div>
    </div>

    <h3 class="settings-label">Appearance</h3>
    <div class="settings-group">
      <div class="setting-row stacked"><span><strong>Theme</strong></span>${segmented("theme", [["system", "System"], ["light", "Light"], ["dark", "Dark"]])}</div>
      <div class="setting-row stacked"><span><strong>Font</strong></span>
        ${selectField("font", Object.entries(FONTS).map(([value, f]) => ({ value, label: f.label, note: f.note })), S.font)}</div>
      ${linkRow("icons", "grid", "App icon", (APP_ICONS.find(i => i.id === currentIcon) || {}).name || "Keykeep")}
      ${toggleRow("haptics", "Haptic feedback", "Vibrate lightly when you copy or tap.")}
    </div>

    <h3 class="settings-label">Organize</h3>
    <div class="settings-group">
      ${linkRow("categories", "grid", "Categories", `${S.groups.length} categor${S.groups.length === 1 ? "y" : "ies"}`)}
      <div class="setting-row stacked"><span><strong>Sort accounts</strong></span>${segmented("sort", [["manual", "Order added"], ["az", "A–Z"]])}</div>
    </div>

    <h3 class="settings-label">Data</h3>
    <div class="settings-group">
      ${linkRow("import", "upload", "Import codes", "Google Authenticator, Aegis, files or links")}
      ${linkRow("export", "download", "Export codes", "Backup file or links for other apps")}
      ${linkRow("erase", "trash", "Erase all data", "", "danger")}
    </div>

    <div class="settings-group">${linkRow("about", "shield", "Privacy &amp; legal")}</div>
    <p class="version">Keykeep ${esc(APP_VERSION)}</p>`;

  enhanceSelects(root, (key, value) => { S[key] = value; save(); applyAppearance(); });
  root.querySelectorAll("[data-seg]").forEach(b => b.addEventListener("click", () => {
    const key = b.dataset.seg;
    S[key] = b.dataset.value; save(); applyAppearance(); render(); haptic();
    root.querySelectorAll(`[data-seg="${key}"]`).forEach(x => x.setAttribute("aria-checked", x === b));
  }));
  root.querySelectorAll("[data-setting]").forEach(control => control.addEventListener("change", async () => {
    const key = control.dataset.setting, value = control.checked;
    if (key === "screenshotProtection") {
      try { await setScreenshotProtection(value); }
      catch (error) { control.checked = S[key]; toast("Couldn't change screenshot protection"); console.error(error); return; }
    }
    if (key === "biometric" && value) {
      // Prove it works before turning it on, so nobody locks themselves out.
      if (!(await authenticate("Turn on biometric unlock"))) { control.checked = false; return; }
    }
    S[key] = value;
    if (key === "hidden") revealed.clear();
    save(); render(); haptic();
    if (key === "autoHideOnBackground" && value && document.hidden) maskCodes();
  }));
  root.querySelectorAll("[data-action]").forEach(b => b.addEventListener("click", () => {
    const action = b.dataset.action;
    if (action === "categories") openPage("categories");
    if (action === "icons") openPage("icons");
    if (action === "plus") openPlus();
    if (action === "about") openPage("about");
    if (action === "import") importSheet();
    if (action === "export") exportSheet();
    if (action === "erase") confirmSheet("Erase all data?",
      "This permanently removes every account, category and setting from this device. Export a backup first if you need one.",
      async () => {
        await eraseStorage();
        Object.assign(S, structuredClone(DEFAULTS));
        filter = "all"; query = ""; $("#search").value = "";
        applyAppearance(); setScreenshotProtection(S.screenshotProtection).catch(() => {});
        render(true); refreshPage(); toast("All data erased");
      }, "Erase");
  }));
}

function categoriesPage(root) {
  const count = id => S.accounts.filter(a => a.group === id).length;
  root.innerHTML = `
    <p class="page-intro">Categories group your accounts on the home screen. Use the arrows to change their order.</p>
    ${S.groups.length ? `<ul class="cat-list">${S.groups.map((g, i) => `
      <li class="cat-row" data-id="${esc(g.id)}">
        <span class="cat-icon">${icon("folder")}</span>
        <button class="cat-name" type="button" data-rename><strong>${esc(g.name)}</strong><small>${count(g.id)} account${count(g.id) === 1 ? "" : "s"}</small></button>
        <button class="icon-btn small" type="button" data-move="-1" aria-label="Move ${esc(g.name)} up"${i === 0 ? " disabled" : ""}>${icon("up")}</button>
        <button class="icon-btn small" type="button" data-move="1" aria-label="Move ${esc(g.name)} down"${i === S.groups.length - 1 ? " disabled" : ""}>${icon("down")}</button>
        <button class="icon-btn small danger" type="button" data-delete aria-label="Delete ${esc(g.name)}">${icon("trash")}</button>
      </li>`).join("")}</ul>` : `<div class="empty small"><strong>No categories yet</strong>Create one to organise your accounts.</div>`}
    <button class="btn primary wide" type="button" data-add>${icon("plus")}New category</button>`;
  root.querySelector("[data-add]").onclick = () => groupSheet();
  root.querySelectorAll(".cat-row").forEach(row => {
    const g = S.groups.find(x => x.id === row.dataset.id);
    row.querySelector("[data-rename]").onclick = () => groupSheet(g);
    row.querySelector("[data-delete]").onclick = () => deleteGroup(g);
    row.querySelectorAll("[data-move]").forEach(b => b.onclick = () => {
      const i = S.groups.indexOf(g), j = i + Number(b.dataset.move);
      if (j < 0 || j >= S.groups.length) return;
      [S.groups[i], S.groups[j]] = [S.groups[j], S.groups[i]];
      save(); render(); haptic(); refreshPage();
      page.querySelector(`.cat-row[data-id="${CSS.escape(g.id)}"]`)?.classList.add("moved");
    });
  });
}

function aboutPage(root) {
  root.innerHTML = `
    <p class="legal-copy"><strong>Independent app.</strong> Keykeep is not affiliated with or endorsed by Google or Microsoft. Google Authenticator is a Google LLC product and trademark; support for its account-transfer QR format is an interoperability feature only.</p>
    <p class="legal-copy"><strong>Your data.</strong> Account names, categories and secret keys are stored only on this device. In the Android app they are encrypted with a key held in the Android Keystore. Keykeep has no account, analytics, ads or cloud sync.</p>
    <p class="legal-copy"><strong>Optional features.</strong> QR scanning runs only when you start it. The Android scanner may download Google's scanner module. Copying a code puts it on the device clipboard; exports contain unencrypted secret keys. Handle both carefully.</p>
    <p class="legal-copy">This software and its compatibility are provided without a guarantee. Keep a safe backup and verify recovery codes with each service. See <code>PRIVACY.md</code> and <code>THIRD_PARTY_NOTICES.md</code>.</p>`;
}

/* ---------- alternative app icons ---------- */
let APP_ICONS = [{ id: "default", name: "Keykeep", group: "Classic", colors: ["#ff5a36", "#ff5a36"] }];
let currentIcon = "default";
async function loadAppIcons() {
  try { APP_ICONS = await (await fetch("app-icons.json")).json(); } catch (error) { console.warn("Could not load app icons.", error); }
  if (P.AppIcon) { try { currentIcon = (await P.AppIcon.getIcon()).id; } catch {} }
  else currentIcon = S.appIcon || "default";
}

const iconTile = (ic, size = 64) =>
  `<img class="icon-tile" src="icons/${ic.id}.png" alt="" style="--s:${size}px" />`;

function iconsPage(root) {
  const groups = [...new Set(APP_ICONS.map(i => i.group))];
  root.innerHTML = `
    <div class="icon-hero">${iconTile(APP_ICONS.find(i => i.id === currentIcon) || APP_ICONS[0], 96)}
      <strong>${esc((APP_ICONS.find(i => i.id === currentIcon) || APP_ICONS[0]).name)}</strong></div>
    ${groups.map(g => `<h3 class="settings-label">${esc(g)}</h3>
      <div class="icon-grid">${APP_ICONS.filter(i => i.group === g).map(ic => `
        <button type="button" class="icon-choice" data-icon-id="${ic.id}" aria-pressed="${ic.id === currentIcon}">
          ${iconTile(ic)}<span>${esc(ic.name)}${isProIcon(ic) && !isPlus() ? ` ${icon("lock")}` : ""}</span></button>`).join("")}</div>`).join("")}
    <p class="page-intro small">${P.AppIcon ? "Your home screen can take a few seconds to show the new icon." : "Changing the home-screen icon works in the Android app."}</p>`;
  root.querySelectorAll("[data-icon-id]").forEach(b => b.onclick = async () => {
    const id = b.dataset.iconId;
    if (isProIcon(APP_ICONS.find(i => i.id === id)) && !isPlus()) return openPlus("icons");
    if (id === currentIcon) return;
    if (P.AppIcon) {
      try { await P.AppIcon.setIcon({ id }); }
      catch (error) { console.error(error); return toast("Couldn't change the app icon"); }
    }
    currentIcon = S.appIcon = id; save(); haptic();
    refreshPage();
    toast(`App icon changed to ${APP_ICONS.find(i => i.id === id).name}`);
  });
}

/* ---------- Keykeep Plus (subscriptions) ----------
   One "plus" entitlement in RevenueCat, unlocked by either
     - Google Play Billing, when the app was installed from Google Play, or
     - Stripe (RevenueCat Web Billing), for the GitHub APK.
   Until billing.config.json has a RevenueCat key, purchases run in TEST MODE: nothing is
   charged and Plus is only simulated on this device. */
const PLUS = { active: false, mode: "test", store: "web", config: {}, packages: {}, expires: null, willRenew: false };
const PRO_ICON_GROUP = "More";
const limits = () => PLUS.config.limits || { codes: 50, categories: 100 };

async function initBilling() {
  try { PLUS.config = await (await fetch("billing.config.json")).json(); } catch { PLUS.config = {}; }
  if (P.InstallSource) {
    try { PLUS.store = (await P.InstallSource.getInstaller()).fromPlayStore ? "play" : "web"; } catch {}
  }
  const key = PLUS.config.revenueCatApiKey;
  if (P.Purchases && key) {
    PLUS.mode = "live";
    try {
      await P.Purchases.configure({ apiKey: key });
      await refreshPlus();
      if (PLUS.store === "play") await loadPackages();
    } catch (error) { console.error("Could not start billing.", error); }
  } else {
    PLUS.mode = "test";
    PLUS.active = !!S.plusTest;
  }
  render();
}

function applyCustomerInfo(info) {
  const ent = info?.entitlements?.active?.[PLUS.config.entitlement || "plus"];
  PLUS.active = !!ent;
  PLUS.expires = ent?.expirationDate || null;
  PLUS.willRenew = !!ent?.willRenew;
}
async function refreshPlus() {
  if (PLUS.mode !== "live") return;
  try { applyCustomerInfo((await P.Purchases.getCustomerInfo()).customerInfo); } catch (error) { console.error(error); }
}
async function loadPackages() {
  try {
    const offerings = await P.Purchases.getOfferings();
    for (const pkg of offerings?.current?.availablePackages || []) {
      if (pkg.packageType === "MONTHLY") PLUS.packages.monthly = pkg;
      if (pkg.packageType === "LIFETIME") PLUS.packages.lifetime = pkg;
    }
  } catch (error) { console.error("Could not load Keykeep Plus plans.", error); }
}

const isPlus = () => PLUS.active;
const isProIcon = ic => ic.group === PRO_ICON_GROUP;

// Returns true if one more item of this kind may be added; otherwise opens the paywall.
function withinLimit(kind, adding = 1) {
  if (isPlus()) return true;
  const count = kind === "codes" ? S.accounts.length : S.groups.length;
  if (count + adding <= limits()[kind]) return true;
  openPlus(kind);
  return false;
}
const remainingCodes = () => isPlus() ? Infinity : Math.max(0, limits().codes - S.accounts.length);

let plusReason = null;
function openPlus(reason = null) {
  plusReason = reason;
  closeSheet(); closeDrawer();
  openPage("plus");
}

function priceOf(kind) {
  const pkg = PLUS.packages[kind];
  if (pkg?.product?.priceString) return pkg.product.priceString;
  return kind === "monthly" ? "€0.99" : "€4.99";
}

function plusPage(root) {
  const L = limits();
  const reasons = {
    codes: `You've reached ${L.codes} codes on the free plan.`,
    categories: `You've reached ${L.categories} categories on the free plan.`,
    icons: "This app icon is part of Keykeep Plus."
  };
  if (isPlus()) {
    root.innerHTML = `
      <div class="plus-hero"><span class="plus-badge">${icon("star")}</span><h2>You have Keykeep Plus</h2>
        <p>${PLUS.mode === "test" ? "Test mode — simulated on this device, nothing was charged." :
          PLUS.expires ? `${PLUS.willRenew ? "Renews" : "Ends"} on ${new Date(PLUS.expires).toLocaleDateString()}.` : "Lifetime — thank you!"}</p></div>
      <ul class="plus-features">${plusFeatures()}</ul>
      ${PLUS.mode === "live" ? `<button class="btn wide" type="button" data-manage>Manage subscription</button>` : `<button class="btn wide" type="button" data-test-off>End test Plus</button>`}`;
    root.querySelector("[data-manage]")?.addEventListener("click", manageSubscription);
    root.querySelector("[data-test-off]")?.addEventListener("click", () => { S.plusTest = false; PLUS.active = false; save(); render(); refreshPage(); toast("Test Plus ended"); });
    return;
  }
  root.innerHTML = `
    <div class="plus-hero"><span class="plus-badge">${icon("star")}</span><h2>Keykeep Plus</h2>
      <p>${plusReason && reasons[plusReason] ? esc(reasons[plusReason]) + " " : ""}Unlock everything, support an independent app.</p></div>
    <ul class="plus-features">${plusFeatures()}</ul>
    <div class="plans" role="radiogroup">
      <button type="button" class="plan" role="radio" data-plan="monthly" aria-checked="true">
        <span class="plan-tag">7 days free</span><strong>Monthly</strong>
        <span class="plan-price">${esc(priceOf("monthly"))}<small> / month</small></span><small>after a 7-day free trial · cancel anytime</small></button>
      <button type="button" class="plan" role="radio" data-plan="lifetime" aria-checked="false">
        <span class="plan-tag best">Best value</span><strong>Lifetime</strong>
        <span class="plan-price">${esc(priceOf("lifetime"))}<small> once</small></span><small>pay once, keep Plus forever</small></button>
    </div>
    <button class="btn primary wide plus-buy" type="button" data-buy>Start free trial</button>
    <button class="text-link" type="button" data-restore>Restore purchases</button>
    <p class="plus-fine">${PLUS.mode === "test"
      ? "<b>Test mode:</b> payments aren't set up yet, so nothing is charged and Plus is only simulated on this device."
      : PLUS.store === "play" ? "Payment is handled by Google Play. Subscriptions renew automatically until cancelled in Google Play."
      : "Secure checkout by Stripe. Subscriptions renew automatically until cancelled; manage them from the link in your receipt email."}
      Your free codes always keep working.</p>`;
  let plan = "monthly";
  const buy = root.querySelector("[data-buy]");
  root.querySelectorAll("[data-plan]").forEach(b => b.addEventListener("click", () => {
    plan = b.dataset.plan;
    root.querySelectorAll("[data-plan]").forEach(x => x.setAttribute("aria-checked", x === b));
    buy.textContent = plan === "monthly" ? "Start free trial" : `Buy lifetime for ${priceOf("lifetime")}`;
    haptic();
  }));
  buy.addEventListener("click", () => purchase(plan, buy));
  root.querySelector("[data-restore]").addEventListener("click", restorePlus);
}

function plusFeatures() {
  const L = limits();
  return [
    ["Unlimited codes", `Free: up to ${L.codes}`],
    ["Unlimited categories", `Free: up to ${L.categories}`],
    ["7 extra app icons", "Holo, Chrome, Aurora, Midnight, Ocean, Sunset and Rose Gold"],
    ["Support Keykeep", "Help keep it independent, private and ad-free"]
  ].map(([t, n]) => `<li>${icon("check")}<span><strong>${t}</strong><small>${n}</small></span></li>`).join("");
}

async function purchase(plan, button) {
  if (PLUS.mode === "test") {
    S.plusTest = true; PLUS.active = true; save(); haptic();
    toast(plan === "monthly" ? "Test mode: free trial started" : "Test mode: Lifetime unlocked");
    render(); refreshPage();
    return;
  }
  button.disabled = true;
  try {
    if (PLUS.store === "play") {
      const pkg = PLUS.packages[plan];
      if (!pkg) { toast("This plan isn't available right now"); return; }
      const { customerInfo } = await P.Purchases.purchasePackage({ aPackage: pkg });
      applyCustomerInfo(customerInfo);
      if (isPlus()) { toast("Welcome to Keykeep Plus!"); render(); refreshPage(); }
    } else {
      // Stripe checkout via a RevenueCat Web Purchase Link, tied to this device's customer ID.
      const base = PLUS.config.webPurchaseLink;
      if (!base) { toast("Web checkout isn't set up yet"); return; }
      const { appUserID } = await P.Purchases.getAppUserID();
      const url = `${base.replace(/\/$/, "")}/${encodeURIComponent(appUserID)}?package_id=${plan === "monthly" ? "$rc_monthly" : "$rc_lifetime"}`;
      window.open(url, "_blank");
      toast("Finish checkout in your browser, then come back to Keykeep");
    }
  } catch (error) {
    if (!error?.userCancelled && !/cancel/i.test(error?.code || error?.message || "")) toast("The purchase didn't go through");
  } finally {
    button.disabled = false;
  }
}

async function restorePlus() {
  if (PLUS.mode === "test") return toast(S.plusTest ? "Test Plus is already active" : "Nothing to restore in test mode");
  try {
    applyCustomerInfo((await P.Purchases.restorePurchases()).customerInfo);
    toast(isPlus() ? "Keykeep Plus restored" : "No purchases found for this account");
    render(); refreshPage();
  } catch { toast("Couldn't restore purchases"); }
}

function manageSubscription() {
  if (PLUS.store === "play") window.open("https://play.google.com/store/account/subscriptions?package=com.keykeep.authenticator", "_blank");
  else toast("Use the “Manage subscription” link in your Stripe receipt email");
}

// Stripe checkout success page links back with keykeep://redeem_web_purchase?... (RevenueCat redemption link).
P.App?.addListener("appUrlOpen", async ({ url }) => {
  if (PLUS.mode !== "live" || !url?.startsWith("keykeep://")) return;
  try {
    const { webPurchaseRedemption } = await P.Purchases.parseAsWebPurchaseRedemption({ urlString: url });
    if (!webPurchaseRedemption) return;
    const result = await P.Purchases.redeemWebPurchase({ webPurchaseRedemption });
    if (result?.customerInfo) applyCustomerInfo(result.customerInfo); else await refreshPlus();
    toast(isPlus() ? "Welcome to Keykeep Plus!" : "Couldn't activate that purchase");
    render(); refreshPage();
  } catch (error) { console.error(error); toast("Couldn't activate that purchase"); }
});

/* ---------- security: screenshots + biometric lock ---------- */
async function setScreenshotProtection(on) {
  if (!P.PrivacyScreen) return;
  await P.PrivacyScreen.setEnabled({ enabled: on });
}
async function applyScreenshotProtection() {
  try { await setScreenshotProtection(S.screenshotProtection !== false); }
  catch (error) { console.error("Could not apply Android screenshot protection.", error); }
}

let authenticating = false;
async function authenticate(reason) {
  const B = P.BiometricAuthNative;
  if (!B) return false;
  try {
    const status = await B.checkBiometry();
    if (!status.isAvailable && !status.deviceIsSecure) {
      toast("Set up a fingerprint, face or screen lock on your phone first");
      return false;
    }
    authenticating = true;
    await B.internalAuthenticate({ reason, androidTitle: "Keykeep", androidSubtitle: reason, allowDeviceCredential: true });
    return true;
  } catch (error) {
    if (!/cancel/i.test(error?.code || error?.message || "")) toast("Couldn't verify it's you");
    return false;
  } finally {
    authenticating = false;
  }
}

const LOCK_AFTER_MS = 10000;
let locked = false, backgroundedAt = 0;
function showLock() {
  locked = true;
  $("#lock").hidden = false;
  document.body.classList.add("is-locked");
}
async function unlock() {
  if (await authenticate("Unlock Keykeep")) {
    locked = false;
    $("#lock").classList.add("leaving");
    document.body.classList.remove("is-locked");
    setTimeout(() => { $("#lock").hidden = true; $("#lock").classList.remove("leaving"); }, 300);
  }
}
$("#unlockBtn").addEventListener("click", unlock);

let awayMasked = false;
function maskCodes() {
  revealed.clear();
  if (S.autoHideOnBackground) awayMasked = true;
  tick();
}

// Export: "backup" = Keykeep JSON (keeps groups), "links" = otpauth:// list most authenticator apps can import.
async function exportBackup(kind = "backup") {
  const date = new Date().toISOString().slice(0, 10);
  const [text, name, type] = kind === "links"
    ? [S.accounts.map(toUri).join("\n") + "\n", `keykeep-codes-${date}.txt`, "text/plain"]
    : [JSON.stringify({ app: "keykeep", version: 3, groups: S.groups, accounts: S.accounts }, null, 2), `keykeep-backup-${date}.json`, "application/json"];
  if (P.Filesystem && P.Share) {
    // Android: write to the app cache, then let the user pick where it goes (Drive, Files, …).
    try {
      const { uri } = await P.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" });
      await P.Share.share({ title: "Keykeep export", files: [uri] });
    } catch (err) {
      if (!/cancel/i.test(err?.message || "")) toast("Couldn't export");
    }
    return;
  }
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  link.click(); URL.revokeObjectURL(link.href);
  toast("Exported — keep the file somewhere safe");
}

function toUri(a) {
  const label = encodeURIComponent(a.issuer) + (a.account ? ":" + encodeURIComponent(a.account) : "");
  const q = new URLSearchParams({ secret: a.secret, issuer: a.issuer });
  if ((a.digits || 6) !== 6) q.set("digits", a.digits);
  if ((a.period || 30) !== 30) q.set("period", a.period);
  return `otpauth://totp/${label}?${q}`;
}

function base32(bytes) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "", out = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += A[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}

// Google Authenticator "Transfer accounts" QR: otpauth-migration://offline?data=<base64 protobuf>
function parseMigration(uri) {
  const parsedUrl = new URL(uri);
  if (parsedUrl.protocol !== "otpauth-migration:" || parsedUrl.hostname !== "offline") {
    throw new Error("That isn't a Google Authenticator transfer QR.");
  }
  // URLSearchParams decodes %2B and treats unescaped '+' as a space in Base64.
  const encoded = (parsedUrl.searchParams.get("data") || "").replace(/ /g, "+").replace(/-/g, "+").replace(/_/g, "/");
  if (!encoded) throw new Error("The transfer QR does not contain any account data.");
  const data = encoded + "=".repeat((4 - encoded.length % 4) % 4);
  let buf;
  try {
    buf = Uint8Array.from(atob(data), character => character.charCodeAt(0));
  } catch {
    throw new Error("The transfer QR contains invalid Base64 data.");
  }
  const read = bytes => {
    const fields = [];
    let i = 0;
    const varint = () => {
      let value = 0n, count = 0, byte;
      do {
        if (i >= bytes.length || count >= 10) throw new Error("The transfer QR contains invalid account data.");
        byte = bytes[i++];
        value |= BigInt(byte & 127) << BigInt(count++ * 7);
      } while (byte & 128);
      return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value;
    };
    while (i < bytes.length) {
      const tag = varint();
      if (typeof tag !== "number") throw new Error("The transfer QR contains invalid account data.");
      const no = tag >>> 3, wt = tag & 7;
      if (!no) throw new Error("The transfer QR contains invalid account data.");
      if (wt === 0) fields.push([no, varint()]);
      else if (wt === 2) {
        const len = varint();
        if (len > bytes.length - i) throw new Error("The transfer QR contains incomplete account data.");
        fields.push([no, bytes.slice(i, i + len)]);
        i += len;
      } else if (wt === 5) {
        if (bytes.length - i < 4) throw new Error("The transfer QR contains incomplete account data.");
        i += 4;
      } else if (wt === 1) {
        if (bytes.length - i < 8) throw new Error("The transfer QR contains incomplete account data.");
        i += 8;
      } else throw new Error("The transfer QR uses an unsupported data format.");
    }
    return fields;
  };
  const dec = new TextDecoder();
  const fields = read(buf);
  const payload = new Map(fields);
  // Field 5 (batch id) is a random int32; negative ids are encoded as 10-byte varints and
  // decode to a BigInt. That is valid, so only the version/size/index fields are checked here.
  if ([2, 3, 4].some(number => typeof payload.get(number) === "bigint")) {
    throw new Error("The Google Authenticator transfer QR has invalid batch information.");
  }
  const accounts = [];
  let unsupported = 0;
  for (const [, otp] of fields.filter(([number]) => number === 1)) {
    const accountFields = new Map(read(otp));
    const type = accountFields.get(6);
    const secret = accountFields.get(1);
    if (!secret || type === 1 || (type !== undefined && type !== 0 && type !== 2)) {
      unsupported++;
      continue;
    }
    try {
      const name = accountFields.get(2) ? dec.decode(accountFields.get(2)) : "";
      const issuer = accountFields.get(3) ? dec.decode(accountFields.get(3)) : "";
      const [labelIssuer, labelAccount] = name.includes(":") ? name.split(/:(.*)/) : ["", name];
      const account = {
        issuer: issuer || labelIssuer || labelAccount || "Account",
        account: issuer || labelIssuer ? labelAccount.trim() : "",
        secret: base32(secret),
        digits: accountFields.get(5) === 2 ? 8 : 6,
        period: 30
      };
      decodeBase32(account.secret);
      accounts.push(account);
    } catch (error) {
      unsupported++;
      console.warn("Skipping an unsupported account in the Google Authenticator transfer.", error);
    }
  }
  const batchSize = payload.get(3) || 1;
  const batchIndex = payload.get(4) || 0;
  if (batchSize < 1 || batchSize > 100 || batchIndex < 0 || batchIndex >= batchSize) {
    throw new Error("The Google Authenticator transfer QR has invalid batch information.");
  }
  return {
    accounts,
    unsupported,
    batchSize,
    batchIndex,
    batchId: String(payload.get(5) ?? 0)
  };
}

function collectMigrationPart(batches, migration) {
  if (migration.batchSize === 1) {
    return { complete: true, accounts: migration.accounts, unsupported: migration.unsupported };
  }
  const key = `${migration.batchId}:${migration.batchSize}`;
  let batch = batches.get(key);
  if (!batch) {
    batch = { batchSize: migration.batchSize, parts: new Map(), unsupported: 0 };
    batches.set(key, batch);
  }
  const isNew = !batch.parts.has(migration.batchIndex);
  if (isNew) {
    batch.parts.set(migration.batchIndex, migration.accounts);
    batch.unsupported += migration.unsupported;
  }
  if (batch.parts.size < batch.batchSize) {
    return { complete: false, isNew, partIndex: migration.batchIndex + 1, partsReceived: batch.parts.size, batchSize: batch.batchSize };
  }
  batches.delete(key);
  return {
    complete: true,
    accounts: Array.from({ length: batch.batchSize }, (_, index) => batch.parts.get(index)).flat(),
    unsupported: batch.unsupported
  };
}

// Turns any supported text (Keykeep JSON, Aegis JSON, otpauth links, migration links) into accounts.
function parseImport(text) {
  let data = null;
  try { data = JSON.parse(text); } catch {}
  if (data) {
    if (Array.isArray(data.accounts)) return { accounts: data.accounts, groups: data.groups || [] };
    if (Array.isArray(data.db?.entries)) {
      return { accounts: data.db.entries.filter(e => e.type === "totp").map(e => ({
        issuer: e.issuer || e.name, account: e.issuer ? e.name : "", secret: e.info.secret, digits: e.info.digits || 6, period: e.info.period || 30 })) };
    }
    if (typeof data.db === "string") throw new Error("This Aegis backup is encrypted. Export it again with encryption turned off.");
    const fromApp = parseAppExport(data);
    if (fromApp) return { accounts: fromApp };
  }
  const accounts = [];
  const batches = new Map();
  let unsupported = 0;
  for (const uri of text.match(/otpauth(-migration)?:\/\/[^\s"'<>,]+/g) || []) {
    if (!uri.startsWith("otpauth-migration")) {
      accounts.push(parseUri(uri));
      continue;
    }
    const result = collectMigrationPart(batches, parseMigration(uri));
    if (result.complete) {
      accounts.push(...result.accounts);
      unsupported += result.unsupported;
    }
  }
  if (batches.size) {
    const batch = batches.values().next().value;
    throw new Error(`This transfer has multiple QR codes. Scanned ${batch.parts.size} of ${batch.batchSize}; scan the remaining QR codes or paste all transfer links together.`);
  }
  return { accounts, unsupported };
}

function importAccounts({ accounts, groups = [], unsupported = 0 }) {
  const norm = s => String(s || "").toUpperCase().replace(/[\s=-]/g, "");
  const known = new Set(S.accounts.map(a => norm(a.secret)));
  for (const g of groups) if (!S.groups.some(x => x.id === g.id)) S.groups.push({ id: g.id, name: g.name });
  const target = S.groups.some(g => g.id === filter) ? filter : null;
  let duplicates = 0, invalid = 0;
  const fresh = accounts.filter(a => {
    const key = norm(a.secret);
    if (key && known.has(key)) {
      duplicates++;
      return false;
    }
    try { decodeBase32(key); } catch {
      invalid++;
      return false;
    }
    known.add(key);
    a.secret = key;
    return true;
  });
  const room = remainingCodes();
  const overLimit = fresh.length > room ? fresh.splice(room).length : 0;
  S.accounts.push(...fresh.map(a => ({
    id: crypto.randomUUID(), issuer: a.issuer || "Account", account: a.account || "", secret: a.secret,
    digits: a.digits || 6, period: a.period || 30, fav: !!a.fav,
    group: a.group && S.groups.some(g => g.id === a.group) ? a.group : target
  })));
  save(); closeSheet(); render(true);
  const skipped = unsupported + invalid;
  toast(fresh.length
    ? `Imported ${fresh.length} account${fresh.length === 1 ? "" : "s"}${duplicates ? ` · ${duplicates} duplicates` : ""}${skipped ? ` · ${skipped} unsupported` : ""}`
    : duplicates && !skipped ? "Those accounts are already here"
      : skipped ? `No codes imported · ${duplicates ? `${duplicates} duplicates · ` : ""}${skipped} unsupported`
        : "No codes found");
  if (overLimit) {
    toast(`Imported ${fresh.length} · ${overLimit} more need Keykeep Plus`);
    setTimeout(() => openPlus("codes"), 700);
  }
}

function importSheet() {
  openSheet(`<h2>Import codes</h2><p class="sub">From Keykeep, Google Authenticator, Aegis, 2FAS, Bitwarden and other apps.</p>
    <ul class="menu">
      ${scanAvailable() ? `<li><button data-i="scan">${icon("scan")}<span>Scan a QR code<small>Setup or transfer QR codes</small></span></button></li>` : ""}
      <li><button data-i="file">${icon("upload")}<span>Choose a file<small>Keykeep, Aegis, 2FAS, Bitwarden, andOTP or Ente export</small></span></button></li>
      <li><button data-i="paste">${icon("copy")}<span>Paste links<small>otpauth:// or otpauth-migration:// links</small></span></button></li>
    </ul>`, root => root.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
    const i = b.dataset.i;
    if (i === "scan") startScan(root);
    if (i === "file") $("#importFile").click();
    if (i === "paste") openSheet(`<h2>Paste links</h2><form id="pasteForm">
        <label class="field"><textarea name="t" rows="5" required placeholder="otpauth://totp/…"></textarea></label>
        <div class="btns"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Import</button></div></form>`, r => {
      const f = r.querySelector("#pasteForm");
      r.querySelector("[data-cancel]").onclick = closeSheet;
      f.onsubmit = e => {
        e.preventDefault();
        try { importAccounts(parseImport(f.t.value)); }
        catch (error) { toast(error.message || "Couldn't import those codes"); }
      };
      setTimeout(() => f.t.focus(), 300);
    });
  }));
}

// 2FAS (.2fas), Bitwarden Authenticator and andOTP JSON exports.
function parseAppExport(data) {
  if (Array.isArray(data.services)) { // 2FAS
    if (data.servicesEncrypted) throw new Error("This 2FAS backup is password-protected. Export it again without a password.");
    return data.services.filter(s => s.secret && (s.otp?.tokenType || "TOTP").toUpperCase() === "TOTP").map(s => ({
      issuer: s.otp?.issuer || s.name, account: s.otp?.account || s.otp?.label || "",
      secret: s.secret, digits: s.otp?.digits || 6, period: s.otp?.period || 30
    }));
  }
  if (Array.isArray(data.items)) { // Bitwarden / Bitwarden Authenticator
    if (data.encrypted) throw new Error("This Bitwarden export is encrypted. Export it again as plain .json.");
    return data.items.filter(i => i.login?.totp).map(i => {
      const totp = String(i.login.totp);
      if (totp.startsWith("otpauth://")) { const p = parseUri(totp); return { ...p, issuer: p.issuer || i.name, account: p.account || i.login.username || "" }; }
      return { issuer: i.name, account: i.login.username || "", secret: totp, digits: 6, period: 30 };
    });
  }
  if (Array.isArray(data) && data.some(e => e && e.secret && ("label" in e || "issuer" in e))) { // andOTP
    return data.filter(e => e.secret && (e.type || "TOTP").toUpperCase() === "TOTP").map(e => ({
      issuer: e.issuer || e.label, account: e.issuer ? e.label || "" : "", secret: e.secret, digits: e.digits || 6, period: e.period || 30
    }));
  }
  return null;
}

function exportSheet() {
  if (!S.accounts.length) return toast("Nothing to export yet");
  openSheet(`<h2>Export codes</h2><p class="sub">Exported files contain your secret keys unencrypted. Store them safely.</p>
    <ul class="menu">
      <li><button data-e="backup">${icon("download")}<span>Keykeep backup (.json)<small>Everything, including groups and favorites</small></span></button></li>
      <li><button data-e="links">${icon("download")}<span>Links for other apps (.txt)<small>otpauth:// links for Aegis, 2FAS, Bitwarden…</small></span></button></li>
      <li><button data-e="copy">${icon("copy")}<span>Copy links<small>All otpauth:// links to the clipboard</small></span></button></li>
    </ul>`, root => root.querySelectorAll("[data-e]").forEach(b => b.onclick = async () => {
    const e = b.dataset.e;
    if (e !== "copy") return exportBackup(e);
    const text = S.accounts.map(toUri).join("\n");
    try {
      if (P.Clipboard) await P.Clipboard.write({ string: text }); else await navigator.clipboard.writeText(text);
      toast(`Copied ${S.accounts.length} link${S.accounts.length === 1 ? "" : "s"}`);
    } catch { toast("Couldn't copy"); }
    closeSheet();
  }));
}

$("#importFile").addEventListener("change", async e => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try { importAccounts(parseImport(await file.text())); }
  catch (err) { toast(err.message || "Couldn't read that file"); }
});

/* ---------- events ---------- */
$("#list").addEventListener("click", e => {
  const head = e.target.closest(".folder-head");
  if (head) {
    // Toggle in place (no re-render) so the fold animates smoothly.
    const folder = head.parentElement, id = folder.dataset.folder;
    const open = folder.classList.toggle("open");
    head.setAttribute("aria-expanded", open);
    S.collapsed = open ? S.collapsed.filter(x => x !== id) : [...S.collapsed, id];
    save(); haptic();
    return;
  }
  const li = e.target.closest(".card");
  if (!li) return;
  const a = byId(li.dataset.id);
  if (e.target.closest("[data-more]")) return actionSheet(a);
  if (awayMasked && !S.hidden) { awayMasked = false; tick(); return; } // codes were hidden because you left the app
  if (S.hidden && !revealed.has(a.id)) { revealed.add(a.id); tick(); setTimeout(() => { revealed.delete(a.id); tick(); }, 15000); return; }
  copy(a);
});
$("#list").addEventListener("contextmenu", e => {
  const li = e.target.closest(".card");
  if (li) { e.preventDefault(); actionSheet(byId(li.dataset.id)); }
});
$("#chips").addEventListener("click", e => {
  if (e.target.closest("#newGroup")) return groupSheet();
  const chip = e.target.closest("[data-filter]");
  if (!chip) return;
  filter = chip.dataset.filter; haptic(); render(true);
});
$("#search").addEventListener("input", e => { query = e.target.value; render(); });
$("#fab").addEventListener("click", () => accountSheet());
$("#menuBtn").addEventListener("click", openDrawer);
$("#searchBar").addEventListener("click", e => { if (!e.target.closest("button")) $("#search").focus(); });

function onLeave() {
  backgroundedAt = Date.now();
  revealed.clear();
  if (S.autoHideOnBackground) awayMasked = true;
  tick();
}
function onReturn() {
  // Re-lock after 10 s away (the fingerprint prompt, scanner and share sheet also pause the app briefly).
  if (S.biometric && P.BiometricAuthNative && !authenticating && !locked && backgroundedAt && Date.now() - backgroundedAt > LOCK_AFTER_MS) {
    showLock(); unlock();
  }
  backgroundedAt = 0;
  tick();
}
document.addEventListener("visibilitychange", () => document.hidden ? onLeave() : onReturn());

// Android back button: close dialog → page → search/filter → leave app.
P.App?.addListener("backButton", () => {
  if (locked) return P.App.minimizeApp();
  if (sheet.open) return closeSheet();
  if (drawer.open) return closeDrawer();
  if (currentPage) return closePage();
  if (query) { query = $("#search").value = ""; return render(true); }
  if (filter !== "all") { filter = "all"; return render(true); }
  P.App.minimizeApp();
});

async function init() {
  Object.assign(S, DEFAULTS, await loadState());
  if (!FONTS[S.font]) S.font = "system";
  applyAppearance();
  loadAppIcons();
  initBilling();
  if (S.biometric && P.BiometricAuthNative) showLock();
  render(true);
  applyScreenshotProtection();
  setInterval(tick, 1000);
  requestAnimationFrame(animateBars);
  document.body.classList.add("ready");
  if (secure() && localStorage.getItem(STORE)) save(); // move old unencrypted data into encrypted storage
  if (locked) unlock();
}
init();

if (!isNative && "serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
