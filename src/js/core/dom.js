// DOM helpers: element shortcuts, escaping, notifications and haptics.
import { P } from "./platform.js";
import { S } from "./state.js";

export const $ = s => document.querySelector(s);
export const sheet = $("#sheet");
export const sheetBody = $("#sheetBody");
export const drawer = $("#drawer");
export const page = $("#page");
/* ---------- helpers ---------- */
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const hue = s => [...s.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
// Notifications live in ui/toast.js; re-exported here so modules can keep importing from dom.js.
export { toast } from "../ui/toast.js";

export function haptic() {
  if (!S.haptics) return;
  if (P.Haptics) P.Haptics.impact({ style: "LIGHT" }).catch(() => {});
  else navigator.vibrate?.(15);
}
