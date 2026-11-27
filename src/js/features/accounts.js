// Adding, editing, moving and deleting accounts and categories.
import { $, esc, hue, toast } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { reduceMotion } from "../core/platform.js";
import { S, save, ui } from "../core/state.js";
import { decodeBase32, parseUri } from "../core/totp.js";
import { scanAvailable, startScan } from "./scan.js";
import { refreshPage } from "../pages/router.js";
import { closeSheet, confirmSheet, enhanceSelects, openSheet, selectField } from "../ui/dialogs.js";
import { copy, render } from "../ui/list.js";

export const categoryOptions = () => [{ value: "", label: "Uncategorized" }, ...S.groups.map(g => ({ value: g.id, label: g.name }))];

export function accountSheet(a) {
  const scanOk = !a && scanAvailable();
  openSheet(`
    <h2>${a ? "Edit account" : "Add account"}</h2>
    ${scanOk ? `<p class="scan-progress" id="scanProgress" aria-live="polite" hidden></p><button class="btn primary" type="button" id="scanBtn" style="width:100%">${icon("scan")}Scan QR code</button><div class="divider">or enter manually</div>` : ""}
    <form id="accForm">
      <label class="field"><span>Service</span><input name="issuer" required maxlength="40" placeholder="e.g. GitHub" value="${esc(a?.issuer)}" /></label>
      <label class="field"><span>Account <small>(optional)</small></span><input name="account" maxlength="80" placeholder="you@example.com" value="${esc(a?.account)}" /></label>
      ${a ? "" : `<label class="field"><span>Setup key or otpauth:// link</span><input name="secret" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="JBSW Y3DP EHPK 3PXP" /></label>`}
      <div class="field"><span>Category</span>${selectField("group", categoryOptions(), a ? (a.group || "") : (S.groups.some(g => g.id === ui.filter) ? ui.filter : ""))}</div>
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
        S.accounts.push({ id: crypto.randomUUID(), ...extra, ...data, issuer: data.issuer || extra.issuer });
        toast(`${data.issuer} added`);
      }
      save(); closeSheet(); render();
    };
    if (!a) setTimeout(() => f.issuer.focus(), 300);
  });
}

export function addFromUri(uri) {
  try {
    const p = parseUri(uri);
    decodeBase32(p.secret);
    const group = S.groups.some(g => g.id === ui.filter) ? ui.filter : null;
    S.accounts.push({ id: crypto.randomUUID(), ...p, group });
    save(); closeSheet(); render(); toast(`${p.issuer} added`);
  } catch (err) { toast(err.message); }
}

export function actionSheet(a) {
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

export function moveSheet(a) {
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

export function groupSheet(g, after) {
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
      else { g = { id: "g-" + crypto.randomUUID().slice(0, 8), name }; S.groups.push(g); after?.(g); }
      save(); closeSheet(); render(); refreshPage();
    };
    setTimeout(() => f.name.focus(), 300);
  });
}

export function deleteGroup(g) {
  confirmSheet(`Delete “${g.name}”?`, "Accounts in this category are kept and become uncategorized.", () => {
    S.groups = S.groups.filter(x => x !== g);
    S.accounts.forEach(a => { if (a.group === g.id) a.group = null; });
    S.collapsed = S.collapsed.filter(id => id !== g.id);
    if (ui.filter === g.id) ui.filter = "all";
    save(); render(); refreshPage(); toast("Category deleted");
  });
}
