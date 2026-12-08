// Spring animations with Motion (src/vendor/motion.js, built by `npm run vendor`).
// Skipped when the phone asks for less motion. Afterwards the animated properties are removed again,
// so CSS (like a sheet being dragged) is in control.
import { animate, spring } from "../../vendor/motion.js";
import { reduceMotion } from "../core/platform.js";

export function springIn(el, keyframes, { delay = 0, bounce = 0.2, duration = 0.5 } = {}) {
  if (reduceMotion.matches || !el) return;
  const done = () => Object.keys(keyframes).forEach(p => el.style.removeProperty(p));
  animate(el, keyframes, { type: spring, bounce, duration, delay }).finished.then(done, done);
}
