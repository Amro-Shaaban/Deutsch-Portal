import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

test("BiDi: German examples are LTR-isolated, Arabic meanings RTL-isolated", () => {
  const css = read("public/css/style.css");
  // The screenshot bug: ".Mit Sonnencreme …" — the example inherited the
  // RTL direction of the Arabic meaning cell, flipping its final period.
  assert.match(css, /\.example \{[^}]*direction: ltr;[^}]*text-align: left;[^}]*unicode-bidi: isolate;/s);
  assert.match(css, /\.meaning-ar[^{]*\{[^}]*direction: rtl;[^}]*text-align: right;[^}]*unicode-bidi: isolate;/s);
  assert.match(css, /\.quiz-option\[lang="ar"\] \{ direction: rtl;/);

  const section = read("views/partials/section.ejs");
  assert.match(section, /class="meaning-ar" lang="ar" dir="rtl"/);
  assert.match(section, /class="example" lang="de" dir="ltr"/);
  assert.doesNotMatch(section, /class="meaning" lang="ar"/);
  assert.doesNotMatch(section, /class="example" lang="de">/);

  for (const js of ["public/js/script.js", "public/js/learn.js"]) {
    const src = read(js);
    assert.match(src, /meaning\.dir = langDir\(getLang\(\)\)/, js);
    assert.match(src, /example\.dir = "ltr"/, js);
  }
  const learn = read("public/js/learn.js");
  assert.match(learn, /button\.dir = question\.type === "meaning" \? langDir\(getLang\(\)\) : "ltr"/);
});

test("footer has no decorative wave that could overlap content", () => {
  assert.doesNotMatch(read("views/partials/footer.ejs"), /footer-wave/);
  assert.doesNotMatch(read("public/css/style.css"), /footer-wave/);
  for (const file of readdirSync(path.join(root, "docs")).filter((f) => f.endsWith(".html"))) {
    assert.doesNotMatch(read(`docs/${file}`), /footer-wave/, file);
  }
});

test("every built page links content-hash versioned css/js (no mixed versions)", () => {
  const hashOf = (rel) =>
    createHash("sha256")
      .update(readFileSync(path.join(root, "docs", rel)))
      .digest("hex")
      .slice(0, 12);
  const expected = {
    "css/style.css": hashOf("css/style.css"),
    "js/script.js": hashOf("js/script.js"),
    "js/learn.js": hashOf("js/learn.js"),
    "js/search-data.js": hashOf("js/search-data.js"),
  };
  for (const file of readdirSync(path.join(root, "docs")).filter((f) => f.endsWith(".html"))) {
    const html = read(`docs/${file}`);
    assert.match(html, new RegExp(`css/style\\.css\\?v=${expected["css/style.css"]}`), file);
    assert.doesNotMatch(html, /"(?:css|js)\/[^"]*\.(?:css|js)"/, `${file} has unversioned asset`);
    for (const [rel, version] of Object.entries(expected)) {
      if (html.includes(rel)) assert.ok(html.includes(`${rel}?v=${version}`), `${file} ${rel}`);
    }
  }
  const sw = read("docs/sw.js");
  for (const [rel, version] of Object.entries(expected)) {
    assert.ok(sw.includes(`${rel}?v=${version}`), `sw precaches ${rel}?v=${version}`);
  }
  assert.doesNotMatch(sw, /__[A-Z_]+VERSION__/);
});

test("service worker force-updates with one guarded reload", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /SKIP_WAITING/);
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /caches\.delete/);
  const script = read("public/js/script.js");
  assert.match(script, /updateViaCache: "none"/);
  assert.match(script, /registration\.update\(\)/);
  assert.match(script, /controllerchange/);
  assert.match(script, /dp-sw-reloaded/);
  assert.match(script, /hadController/);
});

test("mobile cards hide repeated labels and put actions in the header", () => {
  const css = read("public/css/style.css");
  assert.match(css, /\.data-table td::before \{ display: none; \}/);
  assert.match(css, /\.data-table td\.col-audio \{[^}]*position: absolute;[^}]*inset-inline-end: 12px;/s);
  assert.match(css, /\.data-table td\.verb \{ padding-inline-end: 104px;/);
});

test("verb card actions are one compact 44px row", () => {
  const css = read("public/css/style.css");
  assert.match(css, /\.card-actions \{ display: inline-flex; align-items: center; gap: 8px; \}/);
  assert.match(css, /\.card-actions \.speak-btn, \.card-actions \.fav-btn \{[^}]*width: 44px; height: 44px;/s);
  const script = read("public/js/script.js");
  assert.match(script, /actions\.className = "card-actions"/);
  assert.match(read("views/partials/section.ejs"), /<td class="col-audio"><\/td>/);
});

test("built level page carries direction isolation", () => {
  const html = read("docs/level-b1.html");
  assert.match(html, /class="meaning-ar" lang="ar" dir="rtl"/);
  assert.match(html, /class="example" lang="de" dir="ltr"/);
  assert.doesNotMatch(html, /class="example" lang="de">/);
});

test("hidden attribute wins over display styles (no duplicate install buttons)", () => {
  const css = read("public/css/style.css");
  assert.match(css, /\[hidden\] \{ display: none !important; \}/);
});

test("favorites search is a full-size 16px field, current chip is marked", () => {
  const css = read("public/css/style.css");
  assert.match(css, /#favSearch \{[^}]*min-height: 52px; font-size: 16px;/s);
  assert.match(css, /\.level-chips a\[aria-current="page"\]/);
  const b2 = read("docs/level-b2.html");
  assert.match(b2, /href="level-b2\.html" aria-current="page">B2</);
  assert.equal((b2.match(/aria-current="page"/g) || []).length, 1);
});
