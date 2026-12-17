import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

test("search index covers verbs from level/topic pages", () => {
  const data = read("public/js/search-data.js");
  const entries = JSON.parse(data.match(/window\.SEARCH_DATA = (\[.*\]);/s)[1]);
  assert.ok(entries.length > 100, `only ${entries.length} entries`);
  assert.ok(entries.some((e) => e.verb === "anfangen" && e.route === "/level-a"));
});

test("mobile CSS: hamburger, card tables, 44px targets, no fixed theme button", () => {
  const css = read("public/css/style.css");
  assert.match(css, /@media \(max-width: 768px\)/);
  assert.match(css, /@media \(max-width: 640px\)/);
  assert.match(css, /\.menu-btn \{ display: inline-flex; \}/);
  assert.match(css, /min-height: 48px/);
  assert.match(css, /overflow-x: hidden/);
  assert.match(css, /\.theme-btn, \.menu-btn \{\s*\n\s*position: static/);
});

test("navbar has hamburger + theme toggle, pages load search data", () => {
  const nav = read("views/partials/navbar.ejs");
  assert.match(nav, /id="menuToggle"/);
  assert.match(nav, /id="themeToggle"/);
  assert.match(nav, /aria-expanded="false"/);
  for (const page of ["index", "about", "contact", "details", "404"]) {
    assert.match(read(`views/${page}.ejs`), /search-data\.js/, page);
  }
});

test("static export exists with relative links only", () => {
  for (const page of ["index", "about", "contact", "level-a", "med", "404"]) {
    const file = `docs/${page}.html`;
    assert.ok(existsSync(path.join(root, file)), file);
    const html = read(file);
    assert.doesNotMatch(html, /(href|src|action)="\//, `${file} has absolute link`);
  }
  assert.match(read("docs/contact.html"), /data-static-contact="1"/);
  assert.ok(existsSync(path.join(root, "docs/js/search-data.js")));
  assert.ok(existsSync(path.join(root, "docs/css/style.css")));
});
