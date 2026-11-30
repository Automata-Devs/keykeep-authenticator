// Adding, editing, moving and deleting accounts and categories.
import { $, esc, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { reduceMotion } from "../core/platform.js";
import { takeNewAccount, waitText } from "../core/ratelimit.js";
import { S, save, ui } from "../core/state.js";
import { decodeBase32, parseUri } from "../core/totp.js";
import { scanAvailable, startScan } from "./scan.js";
import { refreshPage } from "../pages/router.js";
import { closeSheet, confirmSheet, enhanceSelects, openSheet, selectField } from "../ui/dialogs.js";
import { copy, render } from "../ui/list.js";

const T = (key, vars) => esc(t(key, vars));

export const categoryOptions = () => [{ value: "", label: t("list.uncategorized") }, ...S.groups.map(g => ({ value: g.id, label: g.name }))];

export function accountSheet(a) {
  const scanOk = !a && scanAvailable();
  openSheet(`
    <h2>${a ? T("accounts.edit") : T("accounts.add")}</h2>
    ${scanOk ? `<p class="scan-progress" id="scanProgress" aria-live="polite" hidden></p><button class="btn primary" type="button" id="scanBtn" style="width:100%">${icon("scan")}${T("accounts.scan")}</button><div class="divider">${T("accounts.orManual")}</div>` : ""}
    <form id="accForm">
      <label class="field"><span>${T("accounts.service")}</span><input name="issuer" required maxlength="40" placeholder="${T("accounts.servicePlaceholder")}" value="${esc(a?.issuer)}" /></label>
      <label class="field"><span>${T("accounts.account")} <small>${T("common.optional")}</small></span><input name="account" maxlength="80" placeholder="you@example.com" value="${esc(a?.account)}" /></label>
      ${a ? "" : `<label class="field"><span>${T("accounts.secret")}</span><input name="secret" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="JBSW Y3DP EHPK 3PXP" /></label>`}
      <div class="field"><span>${T("accounts.category")}</span>${selectField("group", categoryOptions(), a ? (a.group || "") : (S.groups.some(g => g.id === ui.filter) ? ui.filter : ""))}</div>
      <div class="btns"><button type="button" class="btn" data-cancel>${T("common.cancel")}</button><button class="btn primary">${a ? T("common.save") : T("accounts.addButton")}</button></div>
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
        if (!allowNewAccount()) return;
        S.accounts.push({ id: crypto.randomUUID(), ...extra, ...data, issuer: data.issuer || extra.issuer });
        toast(t("accounts.added", { name: data.issuer || extra.issuer }));
      }
      save(); closeSheet(); render();
    };
    if (!a) setTimeout(() => f.issuer.focus(), 300);
  });
}

// limits.newAccountsPerMinute in app.config.json.
function allowNewAccount() {
  const wait = takeNewAccount();
  if (wait) toast(t("accounts.tooFast", { wait: waitText(wait) }));
  return !wait;
}

export function addFromUri(uri) {
  try {
    const p = parseUri(uri);
    decodeBase32(p.secret);
    if (!allowNewAccount()) return;
    const group = S.groups.some(g => g.id === ui.filter) ? ui.filter : null;
    S.accounts.push({ id: crypto.randomUUID(), ...p, group });
    save(); closeSheet(); render(); toast(t("accounts.added", { name: p.issuer }));
  } catch (err) { toast(err.message); }
}

export function actionSheet(a) {
  openSheet(`
    <div class="sheet-head">
      <div class="names"><h2>${esc(a.issuer)}</h2><div class="acct">${esc(a.account)}</div></div></div>
    <ul class="menu">
      <li><button data-act="copy">${icon("copy")}${T("accounts.copy")}</button></li>
      <li><button data-act="fav">${icon("star")}${a.fav ? T("accounts.favRemove") : T("accounts.favAdd")}</button></li>
      <li><button data-act="move">${icon("category")}<span>${T("accounts.move")}<small>${esc(S.groups.find(g => g.id === a.group)?.name || t("list.uncategorized"))}</small></span></button></li>
      <li><button data-act="edit">${icon("edit")}${T("accounts.editDetails")}</button></li>
      <li><button data-act="del" class="danger">${icon("trash")}${T("common.delete")}</button></li>
    </ul>`, root => root.querySelectorAll("[data-act]").forEach(b => b.onclick = () => {
    const act = b.dataset.act;
    if (act === "copy") { copy(a); closeSheet(); }
    if (act === "fav") { a.fav = !a.fav; save(); render(); closeSheet(); toast(t(a.fav ? "accounts.favAdded" : "accounts.favRemoved")); }
    if (act === "edit") accountSheet(a);
    if (act === "move") moveSheet(a);
    if (act === "del") confirmSheet(t("accounts.deleteTitle", { name: a.issuer }), t("accounts.deleteText"), () => {
      S.accounts = S.accounts.filter(x => x !== a); save(); toast(t("accounts.deleted"));
      const li = document.querySelector(`.card[data-id="${CSS.escape(a.id)}"]`);
      if (!li || reduceMotion.matches) return render();
      li.classList.add("leaving");
      setTimeout(render, 280);
    });
  }));
}

export function moveSheet(a) {
  openSheet(`<h2>${T("accounts.moveTitle", { name: a.issuer })}</h2><ul class="menu">
    ${[{ id: null, name: t("list.uncategorized") }, ...S.groups].map(g =>
      `<li><button data-g="${esc(g.id ?? "")}">${icon(a.group === g.id || (!a.group && !g.id) ? "check" : "category")}${esc(g.name)}</button></li>`).join("")}
    <li><button data-new>${icon("plus")}${T("accounts.newCategory")}</button></li></ul>`, root => {
    root.querySelectorAll("[data-g]").forEach(b => b.onclick = () => {
      a.group = b.dataset.g || null; save(); render(); closeSheet(); toast(t("accounts.moved"));
    });
    root.querySelector("[data-new]").onclick = () => groupSheet(null, g => { a.group = g.id; });
  });
}

export function groupSheet(g, after) {
  openSheet(`<h2>${g ? T("categories.rename") : T("categories.new")}</h2>
    <form id="gForm">
      <label class="field"><span>${T("categories.name")}</span><input name="name" required maxlength="24" placeholder="${T("categories.namePlaceholder")}" value="${esc(g?.name)}" /></label>
      <div class="btns"><button type="button" class="btn" data-cancel>${T("common.cancel")}</button>
      <button class="btn primary">${g ? T("common.save") : T("common.create")}</button></div>
    </form>`, root => {
    const f = root.querySelector("#gForm");
    root.querySelector("[data-cancel]").addEventListener("click", closeSheet);
    f.onsubmit = e => {
      e.preventDefault();
      const name = f.name.value.trim();
      if (S.groups.some(x => x !== g && x.name.toLowerCase() === name.toLowerCase())) { toast(t("categories.exists")); return; }
      if (g) g.name = name;
      else { g = { id: "g-" + crypto.randomUUID().slice(0, 8), name }; S.groups.push(g); after?.(g); }
      save(); closeSheet(); render(); refreshPage();
    };
    setTimeout(() => f.name.focus(), 300);
  });
}

export function deleteGroup(g) {
  confirmSheet(t("categories.deleteTitle", { name: g.name }), t("categories.deleteText"), () => {
    S.groups = S.groups.filter(x => x !== g);
    S.accounts.forEach(a => { if (a.group === g.id) a.group = null; });
    S.collapsed = S.collapsed.filter(id => id !== g.id);
    if (ui.filter === g.id) ui.filter = "all";
    save(); render(); refreshPage(); toast(t("categories.deleted"));
  });
}
