const CACHE = "keykeep-v20";
const ASSETS = [
  "./", "index.html", "manifest.webmanifest",
  "css/main.css", "css/base.css", "css/header.css", "css/list.css", "css/overlays.css", "css/pages.css", "css/account.css", "css/lock.css", "css/toast.css", "data/firebase.config.json",
  "js/main.js", "assets/icon.svg", "assets/fonts/fonts.css", "data/app-icons.json", "data/app.config.json", "i18n/en.json", "PRIVACY.md", "TERMS.md"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Network first, fall back to cache so the app works offline.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
