import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");
const DAY = 24 * 60 * 60 * 1000;

// Execute script.js + learn.js in a VM with a minimal DOM stub, like the
// review-fixes suite: scheduling/quiz logic runs for real, not pattern-matched.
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

// Deterministic RNG (mulberry32) so quiz generation is reproducible.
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

test("SRS schedule: SM-2 growth, again relearn, ease bounds", () => {
  const { context } = loadClient();
  const now = 1_700_000_000_000;
  let card = context.scheduleCard(null, 2, now); // good, new
  assert.equal(card.interval, 1);
  assert.equal(card.due, now + DAY);
  card = context.scheduleCard(card, 2, now + DAY);
  assert.equal(card.interval, 6, "second good -> 6 days");
  card = context.scheduleCard(card, 2, now + 7 * DAY);
  assert.equal(card.interval, 15, "then interval * ease (6*2.5)");
  assert.equal(card.reps, 3);

  const again = context.scheduleCard(card, 0, now);
  assert.equal(again.reps, 0);
  assert.equal(again.lapses, 1);
  assert.equal(again.due, now + 10 * 60 * 1000, "again relearns in 10 minutes");
  assert.ok(again.ease < card.ease, "again lowers ease");

  const hard = context.scheduleCard({ ease: 2.5, interval: 10, reps: 3, lapses: 0 }, 1, now);
  assert.equal(hard.interval, 12, "hard grows x1.2");
  const easy = context.scheduleCard(null, 3, now);
  assert.equal(easy.interval, 4, "easy new card jumps to 4 days");
  assert.ok(easy.ease > 2.5);

  let floor = { ease: 1.35, interval: 5, reps: 2, lapses: 0 };
  for (let i = 0; i < 5; i++) floor = context.scheduleCard(floor, 0, now);
  assert.equal(floor.ease, 1.3, "ease never below 1.3");
});

test("SRS progress: corrupt storage, dead ids, merge keeps newest", () => {
  const { context, storage } = loadClient();
  const id = context.window.SEARCH_DATA[0].id;
  storage.set("dp-srs", "{broken");
  assert.deepEqual({ ...context.loadProgress() }, {});
  storage.set(
    "dp-srs",
    JSON.stringify({
      [id]: { ease: 9, interval: -3, reps: 2.7, due: 5, last: 4 },
      "gone-1": { ease: 2.5, interval: 1, reps: 1, due: 1, last: 1 },
      bad: "nope",
    }),
  );
  const loaded = context.loadProgress();
  assert.deepEqual(Object.keys(loaded), [id], "dead/invalid cards pruned");
  assert.equal(loaded[id].ease, 2.8, "ease clamped");
  assert.equal(loaded[id].interval, 0);
  assert.equal(loaded[id].reps, 2);

  const merged = context.mergeProgress(
    { a: { last: 100, reps: 5 }, b: { last: 100, reps: 1 } },
    { a: { last: 50, reps: 9 }, b: { last: 200, reps: 2 }, c: { last: 1, reps: 1 } },
  );
  assert.equal(merged.a.reps, 5, "older import does not overwrite");
  assert.equal(merged.b.reps, 2, "newer import wins");
  assert.ok(merged.c, "new card added");
});

test("SRS queue + stats: due first, favourites first among new, scope filter", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  const now = new Date("2026-12-17T10:00:00").getTime();
  const progress = {
    [data[5].id]: { ease: 2.5, interval: 1, reps: 1, lapses: 0, due: now - DAY, last: now - 2 * DAY },
    [data[6].id]: { ease: 2.5, interval: 6, reps: 2, lapses: 0, due: now + 3 * DAY, last: now },
    [data[7].id]: { ease: 2.5, interval: 1, reps: 1, lapses: 0, due: now + 2 * 60 * 60 * 1000, last: now },
  };
  const favorites = [data[9].id, data[5].id];
  const queue = context.buildQueue(data, progress, favorites, "all", now, 5);
  assert.equal(queue[0].id, data[5].id, "overdue card first");
  assert.ok(!queue.some((e) => e.id === data[6].id), "future card not queued");
  assert.ok(!queue.some((e) => e.id === data[7].id), "due later today waits for its time");
  assert.equal(queue[1].id, data[9].id, "favourite new card before other new cards");

  const stats = context.srsStats(data, progress, favorites, "all", now);
  assert.equal(stats.dueToday, 2, "overdue + later today count as due today");
  assert.equal(stats.dueNow, 1);
  assert.equal(stats.learned, 3);
  assert.equal(stats.total, 244);

  const favQueue = context.buildQueue(data, progress, favorites, "favorites", now);
  assert.deepEqual([...favQueue.map((e) => e.id)], [data[5].id, data[9].id]);
  const b1 = context.srsStats(data, progress, favorites, "B1", now);
  assert.equal(b1.total, 39);
});

test("quiz generation: unique options, answer included, level/type filters", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  const byId = new Map(data.map((e) => [e.id, e]));

  for (const seed of [1, 7, 42, 99]) {
    const quiz = context.makeQuiz(data, { scope: "all", type: "mixed", count: 10, rng: seededRng(seed) });
    assert.equal(quiz.length, 10);
    assert.equal(new Set(quiz.map((q) => q.entryId)).size, 10, "no repeated verb");
    for (const q of quiz) {
      const entry = byId.get(q.entryId);
      assert.ok(q.options.includes(q.answer), "answer among options");
      assert.equal(
        new Set(q.options.map((o) => context.normalizeText(o))).size,
        q.options.length,
        "options unique after normalisation",
      );
      if (q.type === "preposition") assert.equal(q.answer, entry.preposition);
      if (q.type === "case") {
        assert.equal(q.answer, entry.case);
        assert.deepEqual([...q.options].sort(), ["Akkusativ", "Dativ", "Genitiv"]);
      }
      if (q.type === "meaning") assert.equal(q.answer, entry.meaning);
    }
  }

  const b2Prep = context.makeQuiz(data, { scope: "B2", type: "preposition", count: 10, rng: seededRng(3) });
  assert.ok(b2Prep.length > 0 && b2Prep.every((q) => byId.get(q.entryId).level === "B2" && q.type === "preposition"));

  const favs = [data[0].id, data[1].id, data[2].id];
  const favQuiz = context.makeQuiz(data, {
    scope: "favorites",
    type: "meaning",
    count: 10,
    favorites: favs,
    rng: seededRng(5),
  });
  assert.equal(favQuiz.length, 3, "quiz capped by favourites pool");
  assert.ok(favQuiz.every((q) => favs.includes(q.entryId)));

  const empty = context.makeQuiz(data, { scope: "favorites", favorites: [], rng: seededRng(5) });
  assert.equal(empty.length, 0, "no favourites -> no questions, no crash");
});

test("phase 2 pages: built, noindex, offline-precached, nav + datenschutz", () => {
  for (const page of ["learn", "quiz"]) {
    const html = read(`docs/${page}.html`);
    assert.match(html, /name="robots" content="noindex"/, page);
    assert.match(html, /js\/learn\.js/, page);
    assert.match(html, /js\/search-data\.js/, page);
    assert.doesNotMatch(html, /href="\/(learn|quiz|favorites)"/, `${page} relative links`);
  }
  assert.match(read("docs/learn.html"), /srsStart/);
  assert.match(read("docs/learn.html"), /مستحق|SRS/);
  assert.match(read("docs/quiz.html"), /quizStart/);
  const sw = read("docs/sw.js");
  assert.match(sw, /"learn\.html", "quiz\.html"/);
  assert.match(sw, /"js\/learn\.js\?v=[a-f0-9]{12}"/);
  assert.doesNotMatch(read("docs/sitemap.xml"), /learn\.html|quiz\.html/);
  assert.match(read("docs/robots.txt"), /Disallow: \/learn\.html/);
  assert.match(read("docs/index.html"), /href="learn\.html"/);
  assert.match(read("docs/index.html"), /href="quiz\.html"/);
  assert.match(read("docs/datenschutz.html"), /dp-srs/);
  assert.match(read("docs/favorites.html"), /js\/learn\.js/, "favorites export includes progress");
  const css = read("public/css/style.css");
  assert.match(css, /\.grade-btn \{ min-height: 56px/);
  assert.match(css, /\.quiz-option \{ min-height: 56px/);
});
