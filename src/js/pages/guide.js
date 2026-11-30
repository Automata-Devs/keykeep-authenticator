// Quick guide: how to use Keykeep, step by step. Opens by itself on a new install (see main.js).
import { FEATURES } from "../core/config.js";
import { esc } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { closePage } from "./router.js";

// [icon, title key, text key, shown?]
const STEPS = () => [
  ["plus", "guide.addTitle", "guide.addText", true],
  ["copy", "guide.useTitle", "guide.useText", true],
  ["category", "guide.organizeTitle", "guide.organizeText", true],
  ["import", "guide.importTitle", "guide.importText", FEATURES.import],
  ["export", "guide.backupTitle", "guide.backupText", FEATURES.export],
  ["lock", "guide.securityTitle", "guide.securityText", true],
  ["cloud", "guide.syncTitle", "guide.syncText", FEATURES.sync]
].filter(step => step[3]);

export function guidePage(root) {
  root.innerHTML = `
    <p class="page-intro">${esc(t("guide.intro"))}</p>
    <ol class="guide-steps">${STEPS().map(([ico, title, text], i) => `
      <li class="guide-step">
        <span class="guide-num" aria-hidden="true">${i + 1}</span>
        <div><strong>${icon(ico)}${esc(t(title))}</strong><p>${esc(t(text))}</p></div>
      </li>`).join("")}</ol>
    <p class="guide-warning">${icon("alert")}<span>${esc(t("guide.warning"))}</span></p>
    <button class="btn primary wide" type="button" data-done>${esc(t("guide.done"))}</button>`;
  root.querySelector("[data-done]").onclick = closePage;
}
