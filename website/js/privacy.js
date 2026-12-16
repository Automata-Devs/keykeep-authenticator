// Two footer links, loaded in <head> on every page with a footer:
// - "Your Privacy Choices" (with the usual blue check/cross icon): turn personalised Google ads off.
// - "Manage cookies": necessary storage (always on) and advertising cookies (Google AdSense), which can be turned off.
// Pages with ads name the AdSense account in <meta name="google-adsense-account">; this script loads the ad
// script only if advertising cookies are allowed, so with them off Google sets no cookies here.
// Browsers that send Global Privacy Control start with personalised ads off.
(() => {
  const KEY = "privacy.personalisedAds", COOKIES = "privacy.adCookies";
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const personalised = () => (read(KEY) ?? (navigator.globalPrivacyControl ? "off" : "on")) === "on";
  const adCookies = () => read(COOKIES) !== "off";
  if (!personalised()) (window.adsbygoogle = window.adsbygoogle || []).requestNonPersonalizedAds = 1;
  const client = document.querySelector('meta[name="google-adsense-account"]')?.content;
  if (client && adCookies()) {
    const s = document.createElement("script");
    s.async = true; s.crossOrigin = "anonymous";
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    document.head.append(s);
  }
  // Google's consent message (AdSense "Privacy & messaging", shown to visitors where it applies, like the EU and UK)
  // loads with the ad script. Its queue lets "Manage cookies" reopen Google's own "Manage your data" screen.
  window.googlefc = window.googlefc || {};
  window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
  const googleConsent = () => typeof window.googlefc.showRevocationMessage === "function"
    && window.__tcfapi !== undefined; // only where Google's message is active for this visitor
  const hasAds = () => !!document.querySelector('script[src*="adsbygoogle"]');

  const ICON = '<svg class="h-4 w-8 shrink-0" viewBox="0 0 30 14" aria-hidden="true"><rect x="0.75" y="0.75" width="28.5" height="12.5" rx="6.25" fill="#fff" stroke="#0066ff" stroke-width="1.5"/><path d="M7 0.75h8.5l-3 12.5H7A6.25 6.25 0 0 1 7 .75z" fill="#0066ff"/><path d="m4.6 7.1 1.9 1.9 3.6-4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="m19.5 4.5 5 5m0-5-5 5" stroke="#0066ff" stroke-width="1.5" stroke-linecap="round"/></svg>';

  const BOX = "mt-3 flex items-center justify-between gap-4 rounded-2xl bg-soft p-4";
  const toggle = (name, title, text, on, locked) => `<label class="${BOX} ${locked ? "" : "cursor-pointer"}">
      <span><span class="block font-semibold">${title}</span><span class="block text-sm text-muted">${text}</span></span>
      ${locked ? `<span class="shrink-0 text-sm font-semibold text-muted">Always on</span>` : `<input name="${name}" type="checkbox" class="size-5 shrink-0 accent-accent" ${on ? "checked" : ""} />`}
    </label>`;

  // Opens a window; save(form) stores the choices and returns true if the page must reload to apply them.
  function dialog(title, body, save) {
    const d = document.createElement("dialog");
    d.className = "m-auto w-[min(28rem,calc(100%-2rem))] rounded-3xl bg-card p-6 text-ink shadow-xl backdrop:bg-ink/40";
    d.innerHTML = `<form method="dialog">
      <h2 class="flex items-center gap-3 text-xl font-extrabold tracking-tight">${title}</h2>
      ${body}
      <p class="mt-4 text-sm text-muted">More in our <a href="legal.html?doc=privacy" class="font-semibold text-accent">Privacy Policy</a>.</p>
      <div class="mt-6 flex justify-end gap-3">
        <button value="cancel" class="rounded-2xl bg-soft px-5 py-3 text-sm font-semibold hover:bg-line">Cancel</button>
        <button value="save" class="rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white">Save</button>
      </div></form>`;
    const form = d.querySelector("form");
    form.addEventListener("submit", e => { if (e.submitter?.value === "save" && save(form)) location.reload(); });
    d.addEventListener("close", () => d.remove());
    document.body.append(d);
    d.showModal();
  }

  const privacyChoices = () => dialog(`${ICON}Your privacy choices`,
    `<p class="mt-3 text-sm text-muted">Keykeep never sells your data, and your codes never leave your devices unencrypted. This website shows ads from Google, which can use cookies to personalise them.</p>
    <div class="mt-2">${toggle("ads", "Personalised ads", "Off: you still see ads, but they aren't based on your interests.", personalised())}</div>`,
    form => {
      const on = form.ads.checked, changed = on !== personalised();
      write(KEY, on ? "on" : "off");
      return changed && hasAds(); // ads already loaded with the old choice
    });

  const manageCookies = () => googleConsent() ? window.googlefc.showRevocationMessage() : ownCookies();
  const ownCookies = () => dialog("Manage cookies",
    `<p class="mt-3 text-sm text-muted">Choose which cookies and similar storage this website may use. Your choice is saved in this browser.</p>
    <div class="mt-2">
      ${toggle("", "Necessary", "Keeps you signed in on the account and codes pages, and remembers your theme and these choices. Nothing is shared.", true, true)}
      ${toggle("adcookies", "Advertising", "Google AdSense cookies on the home and legal pages, used to show and measure ads. Off: no ads are loaded, so Google sets no cookies.", adCookies())}
    </div>`,
    form => {
      const on = form.adcookies.checked, changed = on !== adCookies();
      write(COOKIES, on ? "on" : "off");
      return changed && !!client; // load or drop the ad script on this page
    });

  document.addEventListener("DOMContentLoaded", () => {
    const nav = document.querySelector("footer nav");
    if (!nav) return;
    for (const [label, fn] of [[`${ICON}Your Privacy Choices`, privacyChoices], ["Manage cookies", manageCookies]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "inline-flex items-center gap-2 hover:text-ink";
      b.innerHTML = label;
      b.addEventListener("click", fn);
      nav.append(b);
    }
  });
})();
