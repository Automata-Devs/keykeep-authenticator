// Category manager page.
import { $, esc, haptic, page } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { S, save } from "../core/state.js";
import { deleteGroup, groupSheet } from "../features/accounts.js";
import { refreshPage } from "./router.js";
import { render } from "../ui/list.js";

export function categoriesPage(root) {
  const count = id => S.accounts.filter(a => a.group === id).length;
  root.innerHTML = `
    <p class="page-intro">${esc(t("categories.intro"))}</p>
    ${S.groups.length ? `<ul class="cat-list">${S.groups.map((g, i) => `
      <li class="cat-row" data-id="${esc(g.id)}">
        <span class="cat-icon">${icon("category")}</span>
        <button class="cat-name" type="button" data-rename><strong>${esc(g.name)}</strong><small>${esc(t("categories.accountCount", { count: count(g.id) }))}</small></button>
        <button class="icon-btn small" type="button" data-move="-1" aria-label="${esc(t("categories.moveUp", { name: g.name }))}"${i === 0 ? " disabled" : ""}>${icon("up")}</button>
        <button class="icon-btn small" type="button" data-move="1" aria-label="${esc(t("categories.moveDown", { name: g.name }))}"${i === S.groups.length - 1 ? " disabled" : ""}>${icon("down")}</button>
        <button class="icon-btn small danger" type="button" data-delete aria-label="${esc(t("categories.deleteLabel", { name: g.name }))}">${icon("trash")}</button>
      </li>`).join("")}</ul>` : `<div class="empty small"><strong>${esc(t("categories.none"))}</strong>${esc(t("categories.noneHint"))}</div>`}
    <button class="btn primary wide" type="button" data-add>${icon("plus")}${esc(t("categories.new"))}</button>`;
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
