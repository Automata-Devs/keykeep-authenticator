// The account list: filtering, cards, sections, live codes and copying.
import { FEATURES } from "../core/config.js";
import { $, esc, haptic, hue, toast } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { S, byId, revealed, ui } from "../core/state.js";
import { fmt, totp } from "../core/totp.js";
import { importSheet } from "../features/transfer.js";
import { applyAppearance } from "./appearance.js";

/* ---------- render ---------- */
export function visible() {
  const q = ui.query.trim().toLowerCase();
  let list = S.accounts.filter(a =>
    (ui.filter === "all" || (ui.filter === "fav" ? a.fav : a.group === ui.filter)) &&
    `${a.issuer} ${a.account}`.toLowerCase().includes(q));
  if (S.sort === "az") list = [...list].sort((x, y) => x.issuer.localeCompare(y.issuer));
  return list;
}

export function renderChips() {
  const count = f => S.accounts.filter(f).length;
  const chips = [
    { id: "all", label: "All", n: S.accounts.length },
    { id: "fav", label: "Favorites", n: count(a => a.fav), icon: "star" },
    ...S.groups.map(g => ({ id: g.id, label: g.name, n: count(a => a.group === g.id) }))
  ];
  $("#chips").innerHTML = chips.map(c =>
    `<button class="chip${ui.filter === c.id ? " active" : ""}" data-filter="${esc(c.id)}">${c.icon ? icon(c.icon) : ""}${esc(c.label)} <span class="n">${c.n}</span></button>`
  ).join("") + `<button class="chip add" id="newGroup">${icon("plus")}Category</button>`;
}

export function card(a) {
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

export function render(enter = false) {
  renderChips();
  $("#list").classList.toggle("enter", enter);
  applyAppearance();
  const items = visible();
  // "All" view (not searching): foldable sections — Favorites, each group, then ungrouped.
  const sections = ui.filter === "all" && !ui.query && (S.groups.length || items.some(a => a.fav)) ? [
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
    ? `<img class="empty-logo" src="assets/icon.svg" alt="" /><strong>All your codes, one place</strong>Google, Microsoft, GitHub and every other 2FA code in one app.<br>Tap + to scan a QR code${FEATURES.import ? ", or import from another authenticator" : ""}.
       ${FEATURES.import ? `<button class="btn empty-import" type="button" data-empty-import>${icon("upload")}Import codes</button>` : ""}`
    : ui.query ? "<strong>Nothing found</strong>Try a different search."
    : "<strong>This category is empty</strong>Move accounts here from their ⋮ menu.";
  empty.querySelector("[data-empty-import]")?.addEventListener("click", importSheet);
  tick();
}

export async function tick() {
  for (const li of document.querySelectorAll(".card")) {
    const a = byId(li.dataset.id);
    if (!a) continue; // card is animating out after a delete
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
      if ((S.hidden || ui.awayMasked) && !revealed.has(a.id)) {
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
export function animateBars() {
  const t = Date.now() / 1000;
  for (const li of document.querySelectorAll(".card")) {
    const p = byId(li.dataset.id)?.period || 30;
    li.querySelector("[data-bar]").style.transform = `scaleX(${1 - (t % p) / p})`;
  }
  requestAnimationFrame(animateBars);
}

/* ---------- actions ---------- */
export async function copy(a) {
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
