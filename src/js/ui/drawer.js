// The side menu.
import { FEATURES } from "../core/config.js";
import { $, drawer } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { S, save } from "../core/state.js";
import { exportSheet, importSheet } from "../features/transfer.js";
import { openPage } from "../pages/router.js";
import { closeDrawer, resetDrag } from "./dialogs.js";
import { render } from "./list.js";

/* ---------- side drawer (top-right menu) ---------- */
export function openDrawer() {
  drawer.innerHTML = `<div class="drawer-head"><button class="icon-btn" data-close aria-label="Close menu">${icon("close")}</button></div>
    <ul class="menu">
      <li><button data-m="categories">${icon("grid")}<span>Categories<small>Create, rename, delete and reorder</small></span></button></li>
      <li><button data-m="fold">${icon("fold")}<span>${S.collapsed.length ? "Expand all" : "Collapse all"}<small>Fold sections for a quick overview</small></span></button></li>
      ${FEATURES.import ? `<li><button data-m="import">${icon("upload")}<span>Import codes<small>Google Authenticator, files or links</small></span></button></li>` : ""}
      ${FEATURES.export ? `<li><button data-m="export">${icon("download")}<span>Export codes<small>Backup file or links for other apps</small></span></button></li>` : ""}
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
    if (m === "categories") openPage("categories");
    if (m === "settings") openPage("settings");
    if (m === "about") openPage("about");
  });
  resetDrag(drawer);
  drawer.classList.remove("closing");
  drawer.showModal();
}
