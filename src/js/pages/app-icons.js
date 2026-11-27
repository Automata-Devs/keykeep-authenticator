// App icon picker and automatic seasonal icons.
import { $, esc, haptic, toast } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { P } from "../core/platform.js";
import { S, load, save } from "../core/state.js";
import { refreshPage } from "./router.js";

/* ---------- alternative app icons ---------- */
// Seasonal icons are not user-selectable. Icons with a "months" list in data/app-icons.json (edited only by
// the developer) are shown automatically during those months while the user has the classic icon chosen.
export let APP_ICONS = [{ id: "default", name: "Keykeep", group: "Classic", colors: ["#ff5a36", "#ff5a36"] }];
export let currentIcon = "default"; // the user's choice: "default" (seasonal/classic) or one of the extra icons
export const isSeasonal = ic => Array.isArray(ic?.months);
export const selectableIcons = () => APP_ICONS.filter(ic => !isSeasonal(ic));

export function seasonalIconFor(date = new Date()) {
  const month = date.getMonth() + 1;
  return APP_ICONS.find(ic => isSeasonal(ic) && ic.months.includes(month))?.id || "default";
}

export async function loadAppIcons() {
  try { APP_ICONS = await (await fetch("data/app-icons.json")).json(); } catch (error) { console.warn("Could not load app icons.", error); }
  // Older versions let people pick a seasonal icon by hand; that now means "classic, follow the seasons".
  const chosen = APP_ICONS.find(ic => ic.id === S.appIcon);
  currentIcon = chosen && !isSeasonal(chosen) ? chosen.id : "default";
  if (!S.appIcon && P.AppIcon) {
    // First run after updating from a version that didn't store the choice: read it from Android.
    try {
      const nativeId = (await P.AppIcon.getIcon()).id;
      const nativeIcon = APP_ICONS.find(ic => ic.id === nativeId);
      if (nativeIcon && !isSeasonal(nativeIcon)) currentIcon = nativeId;
    } catch {}
  }
  if (S.appIcon !== currentIcon) { S.appIcon = currentIcon; save(); }
  await applySeasonalIcon();
}

// Puts the right launcher icon in place: the user's extra icon, or the icon for the current season.
export async function applySeasonalIcon() {
  if (!P.AppIcon) return;
  const target = currentIcon === "default" ? seasonalIconFor() : currentIcon;
  try {
    if ((await P.AppIcon.getIcon()).id !== target) await P.AppIcon.setIcon({ id: target });
  } catch (error) { console.error("Could not update the app icon.", error); }
}

export const iconTile = (ic, size = 64) =>
  `<img class="icon-tile" src="assets/app-icons/${ic.id}.png" alt="" style="--s:${size}px" />`;

export function iconsPage(root) {
  const icons = selectableIcons();
  const groups = [...new Set(icons.map(i => i.group))];
  // The hero shows what's on the home screen right now (the seasonal icon while "Keykeep" is chosen).
  const shownId = currentIcon === "default" ? seasonalIconFor() : currentIcon;
  const shown = APP_ICONS.find(i => i.id === shownId) || APP_ICONS[0];
  root.innerHTML = `
    <div class="icon-hero">${iconTile(shown, 96)}
      <strong>${esc(currentIcon === "default" ? "Keykeep" : shown.name)}</strong>
      ${currentIcon === "default" && shownId !== "default" ? `<small>${esc(shown.name)} edition, changes with the seasons</small>` : ""}</div>
    ${groups.map(g => `<h3 class="settings-label">${esc(g)}</h3>
      <div class="icon-grid">${icons.filter(i => i.group === g).map(ic => `
        <button type="button" class="icon-choice" data-icon-id="${ic.id}" aria-pressed="${ic.id === currentIcon}">
          ${iconTile(ic)}<span>${esc(ic.name)}</span></button>`).join("")}</div>`).join("")}
    <p class="page-intro small">The Keykeep icon changes automatically with the seasons.
      ${P.AppIcon ? "Your home screen can take a few seconds to show a new icon." : "Changing the home-screen icon works in the Android app."}</p>`;
  root.querySelectorAll("[data-icon-id]").forEach(b => b.onclick = async () => {
    const id = b.dataset.iconId;
    if (id === currentIcon) return;
    currentIcon = S.appIcon = id; save(); haptic();
    await applySeasonalIcon();
    refreshPage();
    toast(`App icon changed to ${APP_ICONS.find(i => i.id === id).name}`);
  });
}
