// In-app notifications: a themed card that slides down from the top of the screen.
// Shown in the browser's top layer (popover) so it stays visible above sheets and the menu,
// and kept away from the bottom of the screen where Android/Samsung show their own pop-ups.
import { TIMINGS } from "../core/config.js";
import { toEnglish } from "../core/i18n.js";
import { icon } from "../core/icons.js";

const DURATION = TIMINGS.toast;
const ERROR = /^(couldn't|can't|cannot|invalid|no |nothing|that |this .* (isn't|is encrypted|is password))|failed|unavailable|didn't go through|wrong|too short|invalid/i;
const SUCCESS = /copied|added|imported|saved|changed|moved|exported|restored|created|deleted|erased|renamed|welcome|signed in|synced|updated/i;

let el, timer;

function element() {
  if (el) return el;
  el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  if ("popover" in el) el.popover = "manual";
  el.addEventListener("click", hide);
  // Swipe up to dismiss.
  let startY = null;
  el.addEventListener("touchstart", e => { startY = e.touches[0].clientY; }, { passive: true });
  el.addEventListener("touchmove", e => {
    if (startY === null) return;
    const dy = Math.min(0, e.touches[0].clientY - startY);
    el.style.setProperty("--pull", `${dy}px`);
  }, { passive: true });
  el.addEventListener("touchend", () => {
    const pulled = parseFloat(el.style.getPropertyValue("--pull")) || 0;
    el.style.removeProperty("--pull");
    startY = null;
    if (pulled < -24) hide();
  });
  document.body.append(el);
  return el;
}

function hide() {
  clearTimeout(timer);
  el?.classList.remove("show");
}

/**
 * Shows a short notification.
 * @param {string} message
 * @param {"success"|"error"|"info"} [type] inferred from the message when omitted
 */
export function toast(message, type) {
  const t = element();
  // Decided on the English text, so the colour is right in every language.
  const english = toEnglish(message);
  type ||= ERROR.test(english) ? "error" : SUCCESS.test(english) ? "success" : "info";
  t.dataset.type = type;
  t.innerHTML = `${icon(type === "error" ? "alert" : type === "success" ? "check" : "info")}<span class="toast-text"></span>`;
  t.querySelector(".toast-text").textContent = message;
  // Re-open as a popover so it is stacked above any dialog opened since the last toast.
  if (t.popover) { try { t.hidePopover(); } catch {} try { t.showPopover(); } catch {} }
  t.classList.remove("show");
  void t.offsetWidth;
  t.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(hide, DURATION);
}
