// Full-screen pages and shared settings-row templates.
import { $, page } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { S, ui } from "../core/state.js";
import { aboutPage } from "./about.js";
import { accountPage } from "./account.js";
import { iconsPage } from "./app-icons.js";
import { categoriesPage } from "./categories.js";
import { privacyPage, termsPage } from "./document.js";
import { guidePage } from "./guide.js";
import { settingsPage } from "./settings.js";

/* ---------- full-screen pages ---------- */

export const PAGES = { account: accountPage, settings: settingsPage, categories: categoriesPage, about: aboutPage, icons: iconsPage, guide: guidePage, terms: termsPage, privacy: privacyPage };
// i18n keys of the page titles.
export const PAGE_TITLES = { account: "page.account", settings: "page.settings", categories: "page.categories", about: "page.legal", icons: "page.icons", guide: "page.guide", terms: "page.terms", privacy: "page.privacy" };
export let pageStack = [];

export function openPage(name, push = true) {
  if (push && ui.currentPage && ui.currentPage !== name) pageStack.push(ui.currentPage);
  ui.currentPage = name;
  refreshPage();
  page.querySelector(".page-body").scrollTop = 0;
  page.hidden = false;
  requestAnimationFrame(() => page.classList.add("open"));
}
export function closePage() {
  if (!ui.currentPage) return;
  const previous = pageStack.pop();
  if (previous) return openPage(previous, false);
  page.classList.remove("open");
  ui.currentPage = null;
  setTimeout(() => { if (!ui.currentPage) page.hidden = true; }, 380);
}
export function refreshPage() {
  if (!ui.currentPage) return;
  page.querySelector(".page-title").textContent = t(PAGE_TITLES[ui.currentPage]); // also after a language change
  // Pages render into an inner wrapper, so their content can stretch on overscroll (ui/overscroll.js).
  const body = page.querySelector(".page-body");
  body.innerHTML = '<div class="page-inner"></div>';
  PAGES[ui.currentPage](body.firstElementChild);
}

export const toggleRow = (key, title, note, { disabled = false } = {}) =>
  `<label class="setting-row${disabled ? " unavailable" : ""}"><span><strong>${title}</strong><small>${note}</small></span>
    <input type="checkbox" data-setting="${key}"${S[key] ? " checked" : ""}${disabled ? " disabled" : ""}><span class="switch" aria-hidden="true"></span></label>`;
// ico: an icon name from icons.js, or ready-made HTML (starting with "<"), e.g. an image.
export const linkRow = (action, ico, title, note = "", cls = "") =>
  `<button class="setting-row link-row ${cls}" type="button" data-action="${action}">${ico.startsWith("<") ? ico : icon(ico)}<span><strong>${title}</strong>${note ? `<small>${note}</small>` : ""}</span>${icon("right")}</button>`;
export const segmented = (key, options) => `<div class="segmented" role="radiogroup">${options.map(([v, l]) =>
  `<button type="button" role="radio" data-seg="${key}" data-value="${v}" aria-checked="${S[key] === v}">${l}</button>`).join("")}</div>`;

export function initPages() {
  page.querySelector("[data-page-back]").addEventListener("click", closePage);
}
