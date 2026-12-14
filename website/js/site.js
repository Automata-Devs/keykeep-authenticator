// The home page: latest release (version, size, checksum), direct APK download on Android, a QR code
// for phones on desktop, "What's new" from the release notes, and the hero phones: the real app's
// account list (its own CSS from preview.css and icons from app-icons.js) with live codes.
import { icon } from "./app-icons.js";

const REPO = "Automata-Devs/keykeep-authenticator";
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const isAndroid = /Android/i.test(navigator.userAgent);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ---------- latest release ---------- */
// Cached for 10 minutes per tab: the unauthenticated GitHub API allows 60 requests an hour per visitor.
async function loadReleases() {
  const KEY = "keykeep.releases", cached = JSON.parse(sessionStorage.getItem(KEY) || "null");
  if (cached && Date.now() - cached.at < 600e3) return cached.releases;
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=4`, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const releases = (await res.json()).filter(r => !r.draft && !r.prerelease)
    .map(({ tag_name, html_url, published_at, body, assets }) => ({ tag_name, html_url, published_at, body, assets: assets.map(({ name, size, digest, browser_download_url }) => ({ name, size, digest, browser_download_url })) }));
  try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), releases })); } catch {}
  return releases;
}

const loadScript = src => new Promise((ok, fail) => document.head.append(Object.assign(document.createElement("script"), { src, onload: ok, onerror: fail })));

function showDownload(release) {
  const apk = release.assets.find(a => a.name.endsWith(".apk"));
  if (!apk) return;
  const version = release.tag_name.replace(/^v/, "");
  const sha = apk.digest?.replace(/^sha256:/, "") || release.body?.match(/SHA-256:\s*`?([0-9a-f]{64})/i)?.[1];
  for (const a of $$("[data-download]")) {
    if (!isAndroid) continue;
    a.href = apk.browser_download_url; // straight to the file: Android's browser downloads it
    $("[data-download-label]", a).textContent = `Download Keykeep ${version}`;
  }
  for (const el of $$("[data-version]")) el.textContent = `Version ${version} · ${(apk.size / 1048576).toFixed(1)} MB`;
  if (sha) for (const el of $$("[data-sha]")) { el.textContent = sha; el.closest("[data-sha-row]")?.classList.remove("hidden"); }
  // On a computer: a QR code that downloads the APK on a phone. The QR library loads only here.
  const box = $("#qr");
  if (box && !isAndroid) {
    // qrcode-generator (MIT)
    loadScript("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js").then(() => {
      const qr = window.qrcode(0, "M"); qr.addData(apk.browser_download_url); qr.make();
      $("[data-qr]", box).innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      box.classList.remove("hidden");
    }).catch(() => {});
  }
}

function showWhatsNew(releases) {
  const list = $("#whats-new-list");
  if (!list) return;
  list.innerHTML = releases.slice(0, 3).map(r => {
    const notes = (r.body || "").split(/^## /m).find(s => /^What's new/i.test(s)) || "";
    const items = notes.split("\n").slice(1).join("\n").split(/^### /m).map(s => s.trim()).filter(Boolean).map(block => {
      const [title, ...rest] = block.split("\n");
      const text = rest.join(" ").replace(/\*\*|`/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
      return `<li><b class="text-ink">${esc(title.replace(/\*\*/g, ""))}</b>${text ? `<span class="block text-muted">${esc(text)}</span>` : ""}</li>`;
    }).slice(0, 4).join("");
    const date = new Date(r.published_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    return `<article class="rounded-3xl bg-paper p-6">
      <div class="flex items-baseline justify-between gap-3"><h3 class="text-lg font-bold">${esc(r.tag_name.replace(/^v/, "Version "))}</h3><span class="text-sm text-muted">${date}</span></div>
      <ul class="mt-3 space-y-2 text-sm leading-relaxed">${items || `<li class="text-muted">Small fixes and improvements.</li>`}</ul>
      <a href="${esc(r.html_url)}" class="mt-4 inline-block text-sm font-semibold text-accent hover:underline">Release notes</a>
    </article>`;
  }).join("");
}

loadReleases().then(releases => { if (releases[0]) showDownload(releases[0]); showWhatsNew(releases); })
  .catch(error => { console.warn("Could not load releases.", error); $("#whats-new")?.classList.add("hidden"); });

/* ---------- codes (RFC 6238 TOTP, like the app) ---------- */
const keys = new Map(); // secret -> CryptoKey, imported once
function base32(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase()) bits += A.indexOf(c).toString(2).padStart(5, "0");
  return new Uint8Array(bits.match(/.{8}/g).map(b => parseInt(b, 2)));
}
async function totp(secret, counter) {
  if (!keys.has(secret)) keys.set(secret, crypto.subtle.importKey("raw", base32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]));
  const msg = new DataView(new ArrayBuffer(8)); msg.setUint32(4, counter); msg.setUint32(0, Math.floor(counter / 2 ** 32));
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", await keys.get(secret), msg.buffer));
  const o = h[19] & 15, n = ((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1e6;
  return String(n).padStart(6, "0").replace(/(\d{3})/, "$1 ");
}
// Self-check against RFC 6238 (SHA-1, 59 s -> 287082 for the 20-byte ASCII key "12345678901234567890").
totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1).then(c => console.assert(c === "287 082", "TOTP self-check failed", c));

/* ---------- hero phones: the app's account list ---------- */
// The same made-up example accounts as the screenshots (assets/app-*.jpg); the keys sign in nowhere.
const DEMO = [
  { issuer: "GitHub", account: "alex@example.com", secret: "JBSWY3DPEHPK3PXP", fav: true, group: "work" },
  { issuer: "Google", account: "alex.morgan@example.com", secret: "KRSXG5CTMVRXEZLU", fav: true, group: "personal" },
  { issuer: "Microsoft", account: "alex@work.example", secret: "GEZDGNBVGY3TQOJQ", group: "work" },
  { issuer: "Slack", account: "alex@work.example", secret: "MFRGGZDFMZTWQ2LK", group: "work" },
  { issuer: "Discord", account: "alexm", secret: "ONSWG4TFOQYTEMZU", group: "personal" },
  { issuer: "Dropbox", account: "alex@example.com", secret: "NBSWY3DPO5XXE3DE", group: "personal" },
];
const GROUPS = [{ id: "work", name: "Work" }, { id: "personal", name: "Personal" }];
const PERIOD = 30;

// Same markup as the app (src/index.html and src/js/ui/list.js), so the app's CSS styles it.
const card = (a, i) => `<li class="card" data-i="${i}" style="--i:${i}">
  <div class="card-top"><div class="names"><div class="issuer">${esc(a.issuer)}${a.fav ? icon("star") : ""}</div><div class="acct">${esc(a.account)}</div></div>
  <span class="more">${icon("more")}</span></div>
  <div class="card-code"><span class="code" data-code></span><span class="next" data-next></span></div>
  <div class="bar" data-bar></div></li>`;

function renderList(screen) {
  const filter = screen.dataset.filter || "all";
  const items = DEMO.map((a, i) => [a, i]).filter(([a]) => filter === "all" || (filter === "fav" ? a.fav : a.group === filter));
  const sections = filter === "all" ? [
    { id: "fav", name: "Favorites", items: items.filter(([a]) => a.fav) },
    ...GROUPS.map(g => ({ id: g.id, name: g.name, items: items.filter(([a]) => !a.fav && a.group === g.id) })),
  ].filter(s => s.items.length) : null;
  const count = f => DEMO.filter(f).length;
  $(".chips", screen).innerHTML = [
    { id: "all", label: "All", n: DEMO.length }, { id: "fav", label: "Favorites", n: count(a => a.fav), icon: "star" },
    ...GROUPS.map(g => ({ id: g.id, label: g.name, n: count(a => a.group === g.id) })),
  ].map(c => `<button type="button" tabindex="-1" class="chip${filter === c.id ? " active" : ""}" data-filter="${c.id}">${c.icon ? icon(c.icon) : ""}${c.label} <span class="n">${c.n}</span></button>`).join("");
  $(".list", screen).innerHTML = sections
    ? sections.map((s, k) => `<li class="folder open" style="--i:${k}"><button type="button" tabindex="-1" class="folder-head">${icon("chevron")}<span class="folder-name">${s.name}</span><span class="folder-count">${s.items.length}</span></button>
        <div class="folder-body"><ul class="folder-list">${s.items.map(([a, i]) => card(a, i)).join("")}</ul></div></li>`).join("")
    : items.map(([a, i]) => card(a, i)).join("");
  screen.classList.remove("enter"); void screen.offsetWidth; screen.classList.add("enter");
  syncBars(screen); update(true);
}

// The bars drain with a CSS animation (no per-frame JavaScript); this lines them up with the clock.
function syncBars(root = document) {
  const delay = `-${(Date.now() / 1000) % PERIOD}s`;
  for (const bar of $$("[data-bar]", root)) bar.style.animationDelay = delay;
}

let step = -1, timer = 0, running = false;
async function update(force = false) {
  clearTimeout(timer);
  const now = Date.now() / 1000, counter = Math.floor(now / PERIOD), left = Math.ceil(PERIOD - (now % PERIOD)), ending = left <= 5;
  const codes = await Promise.all(DEMO.map(a => totp(a.secret, counter)));
  const next = ending ? await Promise.all(DEMO.map(a => totp(a.secret, counter + 1))) : null;
  for (const li of $$(".app-screen .card")) {
    const i = li.dataset.i, code = $("[data-code]", li);
    if (code.textContent && code.textContent !== codes[i]) { code.classList.remove("tick"); void code.offsetWidth; code.classList.add("tick"); }
    code.textContent = codes[i];
    code.classList.toggle("ending", ending);
    $("[data-bar]", li).classList.toggle("ending", ending);
    $("[data-next]", li).innerHTML = ending ? `next<br><b>${next[i]}</b>` : `${left}s`;
  }
  if (counter !== step && !force) syncBars();
  step = counter;
  // Next update on the next full second, only while a phone is on screen and the tab is visible.
  if (running) timer = setTimeout(update, 1000 - (Date.now() % 1000) + 10);
}

const screens = $$("[data-phone]");
if (screens.length && crypto.subtle) {
  for (const screen of screens) {
    screen.innerHTML = `<div class="status" aria-hidden="true"><span>9:41</span><span class="status-icons">
        <svg viewBox="0 0 18 12"><path d="M1 11h2V8H1zm4 0h2V6H5zm4 0h2V3H9zm4 0h2V0h-2z"/></svg>
        <svg viewBox="0 0 16 12"><path d="M8 11.5 10.2 9a3.2 3.2 0 0 0-4.4 0zM3.4 6.6l1.4 1.5a4.6 4.6 0 0 1 6.4 0l1.4-1.5a6.6 6.6 0 0 0-9.2 0zM.6 3.7 2 5.2a8.5 8.5 0 0 1 12 0l1.4-1.5a10.5 10.5 0 0 0-14.8 0z"/></svg>
        <span class="battery"><span></span></span></span></div>
      <header class="top"><div class="search">${icon("search")}<span class="placeholder">Search accounts</span><span class="icon-btn search-menu">${icon("menu")}</span></div><nav class="chips"></nav></header>
      <main><ul class="list"></ul></main>
      <span class="fab">${icon("plus")}</span>`;
    renderList(screen);
    // Like the app: tap a chip to filter, a section to fold it, a card to copy its code.
    screen.addEventListener("click", async e => {
      const chip = e.target.closest(".chip"), head = e.target.closest(".folder-head"), li = e.target.closest(".card");
      if (chip) { screen.dataset.filter = chip.dataset.filter; renderList(screen); }
      else if (head) head.parentElement.classList.toggle("open");
      else if (li) {
        try { await navigator.clipboard.writeText($("[data-code]", li).textContent.replace(" ", "")); } catch { return; }
        li.classList.remove("copied"); void li.offsetWidth; li.classList.add("copied");
      }
    });
  }
  // Run only while the phones are visible; pause the bar animations too.
  const visible = new Set();
  const setRunning = () => {
    const on = visible.size > 0 && document.visibilityState === "visible";
    for (const s of screens) s.classList.toggle("paused", !on);
    if (on && !running) { running = true; syncBars(); update(true); }
    if (!on) { running = false; clearTimeout(timer); }
  };
  const io = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    setRunning();
  });
  for (const s of screens) io.observe(s);
  document.addEventListener("visibilitychange", setRunning);
}

/* ---------- announcement ---------- */
// Set in the admin console (admin.html); Firestore public/announcement is readable without signing in.
(async () => {
  try {
    const { default: config } = await import("./firebase-config.js");
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents/public/announcement?key=${config.apiKey}`);
    if (!res.ok) return;
    const { text, url } = Object.fromEntries(Object.entries((await res.json()).fields || {}).map(([k, v]) => [k, v.stringValue]));
    if (!text) return;
    const bar = Object.assign(document.createElement("p"), { className: "bg-accent-soft px-5 py-3 text-center text-sm", role: "status" });
    bar.textContent = text + " ";
    if (/^https:\/\//.test(url || "")) bar.append(Object.assign(document.createElement("a"), { href: url, textContent: "Read more", className: "font-semibold text-accent hover:underline" }));
    document.body.prepend(bar);
  } catch {}
})();
