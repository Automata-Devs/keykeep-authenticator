// The account list: filtering, cards, sections, live codes and copying.
import { FEATURES } from "../core/config.js";
import { $, esc, haptic, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { S, byId, revealed, ui } from "../core/state.js";
import { fmt, totp } from "../core/totp.js";
import { importSheet } from "../features/transfer.js";
import { openPage } from "../pages/router.js";
import { applyAppearance } from "./appearance.js";
import { springIn } from "./motion.js";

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
    { id: "all", label: t("list.all"), n: S.accounts.length },
    { id: "fav", label: t("list.favorites"), n: count(a => a.fav), icon: "star" },
    ...S.groups.map(g => ({ id: g.id, label: g.name, n: count(a => a.group === g.id) }))
  ];
  $("#chips").innerHTML = chips.map(c =>
    `<button class="chip${ui.filter === c.id ? " active" : ""}" data-filter="${esc(c.id)}">${c.icon ? icon(c.icon) : ""}${esc(c.label)} <span class="n">${c.n}</span></button>`
  ).join("") + `<button class="chip add" id="newGroup">${icon("plus")}${esc(t("list.addCategory"))}</button>`;
}

export function card(a) {
  return `<li class="card" data-id="${esc(a.id)}">
    <div class="card-top">
      <div class="names">
        <div class="issuer">${esc(a.issuer)}${a.fav ? icon("star") : ""}</div>
        <div class="acct">${esc(a.account)}</div>
      </div>
      <button class="more" data-more aria-label="${esc(t("list.options", { name: a.issuer }))}">${icon("more")}</button>
    </div>
    <div class="card-code"><span class="code" data-code></span><span class="next" data-next></span></div>
    <div class="bar" data-bar></div>
  </li>`;
}

export function render(enter = false) {
  renderChips();
  applyAppearance();
  const items = visible();
  // "All" view (not searching): foldable sections — Favorites, each group, then ungrouped.
  const sections = ui.filter === "all" && !ui.query && (S.groups.length || items.some(a => a.fav)) ? [
    { id: "fav", name: t("list.favorites"), items: items.filter(a => a.fav) },
    ...S.groups.map(g => ({ id: g.id, name: g.name, items: items.filter(a => !a.fav && a.group === g.id) })),
    { id: "none", name: S.groups.length ? t("list.uncategorized") : t("list.everythingElse"), items: items.filter(a => !a.fav && !S.groups.some(g => g.id === a.group)) }
  ].filter(s => s.items.length) : null;
  $("#list").innerHTML = sections ? sections.map(s => {
    const open = !S.collapsed.includes(s.id);
    return `<li class="folder${open ? " open" : ""}" data-folder="${esc(s.id)}">
      <button class="folder-head" aria-expanded="${open}">${icon("chevron")}<span class="folder-name">${esc(s.name)}</span><span class="folder-count">${s.items.length}</span></button>
      <div class="folder-body"><ul class="folder-list">${s.items.map(card).join("")}</ul></div></li>`;
  }).join("") : items.map(card).join("");
  // Entrance: cards and sections spring up one after the other.
  if (enter) document.querySelectorAll("#list > .card, #list > .folder").forEach((el, i) =>
    springIn(el, { opacity: [0, 1], transform: ["translateY(16px)", "none"] }, { delay: Math.min(i, 10) * 0.04, bounce: 0.15 }));
  const empty = $("#empty");
  empty.hidden = items.length > 0;
  empty.innerHTML = !S.accounts.length
    ? `<img class="empty-logo" src="assets/icon.svg" alt="" /><strong>${esc(t("list.emptyTitle"))}</strong>${esc(t("list.emptyText"))}<br>${esc(t(FEATURES.import ? "list.emptyHintImport" : "list.emptyHint"))}
       ${FEATURES.import ? `<button class="btn empty-import" type="button" data-empty-import>${icon("import")}${esc(t("menu.import"))}</button>` : ""}
       <button class="text-link empty-guide" type="button" data-empty-guide>${esc(t("list.emptyGuide"))}</button>`
    : ui.query ? `<strong>${esc(t("list.nothingFound"))}</strong>${esc(t("list.tryOtherSearch"))}`
    : `<strong>${esc(t("list.categoryEmpty"))}</strong>${esc(t("list.categoryEmptyHint"))}`;
  empty.querySelector("[data-empty-import]")?.addEventListener("click", importSheet);
  empty.querySelector("[data-empty-guide]")?.addEventListener("click", () => openPage("guide"));
  tick();
}

export async function tick() {
  for (const li of document.querySelectorAll(".card")) {
    const a = byId(li.dataset.id);
    if (!a) continue; // card is animating out after a delete
    const period = a.period || 30;
    const now = Date.now() / 1000;
    const left = Math.ceil(period - (now % period));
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
        setCode("•".repeat(a.digits || 6), "code masked"); next.textContent = t("list.tapToReveal");
        continue;
      }
      setCode(fmt(await totp(a)), "code" + (ending ? " ending" : ""));
      next.innerHTML = ending ? `${esc(t("list.next"))}<br><b>${fmt(await totp(a, 1))}</b>` : esc(t("list.secondsLeft", { count: left }));
    } catch {
      code.textContent = t("list.invalidKey"); code.className = "code invalid"; next.textContent = "";
    }
  }
}

// Smooth, per-frame countdown bars.
export function animateBars() {
  const now = Date.now() / 1000;
  for (const li of document.querySelectorAll(".card")) {
    const p = byId(li.dataset.id)?.period || 30;
    // width, not scaleX: scaling would squash the rounded ends
    li.querySelector("[data-bar]").style.width = `calc((100% - 36px) * ${1 - (now % p) / p})`;
  }
  requestAnimationFrame(animateBars);
}

/* ---------- actions ---------- */
export async function copy(a) {
  try {
    const now = Date.now() / 1000, p = a.period || 30;
    // If the code is about to expire, copy the next one instead.
    const c = await totp(a, p - (now % p) < 2 ? 1 : 0);
    if (P.Clipboard) await P.Clipboard.write({ string: c });
    else await navigator.clipboard.writeText(c);
    haptic();
    const li = document.querySelector(`.card[data-id="${CSS.escape(a.id)}"]`);
    if (li) { li.classList.remove("copied"); void li.offsetWidth; li.classList.add("copied"); }
    toast(t("list.copied", { name: a.issuer }));
  } catch { toast(t("list.copyFailed")); }
}
