import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

// Same VM harness as phase2/3: dictation comparison, sentence shuffling and
// exam generation/grading execute for real, not pattern-matched.
function loadClient() {
  const storage = new Map();
  const context = {
    console,
    URLSearchParams,
    CustomEvent: class {},
    document: {
      addEventListener() {},
      dispatchEvent() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      getElementById: () => null,
      createElement: () => ({ style: {}, setAttribute() {}, append() {}, appendChild() {} }),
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
    setInterval,
    clearInterval,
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
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("dictation compare: case/punctuation ignored, umlauts count, alignment", () => {
  const { context } = loadClient();
  const exact = context.compareDictation(
    "Ich freue mich auf den Urlaub.",
    "ich freue mich auf den urlaub",
  );
  assert.equal(exact.exact, true, "case + final punctuation ignored");
  assert.equal(exact.percent, 100);

  const sharpS = context.compareDictation("Er weiß es.", "Er weiss es!");
  assert.equal(sharpS.exact, true, "ß/ss accepted");

  const umlaut = context.compareDictation("Sie ärgert sich.", "Sie argert sich");
  assert.equal(umlaut.exact, false, "missing umlaut is a real dictation error");
  assert.equal(umlaut.correct, 2);

  // One missing word must not cascade: the rest still aligns as correct.
  const missing = context.compareDictation(
    "Wir setzen uns mit dem Thema auseinander.",
    "Wir setzen uns dem Thema auseinander",
  );
  assert.equal(missing.correct, 6);
  assert.equal(missing.total, 7);
  assert.deepEqual(
    [...missing.parts.filter((p) => p.status === "missing").map((p) => p.word)],
    ["mit"],
  );

  const extra = context.compareDictation("Das hängt vom Wetter ab.", "Das hängt sehr vom Wetter ab");
  assert.equal(extra.correct, 5);
  assert.deepEqual(
    [...extra.parts.filter((p) => p.status === "extra").map((p) => p.word)],
    ["sehr"],
  );
  assert.equal(extra.exact, false);

  const empty = context.compareDictation("Ich warte auf dich.", "");
  assert.equal(empty.correct, 0);
  assert.equal(empty.percent, 0);
  assert.ok(empty.parts.every((p) => p.status === "missing"));
});

test("sentence building: shuffle is a permutation, never pre-solved, check+hints", () => {
  const { context } = loadClient();
  const sentence = "Im Kurs setzen wir uns mit dem Thema Klimawandel auseinander.";
  for (const seed of [1, 3, 7, 42, 99, 123]) {
    const mixed = context.shuffleSentence(sentence, seededRng(seed));
    assert.equal(mixed.length, 10);
    assert.deepEqual(
      [...mixed.map((t) => t.index)].sort((a, b) => a - b),
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      "every word exactly once",
    );
    assert.ok(mixed.some((t, i) => t.index !== i), "not handed back solved");
    assert.deepEqual(
      [...mixed.map((t) => t.word)].sort(),
      [...context.sentenceTokens(sentence)].sort(),
    );
  }
  // Duplicate words stay distinct tokens.
  const dup = context.shuffleSentence("Sie freut sich und er freut sich.", seededRng(5));
  assert.equal(new Set(dup.map((t) => t.index)).size, dup.length);

  const solved = context.checkSentenceOrder(
    context.sentenceTokens(sentence), sentence,
  );
  assert.equal(solved.exact, true);
  assert.equal(solved.hintIndex, -1);

  const partial = context.checkSentenceOrder(["Im", "Kurs", "wir"], sentence);
  assert.equal(partial.exact, false);
  assert.equal(partial.correctPositions, 2);
  assert.equal(partial.hintIndex, 2);
  assert.equal(partial.hintWord, "setzen", "hint names the next correct word");

  const empty = context.checkSentenceOrder([], sentence);
  assert.equal(empty.hintIndex, 0);
  assert.equal(empty.hintWord, "Im");
});

test("practice rounds: scope/favorites filters, example sentences only", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  const c1 = context.makePracticeRound(data, { scope: "C1", count: 5, rng: seededRng(2) });
  assert.equal(c1.length, 5);
  assert.ok(c1.every((e) => e.level === "C1" && context.sentenceTokens(e.example).length >= 3));
  assert.equal(new Set(c1.map((e) => e.id)).size, 5, "no repeated entry");

  const favs = [data[0].id, data[10].id];
  const favRound = context.makePracticeRound(data, {
    scope: "favorites", favorites: favs, count: 5, rng: seededRng(2),
  });
  assert.ok(favRound.length <= 2 && favRound.every((e) => favs.includes(e.id)));
  assert.equal(
    context.makePracticeRound(data, { scope: "favorites", favorites: [], rng: seededRng(2) }).length,
    0,
    "no favourites -> empty round, no crash",
  );
});

test("mock exam: 20 stratified mixed questions, grading, honest estimate", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  const byId = new Map(data.map((e) => [e.id, e]));

  for (const seed of [1, 7, 42]) {
    const exam = context.makeExam(data, { count: 20, rng: seededRng(seed) });
    assert.equal(exam.length, 20);
    assert.equal(new Set(exam.map((q) => q.entryId)).size, 20, "unique entries");
    for (const q of exam) {
      assert.ok(q.options.includes(q.answer));
      assert.equal(new Set(q.options.map((o) => context.normalizeText(o))).size, q.options.length);
      assert.equal(q.level, byId.get(q.entryId).level || "Fachsprache");
    }
    const levels = {};
    for (const q of exam) levels[q.level] = (levels[q.level] || 0) + 1;
    assert.equal(levels["A1/A2"], 3);
    assert.equal(levels.B1, 4);
    assert.equal(levels.B2, 5);
    assert.equal(levels.C1, 5);
    assert.equal(levels.C2, 2);
    assert.equal(levels.Fachsprache, 1);
    const types = new Set(exam.map((q) => q.type));
    assert.ok(types.size >= 2, "mixed question types");
  }

  const exam = context.makeExam(data, { count: 20, rng: seededRng(9) });
  const perfect = context.gradeExam(exam, exam.map((q) => q.answer));
  assert.equal(perfect.score, 20);
  assert.equal(perfect.percent, 100);
  assert.equal(perfect.estimate, "C1-Training");
  assert.equal(perfect.mistakes.length, 0);

  const blank = context.gradeExam(exam, new Array(20).fill(""));
  assert.equal(blank.score, 0);
  assert.equal(blank.estimate, "A2/B1-Training");
  assert.equal(blank.mistakes.length, 20, "skipped/time-up answers are mistakes");

  const half = context.gradeExam(
    exam,
    exam.map((q, i) => (i < 10 ? q.answer : "falsch")),
  );
  assert.equal(half.percent, 50);
  assert.equal(half.estimate, "B1-Training");
  const levelTotal = Object.values(half.byLevel).reduce((sum, r) => sum + r.total, 0);
  assert.equal(levelTotal, 20, "per-level breakdown covers the exam");
});

test("exam best: local storage, only improves, corrupt data, merge", () => {
  const { context, storage } = loadClient();
  assert.equal(context.loadExamBest(), null);
  const first = context.recordExamBest(
    { score: 14, total: 20, percent: 70, estimate: "B2-Training" }, 1000,
  );
  assert.equal(first.percent, 70);
  const worse = context.recordExamBest(
    { score: 10, total: 20, percent: 50, estimate: "B1-Training" }, 2000,
  );
  assert.equal(worse.percent, 70, "worse result never overwrites the best");
  const better = context.recordExamBest(
    { score: 18, total: 20, percent: 90, estimate: "C1-Training" }, 3000,
  );
  assert.equal(better.percent, 90);
  assert.equal(context.loadExamBest().score, 18);

  storage.set("dp-exam-best", "{broken");
  assert.equal(context.loadExamBest(), null, "corrupt storage -> no best, no crash");
  assert.equal(context.sanitizeExamBest({ score: 25, total: 20 }), null);
  assert.equal(context.sanitizeExamBest({ score: -1, total: 20 }), null);
  assert.equal(context.sanitizeExamBest("nope"), null);

  const merged = context.mergeExamBest(
    { score: 12, total: 20, estimate: "B2-Training", date: 1 },
    { score: 16, total: 20, estimate: "B2/C1-Training", date: 2 },
  );
  assert.equal(merged.percent, 80, "import keeps the better result");
  assert.equal(context.mergeExamBest(null, null), null);
});

test("practice pages: built, noindex, offline-precached, nav + datenschutz", () => {
  for (const page of ["diktat", "satzbau", "pruefung"]) {
    const html = read(`docs/${page}.html`);
    assert.match(html, /name="robots" content="noindex"/, page);
    assert.match(html, /js\/learn\.js/, page);
    assert.match(html, /js\/search-data\.js/, page);
    assert.doesNotMatch(html, /href="\/(diktat|satzbau|pruefung|learn|quiz)"/, `${page} relative links`);
    assert.match(read("docs/index.html"), new RegExp(`href="${page}\\.html"`), `home card ${page}`);
    assert.match(read("docs/sw.js"), new RegExp(`"${page}\\.html"`), `SW precaches ${page}`);
    assert.match(read("docs/robots.txt"), new RegExp(`Disallow: /${page}\\.html`));
    assert.doesNotMatch(read("docs/sitemap.xml"), new RegExp(`${page}\\.html`));
  }
  assert.match(read("docs/diktat.html"), /diktatStart/);
  assert.match(read("docs/diktat.html"), /data-diktat-rate="0\.65"/, "slow replay");
  assert.match(read("docs/diktat.html"), /data-diktat-rate="1\.05"/, "fast replay");
  assert.match(read("docs/satzbau.html"), /satzbauStart/);
  assert.match(read("docs/satzbau.html"), /satzbauHintBtn/);
  assert.match(read("docs/pruefung.html"), /examStart/);
  assert.match(read("docs/pruefung.html"), /examTimer/);
  assert.match(read("docs/pruefung.html"), /kein Zertifikat/, "honest estimate wording");
  assert.match(read("docs/datenschutz.html"), /dp-exam-best/);
  assert.match(read("README.md"), /Mock exam/);
  const css = read("public/css/style.css");
  assert.match(css, /\.word-chip \{ min-height: 52px/);
  assert.match(css, /\.practice-input \{[^}]*font-size: 16px/, "no iOS zoom on dictation input");
});
