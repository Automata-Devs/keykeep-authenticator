// Stretch when you scroll past the end of a scrolling area, like Android's own overscroll — but only for
// the areas that scroll (the code list, pages, bottom sheets), not the whole screen with its header.
// The native whole-screen effect is turned off in MainActivity.java.
import { reduceMotion } from "../core/platform.js";

const MAX = 0.06;     // at most 6% taller
const REACH = 900;    // px of finger movement for the full stretch (with resistance)
const amount = px => MAX * (1 - Math.exp(-px / (REACH / 3)));

/**
 * scroller: the element that scrolls (or window for the page itself).
 * content: the element that stretches. edges: which ends stretch ("top", "bottom").
 * skip(e): return true to ignore a touch (e.g. while a dialog is open).
 */
function elastic({ scroller, content, edges = ["top", "bottom"], skip = () => false }) {
  const isWindow = scroller === window;
  const pos = () => isWindow ? window.scrollY : scroller.scrollTop;
  const max = () => isWindow
    ? document.documentElement.scrollHeight - window.innerHeight
    : scroller.scrollHeight - scroller.clientHeight;
  let lastY = null, over = 0, edge = null;

  const apply = () => {
    content().style.transformOrigin = edge === "top" ? "50% 0" : "50% 100%";
    content().style.setProperty("--stretch", String(1 + amount(over)));
  };
  const release = () => {
    lastY = null;
    if (!over) return;
    over = 0; edge = null;
    const el = content();
    el.classList.remove("stretching");
    el.style.setProperty("--stretch", "1");
  };

  const target = isWindow ? document : scroller;
  target.addEventListener("touchstart", e => {
    lastY = e.touches.length === 1 && !skip(e) && !reduceMotion.matches ? e.touches[0].clientY : null;
  }, { passive: true });
  target.addEventListener("touchmove", e => {
    if (lastY === null) return;
    const y = e.touches[0].clientY, dy = y - lastY;
    lastY = y;
    const atTop = pos() <= 0, atBottom = pos() >= max() - 1;
    if (!over) {
      // Start only when pushing past an end that may stretch.
      if (dy < 0 && atBottom && edges.includes("bottom")) edge = "bottom";
      else if (dy > 0 && atTop && edges.includes("top")) edge = "top";
      else return;
    }
    over = Math.max(0, over + (edge === "bottom" ? -dy : dy));
    content().classList.add("stretching");
    if (!over) { release(); return; }
    apply();
  }, { passive: true });
  target.addEventListener("touchend", release);
  target.addEventListener("touchcancel", release);
}

export function initOverscroll({ skipList }) {
  // The code list scrolls with the page; its top is pull-to-refresh, so only the bottom stretches.
  elastic({ scroller: window, content: () => document.querySelector("main"), edges: ["bottom"], skip: skipList });
  // Full-screen pages (Settings, Categories…): the content inside the page stretches, not the title bar.
  const page = document.querySelector("#page .page-body");
  elastic({ scroller: page, content: () => page.querySelector(".page-inner") || page });
  // Bottom sheets: the top already drags the sheet down to close it, so only the bottom stretches.
  const sheet = document.querySelector("#sheet");
  elastic({ scroller: sheet, content: () => document.querySelector("#sheetBody"), edges: ["bottom"] });
}
