// Centered modal dialogs, for things that need a decision or attention: confirmations, errors and updates.
// (Forms and menus stay bottom sheets, see dialogs.js; small notices stay toasts, see toast.js.)
//
//   const m = openModal({ icon: "alert", tone: "danger", title, text, buttons: [
//     { label: "Cancel", value: false }, { label: "Delete", value: true, style: "danger" }] });
//   if (await m.done) …
//
// A button can also have onClick (return false to keep the modal open) and data ("update" → data-update).
import { esc } from "../core/dom.js";
import { t } from "../core/i18n.js";
import { icon } from "../core/icons.js";
import { reduceMotion } from "../core/platform.js";
import { springIn } from "./motion.js";

let current = null;

export const modalOpen = () => !!current;
export const closeModal = () => { if (current?.dismissible) current.close(null); }; // Android back

export function openModal({ icon: ico, tone = "accent", title, text, html = "", buttons, dismissible = true, onOpen } = {}) {
  current?.close(null, true); // one modal at a time: a new one replaces the old one
  buttons ||= [{ label: t("common.ok"), value: true, style: "primary" }];

  const el = document.createElement("dialog");
  el.className = "modal";
  el.setAttribute("aria-labelledby", "modalTitle");
  el.innerHTML = `
    ${ico ? `<div class="modal-icon ${tone}">${icon(ico)}</div>` : ""}
    ${title ? `<h2 id="modalTitle">${esc(title)}</h2>` : ""}
    ${text ? `<p class="modal-text">${esc(text)}</p>` : ""}
    ${html}
    <div class="btns">${buttons.map((b, i) => `<button type="button" class="btn${b.style ? " " + b.style : ""}" data-btn="${i}"${b.data ? ` data-${b.data}` : ""}${b.hidden ? " hidden" : ""}>${esc(b.label)}</button>`).join("")}</div>`;
  document.body.append(el);

  let resolve;
  const controller = {
    el, dismissible,
    done: new Promise(r => { resolve = r; }),
    close(value = null, instant = false) {
      if (current === controller) current = null;
      resolve(value);
      if (instant || reduceMotion.matches) { el.close(); el.remove(); return; }
      el.classList.add("closing");
      setTimeout(() => { el.close(); el.remove(); }, 200);
    }
  };
  current = controller;

  el.querySelectorAll("[data-btn]").forEach(button => button.addEventListener("click", async () => {
    const b = buttons[Number(button.dataset.btn)];
    if (b.onClick && (await b.onClick(controller)) === false) return;
    controller.close(b.value ?? null);
  }));
  // Escape / Android back / tapping the dimmed area.
  el.addEventListener("cancel", e => { e.preventDefault(); if (dismissible) controller.close(null); });
  el.addEventListener("click", e => { if (e.target === el && dismissible) controller.close(null); });

  el.showModal();
  springIn(el, { opacity: [0, 1], transform: ["scale(.92)", "none"] }, { bounce: 0.25, duration: 0.4 });
  onOpen?.(el, controller);
  return controller;
}

/** An error the user should see and dismiss. */
export function errorModal(message) {
  return openModal({ icon: "alert", tone: "danger", text: message });
}
