// App icon picker and automatic seasonal icons.
//
// The user chooses one of:
//   "seasonal" – the Keykeep icon that changes with the seasons (default)
//   "default"  – the classic Keykeep icon, all year
//   an extra icon (Holo, Chrome, …)
// Seasonal icons themselves can't be picked by hand: icons with a "months" list in
// data/app-icons.json (edited only by the developer) are shown during those months.
import { FEATURES } from "../core/config.js";
import { esc, haptic, toast } from "../core/dom.js";
import { P } from "../core/platform.js";
import { S, save } from "../core/state.js";
import { refreshPage } from "./router.js";

export const SEASONAL = "seasonal";
export let APP_ICONS = [{ id: "default", name: "Keykeep", group: "Classic", colors: ["#ff5a36", "#ff5a36"] }];
export let currentIcon = SEASONAL; // the user's choice (see above)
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
  if (currentIcon === SEASONAL) return "Seasonal";
  if (currentIcon === "default") return "Classic";
  return APP_ICONS.find(ic => ic.id === currentIcon)?.name || "Keykeep";
}

export async function loadAppIcons() {
  try { APP_ICONS = await (await fetch("data/app-icons.json")).json(); } catch (error) { console.warn("Could not load app icons.", error); }
  // Until 0.4.5 "default" meant "follow the seasons", so existing choices move to SEASONAL once.
  if (!S.iconChoiceVersion) {
    if (!S.appIcon || S.appIcon === "default" || isSeasonal(APP_ICONS.find(ic => ic.id === S.appIcon))) S.appIcon = SEASONAL;
    S.iconChoiceVersion = 2;
    save();
  }
  const valid = S.appIcon === SEASONAL || selectableIcons().some(ic => ic.id === S.appIcon);
  currentIcon = valid ? S.appIcon : SEASONAL;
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
      ${currentIcon === SEASONAL ? `<small>${season.id === "default" ? "Classic icon this season" : `${esc(season.name)} edition`} · changes with the seasons</small>` : ""}</div>
    <h3 class="settings-label">Keykeep</h3>
    <div class="icon-grid">
      ${choiceButton(SEASONAL, season, "Seasonal")}
      ${choiceButton("default", byId("default"), "Classic")}
    </div>
    ${groups.map(g => `<h3 class="settings-label">${esc(g)}</h3>
      <div class="icon-grid">${extras.filter(i => i.group === g).map(ic => choiceButton(ic.id, ic, ic.name)).join("")}</div>`).join("")}
    <p class="page-intro small">Seasonal shows a winter, spring or autumn edition of the Keykeep icon at the right time of year.
      ${P.AppIcon ? "Your home screen can take a few seconds to show a new icon." : "Changing the home-screen icon works in the Android app."}</p>`;

  root.querySelectorAll("[data-icon-id]").forEach(b => b.onclick = async () => {
    const id = b.dataset.iconId;
    if (id === currentIcon) return;
    currentIcon = S.appIcon = id; save(); haptic();
    await applySeasonalIcon();
    refreshPage();
    toast(`App icon changed to ${iconChoiceName()}`);
  });
}
