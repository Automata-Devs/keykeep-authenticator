// Theme and font.
import { t } from "../core/i18n.js";
import { S } from "../core/state.js";

// label: shown as-is (font names), or an i18n key when it starts with "font.". note: i18n key.
// family: the CSS font-family, so each font's name in the Font dropdown is shown in that font.
const SYSTEM_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const FONTS = {
  system: { label: "font.system", note: "font.systemNote", family: SYSTEM_STACK },
  inter: { label: "Inter", note: "font.interNote", family: '"Inter", system-ui, sans-serif' },
  geist: { label: "Geist", note: "font.geistNote", family: '"Geist", system-ui, sans-serif' },
  manrope: { label: "Manrope", note: "font.manropeNote", family: '"Manrope", system-ui, sans-serif' },
  "dm-sans": { label: "DM Sans", note: "font.dmSansNote", family: '"DM Sans", system-ui, sans-serif' },
  "plus-jakarta-sans": { label: "Plus Jakarta Sans", note: "font.jakartaNote", family: '"Plus Jakarta Sans", system-ui, sans-serif' },
  outfit: { label: "Outfit", note: "font.outfitNote", family: '"Outfit", system-ui, sans-serif' },
  nunito: { label: "Nunito", note: "font.nunitoNote", family: '"Nunito", system-ui, sans-serif' },
  "ibm-plex-sans": { label: "IBM Plex Sans", note: "font.plexNote", family: '"IBM Plex Sans", system-ui, sans-serif' }
};
export const fontLabel = f => f.label.startsWith("font.") ? t(f.label) : f.label;

export function applyAppearance() {
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.dataset.font = FONTS[S.font] ? S.font : "system";
}
