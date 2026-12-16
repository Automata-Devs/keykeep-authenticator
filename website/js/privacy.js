// "Your Privacy Choices": a footer link (with the usual blue check/cross icon) that opens a small window where
// visitors can turn personalised Google ads off. Loaded in <head> before the AdSense script, so the choice
// applies to the ads on this page load. Browsers that send Global Privacy Control start with it off.
(() => {
  const KEY = "privacy.personalisedAds";
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const personalised = () => (read() ?? (navigator.globalPrivacyControl ? "off" : "on")) === "on";
  if (!personalised()) (window.adsbygoogle = window.adsbygoogle || []).requestNonPersonalizedAds = 1;

  const ICON = '<svg class="h-4 w-8 shrink-0" viewBox="0 0 30 14" aria-hidden="true"><rect x="0.75" y="0.75" width="28.5" height="12.5" rx="6.25" fill="#fff" stroke="#0066ff" stroke-width="1.5"/><path d="M7 0.75h8.5l-3 12.5H7A6.25 6.25 0 0 1 7 .75z" fill="#0066ff"/><path d="m4.6 7.1 1.9 1.9 3.6-4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="m19.5 4.5 5 5m0-5-5 5" stroke="#0066ff" stroke-width="1.5" stroke-linecap="round"/></svg>';

  function open() {
    const d = document.createElement("dialog");
    d.className = "m-auto w-[min(28rem,calc(100%-2rem))] rounded-3xl bg-card p-6 text-ink shadow-xl backdrop:bg-ink/40";
    d.innerHTML = `<form method="dialog">
      <h2 class="flex items-center gap-3 text-xl font-extrabold tracking-tight">${ICON}Your privacy choices</h2>
      <p class="mt-3 text-sm text-muted">Keykeep never sells your data, and your codes never leave your devices unencrypted. This website shows ads from Google, which can use cookies to personalise them.</p>
      <label class="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-soft p-4">
        <span><span class="block font-semibold">Personalised ads</span><span class="block text-sm text-muted">Off: you still see ads, but they aren't based on your interests.</span></span>
        <input name="ads" type="checkbox" class="size-5 shrink-0 accent-accent" ${personalised() ? "checked" : ""} />
      </label>
      <p class="mt-4 text-sm text-muted">More in our <a href="legal.html?doc=privacy" class="font-semibold text-accent">Privacy Policy</a>.</p>
      <div class="mt-6 flex justify-end gap-3">
        <button value="cancel" class="rounded-2xl bg-soft px-5 py-3 text-sm font-semibold hover:bg-line">Cancel</button>
        <button value="save" class="rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white">Save</button>
      </div></form>`;
    d.querySelector("form").addEventListener("submit", e => {
      if (e.submitter?.value !== "save") return;
      const on = d.querySelector("[name=ads]").checked;
      const changed = on !== personalised();
      try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
      if (changed && document.querySelector('script[src*="adsbygoogle"]')) location.reload(); // ads already loaded with the old choice
    });
    d.addEventListener("close", () => d.remove());
    document.body.append(d);
    d.showModal();
  }

  document.addEventListener("DOMContentLoaded", () => {
    const nav = document.querySelector("footer nav");
    if (!nav) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "inline-flex items-center gap-2 hover:text-ink";
    b.innerHTML = `${ICON}Your Privacy Choices`;
    b.addEventListener("click", open);
    nav.append(b);
  });
})();
