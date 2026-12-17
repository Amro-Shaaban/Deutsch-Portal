// DeutschPortal service worker: offline-first for the whole (small) site.
// Bump CACHE_VERSION on every release that changes pages or assets; old
// caches are deleted on activate. All URLs are relative to the SW scope,
// so this works on GitHub Pages (/Deutsch-Portal/) and on localhost alike.
const CACHE_VERSION = "v1";
const CACHE = `deutschportal-${CACHE_VERSION}`;

const PAGES = [
  "", "index.html", "about", "about.html", "contact", "contact.html",
  "favorites", "favorites.html", "offline", "offline.html",
  "impressum", "impressum.html", "datenschutz", "datenschutz.html",
  "level-a", "level-a.html", "level-b1", "level-b1.html",
  "level-b2", "level-b2.html", "level-c1", "level-c1.html",
  "level-c2", "level-c2.html", "konjunktiv", "konjunktiv.html",
  "nominalisierung", "nominalisierung.html", "exam", "exam.html",
  "med", "med.html", "it", "it.html", "eng", "eng.html",
  "law", "law.html", "pol", "pol.html", "danger", "danger.html",
];
const ASSETS = [
  "css/style.css", "js/script.js", "js/search-data.js", "favicon.svg",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      // Server routes ("/level-a") and static files ("level-a.html") are
      // both listed; whichever 404s on this host is simply skipped.
      await Promise.allSettled(
        [...PAGES, ...ASSETS].map((url) => cache.add(url)),
      );
      await self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) {
    return;
  }
  if (request.mode === "navigate") {
    // Pages: network first (fresh content), cache fallback, offline page last.
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true });
          return cached || caches.match("offline.html") || caches.match("offline");
        }),
    );
    return;
  }
  // Assets: cache first, then network (and remember it).
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        }),
    ),
  );
});
