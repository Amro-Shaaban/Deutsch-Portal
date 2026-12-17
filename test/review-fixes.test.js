import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { entries, detailPages } from "../lib/site.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

// Load the browser script in a VM with a minimal DOM stub so the pure
// search/favorites logic is executed for real, not pattern-matched.
function loadClient() {
  const storage = new Map();
  const context = {
    console,
    URLSearchParams,
    CustomEvent: class {},
    document: {
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      getElementById: () => null,
      createElement: () => ({ style: {}, setAttribute() {}, append() {} }),
      body: { appendChild() {} },
      documentElement: { classList: { toggle() {}, contains: () => false } },
    },
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v)),
    },
    navigator: {},
    location: { pathname: "/", search: "" },
    matchMedia: () => ({ matches: false }),
    setTimeout,
    clearTimeout,
  };
  context.window = context;
  context.window.SEARCH_DATA = JSON.parse(
    read("public/js/search-data.js").match(/window\.SEARCH_DATA = (\[.*\]);/s)[1],
  );
  vm.createContext(context);
  vm.runInContext(read("public/js/script.js"), context);
  return { context, storage };
}

test("data schema: every entry complete for its kind, no empty cards", () => {
  const cases = new Set(["Dativ", "Akkusativ", "Genitiv"]);
  for (const e of entries) {
    assert.ok(e.id && e.verb && e.meaningAr && e.exampleDe, `${e.id} incomplete`);
    assert.equal(e.tags.length, 1, e.id);
    const kind = detailPages[e.tags[0]].kind;
    if (kind === "verb" || kind === "contrast") {
      assert.ok(cases.has(e.case), `${e.id} case`);
      assert.ok(e.preposition || e.transitive, `${e.id} preposition`);
    }
    if (kind === "form") assert.ok(e.form, e.id);
    if (kind === "noun") assert.ok(e.noun, e.id);
    if (kind === "contrast") assert.ok(e.contrastVerb, e.id);
    assert.doesNotMatch(e.preposition || "", /^(zur|zum|im|am|vom|beim)$/, `${e.id} contracted preposition`);
  }
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  assert.match(byId["level-c1-04"].exampleDe, /basiert auf/);
  assert.equal(byId["law-06"].preposition, "zu");
  assert.equal(byId["level-b2-15"].preposition, "unter");
  assert.equal(byId["med-03"].preposition, "an");
  assert.ok(entries.filter((e) => e.tags[0] === "level-c2").length >= 9, "C2 expanded");
});

test("claims match data: no ultimative/Gemeinschaft marketing", () => {
  for (const f of ["views/partials/hero.ejs", "views/partials/footer.ejs", "views/about.ejs", "lib/site.js"]) {
    assert.doesNotMatch(read(f), /ultimative|Gemeinschaft|umfassende Ressource/i, f);
  }
});

test("mobile menu text is not hidden by CSS", () => {
  const css = read("public/css/style.css");
  assert.doesNotMatch(css, /\.nav-links span\s*\{\s*display:\s*none/);
});

test("search behaviour: umlaut-free, Arabic hamza, preposition, case, ranking", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  const verbs = (q) => context.searchEntries(data, q).map((e) => e.verb);
  assert.ok(verbs("argern").includes("sich ärgern"), "argern -> sich ärgern");
  assert.ok(verbs("يبدا").length > 0, "يبدا finds يبدأ entries");
  assert.ok(context.searchEntries(data, "mit").length > 0, "preposition search");
  assert.ok(context.searchEntries(data, "dativ").every((e) => e.case === "Dativ"));
  const sorgen = context.searchEntries(data, "sorgen");
  assert.ok(
    sorgen[0].verb.startsWith("sorgen") || sorgen[0].verb === "sich sorgen",
    `sorgen ranks first, got ${sorgen[0]?.verb}`,
  );
  assert.equal(context.normalizeText("Für"), "fur");
  assert.equal(context.normalizeText("يبدأ"), context.normalizeText("يبدا"));
});

test("favorites prune dead ids and survive corrupt storage", () => {
  const { context, storage } = loadClient();
  const validId = context.window.SEARCH_DATA[0].id;
  storage.set("dp-favorites", JSON.stringify([validId, "gone-123", validId]));
  assert.deepEqual([...context.loadFavorites()], [validId]);
  assert.deepEqual(JSON.parse(storage.get("dp-favorites")), [validId], "pruned persisted");
  storage.set("dp-favorites", "{broken json");
  assert.deepEqual([...context.loadFavorites()], []);
});

test("contact page warns publicly and collects no email", () => {
  const contact = read("docs/contact.html");
  assert.match(contact, /öffentliches GitHub-Issue/);
  assert.match(contact, /بلاغًا عامًا/);
  assert.doesNotMatch(contact, /type="email"|name="email"/);
  assert.doesNotMatch(read("public/js/script.js"), /elements\.email/);
});

test("contrast: case badges meet 4.5:1 against white text", () => {
  const css = read("public/css/style.css");
  const lum = (hex) => {
    const rgb = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  for (const name of ["--akk-color", "--dat-color"]) {
    const hex = css.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
    const ratio = 1.05 / (lum(hex) + 0.05);
    assert.ok(ratio >= 4.5, `${name} ${hex} ratio ${ratio.toFixed(2)}`);
  }
});

test("theme init inline, CSP meta, og image, noindex, reduced motion", () => {
  const home = read("docs/index.html");
  assert.match(home, /Content-Security-Policy/);
  assert.match(home, /localStorage\.getItem\('theme'\)/);
  assert.ok(
    home.indexOf("localStorage.getItem('theme')") < home.indexOf("css/style.css"),
    "theme init before CSS (no flash)",
  );
  assert.match(home, /property="og:image" content="https:[^"]*og-image\.png"/);
  assert.match(read("docs/favorites.html"), /name="robots" content="noindex"/);
  assert.doesNotMatch(read("docs/sitemap.xml"), /favorites\.html/);
  assert.match(read("public/css/style.css"), /prefers-reduced-motion/);
  assert.match(read("public/css/style.css"), /:focus-visible/);
});

test("iOS install help + favorites export/import in the UI", () => {
  assert.match(read("docs/index.html"), /iosInstallBtn/);
  assert.match(read("docs/index.html"), /Zum Home-Bildschirm/);
  const favorites = read("docs/favorites.html");
  assert.match(favorites, /favExport/);
  assert.match(favorites, /favImport/);
});
