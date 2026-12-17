import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { entries, detailPages, entriesFor } from "../lib/site.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

test("data/verbs.json is the complete structured content source", () => {
  const data = JSON.parse(read("data/verbs.json"));
  assert.equal(data.count, 244);
  assert.equal(entries.length, 244);
  const ids = new Set(entries.map((e) => e.id));
  assert.equal(ids.size, entries.length, "ids must be unique");
  for (const e of entries) {
    assert.ok(e.verb, e.id);
    assert.ok(e.level || e.topic, e.id);
    assert.equal(e.tags.length, 1, e.id);
    assert.ok(detailPages[e.tags[0]], `${e.id} tag must be a known page`);
  }
  // Every page renders exactly its entries; nothing lost in migration.
  const rendered = Object.keys(detailPages).reduce(
    (sum, slug) => sum + entriesFor(slug).length,
    0,
  );
  assert.equal(rendered, 244);
  const anfangen = entries.find((e) => e.verb === "anfangen");
  assert.deepEqual(
    [anfangen.preposition, anfangen.case, anfangen.level],
    ["mit", "Dativ", "A1/A2"],
  );
});

test("search index is generated from verbs.json with all entries", () => {
  const data = read("public/js/search-data.js");
  const index = JSON.parse(data.match(/window\.SEARCH_DATA = (\[.*\]);/s)[1]);
  assert.equal(index.length, entries.length);
});

test("SEO: unique titles, OG, canonical, sitemap, robots, favicon", () => {
  const pages = readdirSync(path.join(root, "docs")).filter((f) =>
    f.endsWith(".html"),
  );
  assert.equal(pages.length, 27); // + learn/quiz, + diktat/satzbau/pruefung
  const titles = new Set();
  for (const page of pages) {
    const html = read(`docs/${page}`);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title, page);
    assert.ok(!titles.has(title), `duplicate title: ${title}`);
    titles.add(title);
    assert.match(html, /property="og:title"/, page);
    assert.match(html, /property="og:description"/, page);
    assert.match(
      html,
      /rel="canonical" href="https:\/\/amro-shaaban\.github\.io\/Deutsch-Portal\//,
      page,
    );
    assert.match(html, /name="description" content="[^"]{30,}"/, page);
  }
  const sitemap = read("docs/sitemap.xml");
  assert.equal((sitemap.match(/<url>/g) || []).length, 19);
  assert.match(read("docs/robots.txt"), /Sitemap: https:\/\/amro-shaaban\.github\.io/);
  assert.ok(existsSync(path.join(root, "docs/favicon.svg")));
  assert.ok(existsSync(path.join(root, "public/favicon.svg")));
});

test("no external resource requests in generated pages (DSGVO)", () => {
  for (const page of readdirSync(path.join(root, "docs")).filter((f) =>
    f.endsWith(".html"),
  )) {
    const html = read(`docs/${page}`);
    assert.doesNotMatch(html, /cdnjs|googleapis|gstatic|font-awesome/i, page);
    for (const m of html.matchAll(/<(?:link|script|img)[^>]+(?:href|src)="(https?:\/\/[^"]+)"/g)) {
      assert.match(m[1], /amro-shaaban\.github\.io/, `${page}: ${m[1]}`);
    }
  }
  assert.doesNotMatch(read("public/css/style.css"), /@import|url\(https?:/);
});

test("legal pages exist and are linked from the footer", () => {
  for (const page of ["impressum", "datenschutz"]) {
    assert.ok(existsSync(path.join(root, `docs/${page}.html`)), page);
  }
  assert.match(read("docs/index.html"), /href="impressum\.html"/);
  assert.match(read("docs/index.html"), /href="datenschutz\.html"/);
  assert.match(read("docs/datenschutz.html"), /keine Cookies/);
});
