import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");
const LANGS = ["ar", "en", "tr", "uk"];

function loadClient() {
  const storage = new Map();
  const context = {
    console,
    URLSearchParams,
    CustomEvent: class {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
    document: {
      addEventListener() {},
      dispatchEvent() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      getElementById: () => null,
      createElement: () => ({ style: {}, setAttribute() {}, append() {}, appendChild() {} }),
      body: { appendChild() {} },
      documentElement: { dataset: {}, classList: { toggle() {}, contains: () => false } },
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
  vm.runInContext(read("public/js/learn.js"), context);
  return { context, storage };
}
function seededRng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("every entry has complete ar/en/tr/uk meanings, ar matches legacy", () => {
  const data = JSON.parse(read("data/verbs.json"));
  assert.equal(data.entries.length, 538);
  for (const e of data.entries) {
    assert.deepEqual(Object.keys(e.meanings).sort(), [...LANGS].sort(), e.id);
    for (const lang of LANGS) {
      assert.ok(typeof e.meanings[lang] === "string" && e.meanings[lang].trim().length >= 2, `${e.id} ${lang}`);
    }
    assert.equal(e.meanings.ar, e.meaningAr, e.id);
  }
});

test("language choice persists and meaningOf follows it", () => {
  const { context, storage } = loadClient();
  assert.equal(context.getLang(), "ar");
  storage.set("dp-lang", "tr");
  assert.equal(context.getLang(), "tr");
  storage.set("dp-lang", "xx");
  assert.equal(context.getLang(), "ar");
  const entry = context.window.SEARCH_DATA[0];
  assert.equal(context.meaningOf(entry, "en"), entry.meanings.en);
  assert.equal(context.langDir("ar"), "rtl");
  assert.equal(context.langDir("uk"), "ltr");
});

test("search finds entries by meaning in every language", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  assert.ok(context.searchEntries(data, "apologize").some((e) => e.verb.includes("entschuldigen")));
  assert.ok(context.searchEntries(data, "özür").some((e) => e.verb.includes("entschuldigen")));
  assert.ok(context.searchEntries(data, "вибачатися").some((e) => e.verb.includes("entschuldigen")));
  assert.ok(context.searchEntries(data, "يعتذر").some((e) => e.verb.includes("entschuldigen")));
});

test("quiz and exam meaning questions use the chosen language, options unique", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  for (const lang of LANGS) {
    const quiz = context.makeQuiz(data, { type: "meaning", count: 10, rng: seededRng(7), lang });
    assert.equal(quiz.length, 10, lang);
    for (const q of quiz) {
      const entry = data.find((e) => e.id === q.entryId);
      assert.equal(q.answer, entry.meanings[lang], `${lang} ${q.entryId}`);
      assert.equal(new Set(q.options.map((o) => context.normalizeText(o))).size, q.options.length);
    }
    const exam = context.makeExam(data, { rng: seededRng(11), lang });
    assert.equal(exam.length, 20, lang);
    for (const q of exam.filter((x) => x.type === "meaning")) {
      assert.equal(q.answer, data.find((e) => e.id === q.entryId).meanings[lang]);
    }
  }
});

test("Anki export uses the chosen language", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA.slice(0, 5);
  for (const lang of LANGS) {
    const tsv = context.buildAnkiTsv(data, lang);
    assert.ok(tsv.includes(data[0].meanings[lang]), lang);
    assert.ok(tsv.includes(`DeutschPortal ${lang}`), lang);
  }
});

test("built pages carry the language switcher and versioned assets", () => {
  for (const page of ["index.html", "level-b1.html", "learn.html", "quiz.html", "pruefung.html"]) {
    const html = read(`docs/${page}`);
    assert.ok(html.includes('id="langSelect"'), page);
    for (const lang of LANGS) assert.ok(html.includes(`value="${lang}"`), `${page} ${lang}`);
    assert.match(html, /css\/style\.css\?v=[0-9a-f]{12}/, page);
  }
  const searchData = read("docs/js/search-data.js");
  assert.ok(searchData.includes('"meanings"'));
});
