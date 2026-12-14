// Bottom sheet, side drawer, swipe-to-close, confirm dialog and custom dropdowns.
import { $, drawer, esc, sheet, sheetBody } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { reduceMotion } from "../core/platform.js";
import { stopWebScan } from "../features/scan.js";
import { openModal } from "./modal.js";
import { springIn } from "./motion.js";

/* ---------- dialogs: bottom sheet + side drawer ---------- */
export const CLOSE_MS = 300;
export function openSheet(html, bind) {
  const swapping = sheet.open && !sheet.classList.contains("closing");
  sheet.classList.remove("closing");
  sheetBody.innerHTML = html;
  bind?.(sheetBody);
  if (swapping) { sheetBody.classList.remove("swap"); void sheetBody.offsetWidth; sheetBody.classList.add("swap"); }
  if (!sheet.open) { resetDrag(sheet); sheet.showModal(); sheet.scrollTop = 0; springIn(sheet, { transform: ["translateY(100%)", "none"] }, { bounce: 0.12 }); }
}
export function closeDialog(d) {
  if (!d.open || d.classList.contains("closing")) return;
  if (reduceMotion.matches) { d.close(); resetDrag(d); return; }
  // Sheet and blurred backdrop animate out together (see .closing in CSS).
  d.classList.add("closing");
  setTimeout(() => { if (d.classList.contains("closing")) { d.classList.remove("closing"); d.close(); resetDrag(d); } }, CLOSE_MS);
}
export function closeSheet() { stopWebScan(); closeDialog(sheet); }
export function closeDrawer() { closeDialog(drawer); }
export function resetDrag(d) { d.classList.remove("dragging"); d.style.removeProperty("--drag"); d.style.removeProperty("--bd"); }

// Swipe a sheet down (or the drawer right) to dismiss it.
export function enableSwipe(d, axis, onClose) {
  let start = null;
  const size = () => axis === "y" ? d.offsetHeight : d.offsetWidth;
  d.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || e.target.closest("input, textarea, video, .select.open")) return;
    const touch = e.touches[0];
    start = { x: touch.clientX, y: touch.clientY, time: Date.now(), delta: 0, active: false, scrollTop: d.scrollTop };
  }, { passive: true });
  d.addEventListener("touchmove", e => {
    if (!start) return;
    const touch = e.touches[0];
    const main = axis === "y" ? touch.clientY - start.y : touch.clientX - start.x;
    const cross = axis === "y" ? touch.clientX - start.x : touch.clientY - start.y;
    if (!start.active) {
      // Only start dragging for a clear move in the closing direction, from the top of the content.
      if (main < 8 || Math.abs(cross) > main || (axis === "y" && start.scrollTop > 0)) {
        if (Math.abs(main) > 8 || Math.abs(cross) > 8) start = null;
        return;
      }
      start.active = true;
      d.classList.add("dragging");
    }
    e.preventDefault();
    start.delta = Math.max(0, main);
    d.style.setProperty("--drag", `${start.delta}px`);
    d.style.setProperty("--bd", String(Math.max(0, 1 - start.delta / size())));
  }, { passive: false });
  const end = () => {
    if (!start?.active) { start = null; return; }
    const speed = start.delta / Math.max(1, Date.now() - start.time);
    const shouldClose = start.delta > size() * .3 || speed > .6;
    d.classList.remove("dragging");
    start = null;
    if (shouldClose) onClose();
    else { d.style.setProperty("--drag", "0px"); d.style.setProperty("--bd", "1"); }
  };
  d.addEventListener("touchend", end);
  d.addEventListener("touchcancel", end);
}

/* ---------- custom dropdown ---------- */
// Each option: { value, label, note?, font? } — font (a CSS font-family) shows the label in that font.
const fontStyle = o => o.font ? ` style="font-family:${esc(o.font)}"` : "";
export function selectField(name, options, value) {
  const current = options.find(o => o.value === value) || options[0];
  return `<div class="select" data-select>
    <input type="hidden" name="${esc(name)}" value="${esc(current.value)}" />
    <button type="button" class="select-btn" aria-haspopup="listbox" aria-expanded="false"><span${fontStyle(current)}>${esc(current.label)}</span>${icon("chevron")}</button>
    <ul class="select-list" role="listbox">${options.map(o =>
      `<li><button type="button" role="option" data-value="${esc(o.value)}" aria-selected="${o.value === current.value}">
        <span><span class="select-label"${fontStyle(o)}>${esc(o.label)}</span>${o.note ? `<small>${esc(o.note)}</small>` : ""}</span>${icon("check")}</button></li>`).join("")}</ul>
  </div>`;
}
export function enhanceSelects(root, onChange) {
  root.querySelectorAll("[data-select]").forEach(box => {
    const input = box.querySelector("input"), btn = box.querySelector(".select-btn");
    const setOpen = open => { box.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); };
    btn.addEventListener("click", () => setOpen(!box.classList.contains("open")));
    box.querySelectorAll("[data-value]").forEach(opt => opt.addEventListener("click", () => {
      input.value = opt.dataset.value;
      const label = opt.querySelector(".select-label"), shown = btn.querySelector("span");
      shown.textContent = label.textContent;
      shown.style.fontFamily = label.style.fontFamily;
      box.querySelectorAll("[data-value]").forEach(o => o.setAttribute("aria-selected", o === opt));
      setOpen(false);
      onChange?.(input.name, input.value);
    }));
  });
}

/**
 * "Delete GitHub?" — a centered modal with Cancel and a confirm button (red when danger is true).
 * Closes an open bottom sheet first, so the question stands on its own.
 */
export async function confirmSheet(title, text, onYes, yesLabel = t("common.delete"), { danger = true } = {}) {
  if (sheet.open) closeSheet();
  const confirmed = await openModal({
    icon: danger ? "alert" : "info", tone: danger ? "danger" : "accent", title, text,
    buttons: [{ label: t("common.cancel"), value: false }, { label: yesLabel, value: true, style: danger ? "danger" : "primary" }]
  }).done;
  if (confirmed) onYes();
}

export function initDialogs() {
  for (const d of [sheet, drawer]) {
    // Escape / Android back / tapping the dimmed area all animate out.
    d.addEventListener("cancel", e => { e.preventDefault(); d === sheet ? closeSheet() : closeDrawer(); });
    d.addEventListener("click", e => { if (e.target === d) d === sheet ? closeSheet() : closeDrawer(); });
  }
  sheet.addEventListener("close", stopWebScan); // not Keykeep's own scanner: it closes the sheet when it opens
  enableSwipe(sheet, "y", closeSheet);
  enableSwipe(drawer, "x", closeDrawer);
  document.addEventListener("click", e => {
    document.querySelectorAll(".select.open").forEach(box => { if (!box.contains(e.target)) box.classList.remove("open"); });
  });
}
