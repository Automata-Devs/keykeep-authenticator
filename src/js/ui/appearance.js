// Theme and font.
import { S } from "../core/state.js";

export const FONTS = {
  system: { label: "System default", note: "Your phone's own font" },
  inter: { label: "Inter", note: "Neutral and highly legible" },
  geist: { label: "Geist", note: "Modern and technical" },
  manrope: { label: "Manrope", note: "Clean and geometric" },
  "dm-sans": { label: "DM Sans", note: "Simple and friendly" },
  "plus-jakarta-sans": { label: "Plus Jakarta Sans", note: "Bold and contemporary" },
  outfit: { label: "Outfit", note: "Round and modern" },
  nunito: { label: "Nunito", note: "Soft and rounded" },
  "ibm-plex-sans": { label: "IBM Plex Sans", note: "Precise and professional" }
};
export function applyAppearance() {
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.dataset.font = FONTS[S.font] ? S.font : "system";
}
