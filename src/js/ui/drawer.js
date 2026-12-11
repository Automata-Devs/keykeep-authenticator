// The side menu.
import { APP, FEATURES } from "../core/config.js";
import { drawer, esc } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { S, save } from "../core/state.js";
import { exportSheet, importSheet } from "../features/transfer.js";
import { startUpdate, update, updateSheet } from "../features/updates.js";
import { openPage } from "../pages/router.js";
import { closeDrawer, resetDrag } from "./dialogs.js";
import { render } from "./list.js";

const T = (key, vars) => esc(t(key, vars));
const item = (m, ico, title, note = "", cls = "") =>
  `<li><button data-m="${m}"${cls ? ` class="${cls}"` : ""}>${icon(ico)}<span>${title}${note ? `<small>${note}</small>` : ""}</span></button></li>`;

/* ---------- side drawer (top-right menu) ---------- */
export function openDrawer() {
  const next = update.available;
  drawer.innerHTML = `<div class="drawer-head"><button class="icon-btn" data-close aria-label="${T("menu.close")}">${icon("close")}</button></div>
    <ul class="menu">
      ${item("categories", "category", T("menu.categories"), T("menu.categoriesNote"))}
      ${item("fold", S.collapsed.length ? "expand" : "collapse", S.collapsed.length ? T("menu.expandAll") : T("menu.collapseAll"), T("menu.foldNote"))}
      ${FEATURES.import ? item("import", "import", T("menu.import"), T("menu.importNote")) : ""}
      ${FEATURES.export ? item("export", "export", T("menu.export"), T("menu.exportNote")) : ""}
    </ul>
    <ul class="menu drawer-bottom">
      ${item("guide", "guide", T("menu.guide"), T("menu.guideNote"))}
      ${FEATURES.updates ? item("update", "update", next ? T("update.updateTo", { version: next.version }) : T("update.check"),
        next ? T("update.ready") : T("update.youHave", { version: APP.version }), next ? "has-update" : "") : ""}
      ${item("settings", "settings", T("menu.settings"), T("menu.settingsNote"))}
      ${item("about", "shield", T("menu.legal"))}
    </ul>`;
  drawer.querySelector("[data-close]").onclick = closeDrawer;
  drawer.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
    const m = b.dataset.m;
    closeDrawer();
    if (m === "fold") { S.collapsed = S.collapsed.length ? [] : ["fav", "none", ...S.groups.map(g => g.id)]; save(); render(); }
    if (m === "import") importSheet();
    if (m === "export") exportSheet();
    if (["categories", "settings", "about", "guide"].includes(m)) openPage(m);
    if (m === "update") update.available ? startUpdate() : updateSheet();
  });
  resetDrag(drawer);
  drawer.classList.remove("closing");
  drawer.showModal();
}
