// Category manager page. Hold a category and drag it to change the order (SortableJS); with a keyboard,
// focus the grip and use the arrow keys.
import { esc, haptic, page } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { S, save } from "../core/state.js";
import { deleteGroup, groupSheet } from "../features/accounts.js";
import { refreshPage } from "./router.js";
import { render } from "../ui/list.js";
import { Sortable } from "../../vendor/sortable.js";

/** Moves category `from` to index `to`, saves and redraws the home screen. */
function move(from, to) {
  if (from === to || to < 0 || to >= S.groups.length) return false;
  S.groups.splice(to, 0, S.groups.splice(from, 1)[0]);
  save(); render(); haptic();
  return true;
}

export function categoriesPage(root) {
  const count = id => S.accounts.filter(a => a.group === id).length;
  root.innerHTML = `
    <p class="page-intro">${esc(t("categories.intro"))}</p>
    ${S.groups.length ? `<ul class="cat-list">${S.groups.map(g => `
      <li class="cat-row" data-id="${esc(g.id)}">
        <button class="cat-grip" type="button" data-grip aria-label="${esc(t("categories.reorder", { name: g.name }))}">${icon("grip")}</button>
        <button class="cat-name" type="button" data-rename><strong>${esc(g.name)}</strong><small>${esc(t("categories.accountCount", { count: count(g.id) }))}</small></button>
        <button class="icon-btn small danger" type="button" data-delete aria-label="${esc(t("categories.deleteLabel", { name: g.name }))}">${icon("trash")}</button>
      </li>`).join("")}</ul>` : `<div class="empty small"><strong>${esc(t("categories.none"))}</strong>${esc(t("categories.noneHint"))}</div>`}
    <button class="btn primary wide" type="button" data-add>${icon("plus")}${esc(t("categories.new"))}</button>`;
  root.querySelector("[data-add]").onclick = () => groupSheet();
  root.querySelectorAll(".cat-row").forEach(row => {
    const g = S.groups.find(x => x.id === row.dataset.id);
    row.querySelector("[data-rename]").onclick = () => groupSheet(g);
    row.querySelector("[data-delete]").onclick = () => deleteGroup(g);
    // Keyboard: arrow keys move the focused category; focus stays on its grip.
    row.querySelector("[data-grip]").onkeydown = e => {
      const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = S.groups.indexOf(g);
      if (!move(i, i + step)) return;
      refreshPage();
      const moved = page.querySelector(`.cat-row[data-id="${CSS.escape(g.id)}"]`);
      moved?.classList.add("moved");
      moved?.querySelector("[data-grip]").focus();
    };
  });
  const list = root.querySelector(".cat-list");
  if (list) Sortable.create(list, {
    animation: 220,
    easing: "cubic-bezier(.2,.8,.2,1)",
    delay: 220, delayOnTouchOnly: true, // on touch: hold, then drag (a tap still renames or deletes)
    touchStartThreshold: 6,
    forceFallback: true, fallbackClass: "cat-drag", // the same drawn copy under the finger in the app and in a browser
    ghostClass: "cat-ghost",
    onChoose: () => haptic(),
    onEnd: e => { if (move(e.oldIndex, e.newIndex)) list.children[e.newIndex]?.classList.add("moved"); },
  });
}
