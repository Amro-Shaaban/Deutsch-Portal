import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
    assert.match(src, /meaning\.dir = "rtl"/, js);
    assert.match(src, /example\.dir = "ltr"/, js);
  }
  const learn = read("public/js/learn.js");
  assert.match(learn, /button\.dir = question\.type === "meaning" \? "rtl" : "ltr"/);
});

test("footer wave can never overlap content above it", () => {
  const css = read("public/css/style.css");
  const wave = css.match(/\.footer-wave \{([^}]*)\}/)[1];
  const waveTop = Number(wave.match(/top: -(\d+)px/)[1]);
  const footer = css.match(/\.main-footer \{([^}]*)\}/)[1];
  const marginTop = Number(footer.match(/margin-top: (\d+)px/)[1]);
  assert.ok(
    marginTop > waveTop,
    `footer margin-top ${marginTop}px must clear the ${waveTop}px wave`,
  );
  assert.match(wave, /pointer-events: none;/);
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
