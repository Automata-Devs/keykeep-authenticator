// Pull to refresh: drag the account list down from the top and let go to refresh.
// The list follows the finger with some resistance; a refresh icon above it turns while you pull and
// spins while refreshing. Turn it off with features.pullToRefresh in data/app.config.json.
import { FEATURES } from "../core/config.js";
import { $, drawer, haptic, page, sheet } from "../core/dom.js";
import { icon } from "../core/icons.js";
import { reduceMotion } from "../core/platform.js";
import { ui } from "../core/state.js";

const THRESHOLD = 72;  // px of (resisted) pull needed to refresh
const MAX = 110;       // the list never moves further than this
const resist = dy => MAX * (1 - Math.exp(-dy / (MAX * 1.6)));

/** onRefresh: async function that does the actual refreshing. */
export function initPullToRefresh(onRefresh) {
  if (!FEATURES.pullToRefresh) return;
  const main = document.querySelector("main");
  const indicator = document.createElement("div");
  indicator.className = "pull";
  indicator.setAttribute("aria-hidden", "true");
  indicator.innerHTML = icon("sync");
  main.prepend(indicator);

  let startY = null, startX = 0, distance = 0, active = false, busy = false;
  const blocked = () => busy || ui.locked || ui.currentPage || sheet.open || drawer.open || !page.hidden
    || window.scrollY > 0 || document.querySelector(".select.open");

  const show = d => {
    distance = d;
    main.style.setProperty("--pull", `${d}px`);
    indicator.style.setProperty("--progress", String(Math.min(1, d / THRESHOLD)));
    indicator.classList.toggle("ready", d >= THRESHOLD);
  };
  const reset = () => {
    main.classList.remove("pulling");
    main.style.removeProperty("--pull");
    indicator.classList.remove("ready", "spinning");
    distance = 0;
  };

  document.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || blocked() || e.target.closest("input, textarea, .top")) { startY = null; return; }
    startY = e.touches[0].clientY; startX = e.touches[0].clientX; active = false;
  }, { passive: true });

  document.addEventListener("touchmove", e => {
    if (startY === null) return;
    const dy = e.touches[0].clientY - startY, dx = e.touches[0].clientX - startX;
    if (!active) {
      // Only a clear downward drag starts a pull; sideways or upward movement is normal scrolling.
      if (dy < 10 || Math.abs(dx) > dy || window.scrollY > 0) { if (Math.abs(dy) > 10 || Math.abs(dx) > 10) startY = null; return; }
      active = true;
      main.classList.add("pulling");
    }
    e.preventDefault();
    const before = distance >= THRESHOLD;
    show(resist(dy - 10));
    if (!before && distance >= THRESHOLD) haptic(); // a small tick when you've pulled far enough
  }, { passive: false });

  const end = async () => {
    if (startY === null) return;
    startY = null;
    if (!active) return;
    active = false;
    main.classList.remove("pulling");
    if (distance < THRESHOLD) { reset(); return; }
    busy = true;
    show(THRESHOLD * 0.75); // rest just below the header while refreshing
    indicator.classList.add("spinning");
    const minimum = new Promise(resolve => setTimeout(resolve, reduceMotion.matches ? 0 : 700));
    try { await Promise.all([onRefresh(), minimum]); }
    catch (error) { console.error("Refresh failed.", error); }
    finally { reset(); busy = false; }
  };
  document.addEventListener("touchend", end);
  document.addEventListener("touchcancel", end);
}
