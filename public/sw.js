// DeutschPortal service worker: offline support for the whole (small) site.
// CACHE_VERSION is replaced at build time with a content hash
// (scripts/build-static.mjs), so every publish invalidates old caches
// automatically — installed users can never get stuck on stale JS/CSS.
// All URLs are relative to the SW scope (GitHub Pages subpath + localhost).
const CACHE_VERSION = "__CACHE_VERSION__";
const CACHE = `deutschportal-${CACHE_VERSION}`;

const PAGES = [
  "index.html", "about.html", "contact.html", "favorites.html",
  "offline.html", "impressum.html", "datenschutz.html", "learn.html", "quiz.html",
  "diktat.html", "satzbau.html", "pruefung.html",
  "level-a.html", "level-b1.html", "level-b2.html", "level-c1.html",
  "level-c2.html", "konjunktiv.html", "nominalisierung.html", "exam.html",
  "med.html", "it.html", "eng.html", "law.html", "pol.html", "danger.html",
];
const ASSETS = [
  "css/style.css", "js/script.js", "js/search-data.js", "js/learn.js", "favicon.svg",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.allSettled(
          [...PAGES, ...ASSETS].map(async (url) => {
            const response = await fetch(url);
            if (response.ok) await cache.put(url, response);
          }),
        ),
      )
      .then(() => self.skipWaiting()),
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
    // Pages: network first (fresh content); only successful responses are
    // cached (never 404/500); offline falls back to cache, then offline page.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const url = new URL(request.url);
          const cached =
            (await caches.match(request, { ignoreSearch: true })) ||
            (await caches.match(`${url.pathname.replace(/\/$/, "")}.html`.split("/").pop())) ||
            (await caches.match("index.html"));
          return cached || caches.match("offline.html");
        }),
    );
    return;
  }
  // Assets: stale-while-revalidate — instant from cache, refreshed in the
  // background, so fixes reach installed users on the next visit at latest.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
