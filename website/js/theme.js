// Light/dark mode. Loaded in <head> (not a module) so the theme is set before the page paints.
// Light by default; the header button saves "light" or "dark".
(() => {
  const root = document.documentElement;
  const saved = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
  const isDark = () => saved() === "dark";
  const apply = () => {
    const dark = isDark();
    root.dataset.theme = dark ? "dark" : "light";
    const btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      btn.title = btn.getAttribute("aria-label");
      btn.innerHTML = dark
        ? '<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
        : '<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    }
  };
  apply();
  addEventListener("storage", e => { if (e.key === "theme") apply(); });
  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.createElement("button");
    btn.id = "theme-toggle";
    btn.type = "button";
    btn.className = "theme-toggle inline-flex items-center rounded-full p-2 hover:text-ink";
    btn.addEventListener("click", () => {
      const change = () => {
        try { localStorage.setItem("theme", isDark() ? "light" : "dark"); } catch {}
        apply();
      };
      if (root.classList.contains("theme-switching")) return; // let a running switch finish
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
      // Live circle (no snapshot, the page keeps running): the new background grows out of the button
      // behind the content, and every element's colours change as the circle reaches it.
      const MS = 700;
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const ease = t => 1 - (1 - t) ** 2; // matches the circle's ease-out below
      const arrive = d => { // when (ms) the circle reaches distance d
        const t = Math.min(d / radius, 1); let lo = 0, hi = 1;
        for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; ease(m) < t ? lo = m : hi = m; }
        return lo * MS;
      };
      // Each visible element switches to its new colours when the circle reaches it. Old and new colours are
      // set inline on every element, so nothing waits for (or inherits mid-way from) its parent.
      const PROPS = ["color", "background-color", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color"];
      const read = el => { const cs = getComputedStyle(el); return PROPS.map(p => cs.getPropertyValue(p)); };
      const items = [];
      for (const el of document.querySelectorAll("body *")) {
        const b = el.getBoundingClientRect();
        if (PROPS.some(p => el.style.getPropertyValue(p))) continue;
        // Elements off screen switch as the circle finishes, so nothing changes early if the page moves.
        const onScreen = b.width && b.bottom >= 0 && b.top <= innerHeight;
        const d = onScreen ? Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y) : radius;
        items.push({ el, at: Math.round(arrive(d) * 0.7), from: read(el) });
      }
      const body = document.body;
      body.style.backgroundColor = getComputedStyle(body).backgroundColor; // keep the old page colour under the circle
      change();
      for (const it of items) it.to = read(it.el);
      const set = (el, values) => PROPS.forEach((p, i) => el.style.setProperty(p, values[i]));
      for (const it of items) set(it.el, it.from);
      body.offsetWidth; // apply the old colours before transitions switch on
      root.classList.add("theme-switching");
      for (const it of items) setTimeout(() => set(it.el, it.to), it.at);
      const circle = Object.assign(document.createElement("div"), { className: "theme-circle" });
      body.append(circle); // a screen-sized layer, clipped to a growing circle (never larger than the screen, so phones don't zoom out)
      circle.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] }, { duration: MS, easing: "cubic-bezier(.33,1,.68,1)" }).finished.then(() => {
        body.style.backgroundColor = "";
        circle.remove();
        root.classList.remove("theme-switching");
        for (const it of items) for (const p of PROPS) it.el.style.removeProperty(p);
      });
    });
    const nav = document.querySelector("header nav");
    if (nav) nav.append(btn);
    else { btn.className += " fixed top-4 right-4 z-40 bg-card text-muted shadow-sm"; document.body.append(btn); }
    apply();
  });
})();
