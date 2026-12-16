// Light/dark mode. Loaded in <head> (not a module) so the theme is set before the page paints.
// No saved choice = follow the system setting; the header button saves "light" or "dark".
(() => {
  const root = document.documentElement;
  const media = matchMedia("(prefers-color-scheme: dark)");
  const saved = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
  const isDark = () => (saved() || (media.matches ? "dark" : "light")) === "dark";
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
  media.addEventListener("change", apply);
  addEventListener("storage", e => { if (e.key === "theme") apply(); });
  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.createElement("button");
    btn.id = "theme-toggle";
    btn.type = "button";
    btn.className = "inline-flex items-center rounded-full p-2 hover:text-ink";
    btn.addEventListener("click", () => {
      try { localStorage.setItem("theme", isDark() ? "light" : "dark"); } catch {}
      apply();
    });
    const nav = document.querySelector("header nav");
    if (nav) nav.append(btn);
    else { btn.className += " fixed top-4 right-4 z-40 bg-card text-muted shadow-sm"; document.body.append(btn); }
    apply();
  });
})();
