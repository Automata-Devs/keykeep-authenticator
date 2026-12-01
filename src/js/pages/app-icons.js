// App icon picker and automatic seasonal icons.
//
// The user chooses one of:
//   "default"  – the classic Keykeep icon, all year (the default; see defaults.appIcon in app.config.json)
//   "seasonal" – the Keykeep icon that changes with the seasons
//   an extra icon (Holo, Chrome, …)
// Seasonal icons themselves can't be picked by hand: icons with a "months" list in
// data/app-icons.json (edited only by the developer) are shown during those months.
import { APP, CONFIG, FEATURES } from "../core/config.js";
import { esc, haptic, toast } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { P } from "../core/platform.js";
import { S, save } from "../core/state.js";
import { refreshPage } from "./router.js";

export const SEASONAL = "seasonal";
export let APP_ICONS = [{ id: "default", name: "Keykeep", group: "Classic", colors: ["#ff5a36", "#ff5a36"] }];
// The icon for new installs: defaults.appIcon in data/app.config.json ("default", "seasonal" or an icon ID).
const START_ICON = () => CONFIG.defaults.appIcon;
export let currentIcon = "default"; // the user's choice (see above)
export const isSeasonal = ic => Array.isArray(ic?.months);
export const selectableIcons = () => APP_ICONS.filter(ic => !isSeasonal(ic));

export function seasonalIconFor(date = new Date()) {
  const month = date.getMonth() + 1;
  return APP_ICONS.find(ic => isSeasonal(ic) && ic.months.includes(month))?.id || "default";
}

// The icon that should be on the home screen for the current choice.
const launcherIconFor = choice => choice === SEASONAL ? seasonalIconFor() : choice;

/** Name of the current choice, for the Settings row. */
export function iconChoiceName() {
  if (currentIcon === SEASONAL) return t("icons.seasonal");
  if (currentIcon === "default") return t("icons.classic");
  return APP_ICONS.find(ic => ic.id === currentIcon)?.name || "Keykeep";
}

export async function loadAppIcons() {
  try { APP_ICONS = await (await fetch("data/app-icons.json")).json(); } catch (error) { console.warn("Could not load app icons.", error); }
  const isChoice = id => id === SEASONAL || selectableIcons().some(ic => ic.id === id);
  if (!S.iconChoiceVersion) {
    // A new install starts with the icon from the config (the classic icon unless changed there).
    // Until 0.4.5 a saved "default" meant "follow the seasons", so those existing choices move to SEASONAL once.
    if (!S.appIcon) S.appIcon = isChoice(START_ICON()) ? START_ICON() : "default";
    else if (S.appIcon === "default" || isSeasonal(APP_ICONS.find(ic => ic.id === S.appIcon))) S.appIcon = SEASONAL;
    S.iconChoiceVersion = 2;
    save();
  }
  currentIcon = isChoice(S.appIcon) ? S.appIcon : "default";
  // features.appIcons off: always show the classic icon (the user's choice is kept for when it's back on).
  if (!FEATURES.appIcons) currentIcon = "default";
  await applySeasonalIcon();
}

// Puts the right launcher icon in place for the user's choice (and the current season).
export async function applySeasonalIcon() {
  if (!P.AppIcon) return;
  const target = launcherIconFor(currentIcon);
  try {
    if ((await P.AppIcon.getIcon()).id !== target) await P.AppIcon.setIcon({ id: target });
  } catch (error) { console.error("Could not update the app icon.", error); }
}

export const iconTile = (ic, size = 64) =>
  `<img class="icon-tile" src="assets/app-icons/${ic.id}.png" alt="" style="--s:${size}px" />`;

/** The icon currently on the home screen, for the "App icon" row in Settings. */
export function currentIconTile(size = 34) {
  const ic = APP_ICONS.find(i => i.id === launcherIconFor(currentIcon)) || APP_ICONS[0];
  return iconTile(ic, size);
}

const choiceButton = (id, tileIcon, label) => `
  <button type="button" class="icon-choice" data-icon-id="${esc(id)}" aria-pressed="${id === currentIcon}">
    ${iconTile(tileIcon)}<span>${esc(label)}</span></button>`;

export function iconsPage(root) {
  const byId = id => APP_ICONS.find(i => i.id === id) || APP_ICONS[0];
  const season = byId(seasonalIconFor());
  const shown = byId(launcherIconFor(currentIcon));
  const extras = selectableIcons().filter(ic => ic.id !== "default");
  const groups = [...new Set(extras.map(i => i.group))];

  root.innerHTML = `
    <div class="icon-hero">${iconTile(shown, 96)}
      <strong>${esc(iconChoiceName())}</strong>
      ${currentIcon === SEASONAL ? `<small>${season.id === "default" ? esc(t("icons.classicThisSeason")) : esc(t("icons.edition", { name: season.name }))} · ${esc(t("icons.changesWithSeasons"))}</small>` : ""}</div>
    <h3 class="settings-label">${esc(APP.name)}</h3>
    <div class="icon-grid">
      ${choiceButton(SEASONAL, season, t("icons.seasonal"))}
      ${choiceButton("default", byId("default"), t("icons.classic"))}
    </div>
    ${groups.map(g => `<h3 class="settings-label">${esc(g)}</h3>
      <div class="icon-grid">${extras.filter(i => i.group === g).map(ic => choiceButton(ic.id, ic, ic.name)).join("")}</div>`).join("")}
    <p class="page-intro small">${esc(t("icons.seasonalInfo"))}
      ${esc(t(P.AppIcon ? "icons.homeScreenDelay" : "icons.androidOnly"))}</p>`;

  root.querySelectorAll("[data-icon-id]").forEach(b => b.onclick = async () => {
    const id = b.dataset.iconId;
    if (id === currentIcon) return;
    currentIcon = S.appIcon = id; save(); haptic();
    await applySeasonalIcon();
    refreshPage();
    toast(t("icons.changed", { name: iconChoiceName() }));
  });
}
