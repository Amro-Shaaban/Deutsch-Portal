import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { entries, entriesFor } from "../lib/site.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

test("content expanded: 244 entries, A1/A2 and B1 strengthened, no duplicates", () => {
  assert.equal(entries.length, 244);
  assert.equal(entriesFor("level-a").length, 34);
  assert.equal(entriesFor("level-b1").length, 39);
  const keys = entries.map((e) => `${e.verb}|${e.preposition}|${e.meaningAr}`);
  assert.equal(keys.length - new Set(keys).size, 0, "no exact duplicates");
  for (const e of entries.filter(
    (x) =>
      x.id.startsWith("level-a-1") ||
      x.id.startsWith("level-a-2") ||
      x.id.startsWith("level-b1-2") ||
      x.id.startsWith("level-b1-3"),
  )) {
    assert.ok(e.preposition && e.case && e.meaningAr && e.exampleDe, e.id);
  }
});

test("PWA manifest is installable and subpath-safe", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.short_name, "DeutschPortal");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, ".");
  assert.equal(manifest.scope, ".");
  assert.ok(manifest.theme_color && manifest.background_color);
  const sizes = manifest.icons.map((i) => `${i.sizes}:${i.purpose}`);
  assert.ok(sizes.includes("192x192:any"));
  assert.ok(sizes.includes("512x512:any"));
  assert.ok(sizes.includes("512x512:maskable"));
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith("/"), "icon paths must be relative");
    assert.ok(existsSync(path.join(root, "public", icon.src)), icon.src);
    assert.ok(existsSync(path.join(root, "docs", icon.src)), `docs/${icon.src}`);
  }
  assert.ok(existsSync(path.join(root, "docs/manifest.webmanifest")));
});

test("service worker: versioned cache, offline fallback, old-cache cleanup", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /CACHE_VERSION/);
  assert.match(sw, /deutschportal-\$\{CACHE_VERSION\}/);
  assert.match(read("docs/sw.js"), /CACHE_VERSION = "[0-9a-f]{12}"/, "build stamps a content hash");
  assert.doesNotMatch(read("docs/sw.js"), /__CACHE_VERSION__/);
  assert.match(sw, /offline\.html/);
  assert.match(sw, /caches\.delete/);
  assert.match(sw, /skipWaiting/);
  assert.ok(!sw.includes('"/Deutsch-Portal'), "no hard-coded subpath");
});

test("favorites: star buttons, localStorage, favorites page with empty state", () => {
  const js = read("public/js/script.js");
  assert.match(js, /dp-favorites/);
  assert.match(js, /favButton/);
  assert.match(js, /initFavoritesPage/);
  assert.match(js, /beforeinstallprompt/);
  assert.match(js, /serviceWorker.*register\("sw\.js", \{ updateViaCache: "none" \}\)/s);
  const section = read("views/partials/section.ejs");
  assert.match(section, /data-entry-id/);
  const favorites = read("docs/favorites.html");
  assert.match(favorites, /favEmpty/);
  assert.match(favorites, /favSearch/);
  assert.match(read("docs/index.html"), /manifest\.webmanifest/);
  assert.match(read("docs/index.html"), /favorites\.html/);
  assert.ok(existsSync(path.join(root, "docs/offline.html")));
});

test("search data carries ids for favorites", () => {
  const data = read("public/js/search-data.js");
  assert.match(data, /"id":"level-a-34"/);
  assert.match(data, /"id":"level-b1-39"/);
  assert.equal((data.match(/"id":/g) || []).length, 244);
});
