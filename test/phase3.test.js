import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { entries, entriesFor } from "../lib/site.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");
const DAY = 24 * 60 * 60 * 1000;

// Execute script.js + learn.js in a VM (same harness as phase2) so Anki
// export and activity statistics run for real, not pattern-matched.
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

test("content deepening: 538 entries, B2/C1 first, weak topics strengthened", () => {
  assert.equal(entries.length, 538);
  const expected = {
    "level-a": 70,
    "level-b1": 91,
    "level-b2": 107,
    "level-c1": 98,
    "level-c2": 32,
    konjunktiv: 5,
    nominalisierung: 7,
    exam: 7,
    med: 17,
    it: 39,
    eng: 31,
    law: 16,
    pol: 13,
    danger: 5,
  };
  for (const [slug, count] of Object.entries(expected)) {
    assert.equal(entriesFor(slug).length, count, slug);
  }
  // No verb+preposition duplicates beyond the pre-existing deliberate ones
  // (beharren/verzichten across B2/C2, Achtung contrasts repeating a level
  // entry, vergleichen as noun-topic vs exam entry without preposition).
  const groups = new Map();
  for (const e of entries) {
    const key = `${e.verb}|${e.preposition}`;
    groups.set(key, [...(groups.get(key) || []), e.id]);
  }
  const allowed = new Set([
    "beharren|auf",
    "verzichten|auf",
    "bestehen|aus",
    "schreiben|an",
    "sich freuen|auf",
    "sich bewerben|um",
    "versorgen|mit", // Medizin + Ingenieur
  ]);
  for (const [key, ids] of groups) {
    if (ids.length > 1) assert.ok(allowed.has(key), `duplicate ${key}: ${ids}`);
  }
});

test("principal parts: complete for every entry, spot-checked irregulars", () => {
  for (const e of entries) {
    const pp = e.principalParts;
    assert.ok(pp, `${e.id} missing principalParts`);
    assert.ok(pp.praeteritum && pp.partizipII, `${e.id} empty principal part`);
    assert.ok(["haben", "sein"].includes(pp.auxiliary), `${e.id} auxiliary`);
  }
  const byVerb = (verb) => entries.find((e) => e.verb === verb).principalParts;
  assert.deepEqual(byVerb("gehen"), { praeteritum: "ging", partizipII: "gegangen", auxiliary: "sein" });
  assert.deepEqual(byVerb("sich freuen"), {
    praeteritum: "freute sich",
    partizipII: "sich gefreut",
    auxiliary: "haben",
  });
  assert.deepEqual(byVerb("herunterladen"), {
    praeteritum: "lud herunter",
    partizipII: "heruntergeladen",
    auxiliary: "haben",
  });
  assert.deepEqual(byVerb("antworten"), { praeteritum: "antwortete", partizipII: "geantwortet", auxiliary: "haben" });
  assert.deepEqual(byVerb("übereinstimmen"), {
    praeteritum: "stimmte überein",
    partizipII: "übereingestimmt",
    auxiliary: "haben",
  });
  assert.deepEqual(byVerb("Stellung nehmen"), {
    praeteritum: "nahm Stellung",
    partizipII: "Stellung genommen",
    auxiliary: "haben",
  });
  assert.deepEqual(byVerb("sich vorbereiten"), {
    praeteritum: "bereitete sich vor",
    partizipII: "sich vorbereitet",
    auxiliary: "haben",
  });
});

test("search finds principal parts and shows them", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  assert.equal(data.length, 538);
  assert.ok(
    data.every((e) => e.principalParts),
    "search data carries principalParts",
  );
  const verbs = (q) => context.searchEntries(data, q).map((e) => e.verb);
  assert.ok(verbs("ging").includes("gehen"), "ging -> gehen");
  assert.ok(verbs("gegangen").includes("gehen"), "gegangen -> gehen");
  assert.ok(verbs("bewarb").includes("sich bewerben"), "bewarb -> sich bewerben");
  const gehen = data.find((e) => e.verb === "gehen");
  assert.equal(context.formatPrincipalParts(gehen), "ging · ist gegangen");
  // Built level page renders principal parts in the verb cell.
  assert.match(read("docs/level-b2.html"), /principal-parts/);
  assert.match(read("docs/level-b2.html"), /setzte sich auseinander · hat sich auseinandergesetzt/);
});

test("anki export: importable TSV, 3 fields, escaped, tagged", () => {
  const { context } = loadClient();
  const data = context.window.SEARCH_DATA;
  const tsv = context.buildAnkiTsv(data);
  const lines = tsv.trimEnd().split("\n");
  assert.deepEqual(lines.slice(0, 3), ["#separator:tab", "#html:false", "#tags column:3"]);
  assert.equal(lines.length, 3 + 538, "one card per entry");
  for (const line of lines.slice(3)) {
    assert.equal(line.split("\t").length, 3, `3 fields: ${line.slice(0, 60)}`);
    assert.doesNotMatch(line, /\r/);
  }
  const freuen = lines.find((l) => l.startsWith("sich freuen auf Akkusativ\t"));
  assert.ok(freuen, "front = verb + preposition + case");
  assert.match(freuen, /Stammformen: freute sich · hat sich gefreut/);
  assert.match(freuen, /Beispiel: /);
  assert.match(freuen, /\tDeutschPortal ar B1$/);
  // Tabs/newlines inside content can never break the column structure.
  const dirty = context.buildAnkiTsv([
    {
      verb: "testen",
      preposition: "mit",
      case: "Dativ",
      meaning: "معنى\tمع\nسطر",
      example: "Beispiel\t1\n2",
      level: "B2",
      topic: "",
      principalParts: { praeteritum: "testete", partizipII: "getestet", auxiliary: "haben" },
    },
  ]);
  assert.equal(dirty.trimEnd().split("\n").length, 4);
  assert.equal(dirty.trimEnd().split("\n")[3].split("\t").length, 3);
  // Empty favourites export is a no-op with a message, not a crash.
  assert.equal(context.buildAnkiTsv([]).trimEnd().split("\n").length, 3);
});

test("learning stats: weekly counts, accuracy, streak, corrupt storage, merge", () => {
  const { context, storage } = loadClient();
  const now = new Date("2026-12-17T10:00:00").getTime();
  context.recordActivity({ reviews: 5 }, now);
  context.recordActivity({ quiz: 10, correct: 8 }, now);
  context.recordActivity({ reviews: 3, quiz: 10, correct: 5 }, now - DAY);
  context.recordActivity({ reviews: 2 }, now - 2 * DAY);
  context.recordActivity({ reviews: 9, quiz: 10, correct: 10 }, now - 10 * DAY);
  const stats = context.learningStats(context.loadActivity(), now);
  assert.equal(stats.reviews7, 10, "last 7 days only");
  assert.equal(stats.quiz7, 20);
  assert.equal(stats.correct7, 13);
  assert.equal(stats.accuracy7, 65);
  assert.equal(stats.activeDays7, 3);
  assert.equal(stats.streak, 3, "today + 2 previous days");
  // No activity today yet: streak still counts through yesterday.
  const tomorrow = context.learningStats(context.loadActivity(), now + DAY);
  assert.equal(tomorrow.streak, 3);
  assert.equal(context.learningStats({ days: {} }, now).accuracy7, null);
  // Corrupt / invalid storage is sanitised, correct never exceeds quiz.
  storage.set("dp-activity", "{broken");
  assert.deepEqual({ ...context.loadActivity().days }, {});
  const clean = context.sanitizeActivity({
    days: {
      "2026-12-17": { reviews: -2, quiz: 4, correct: 9 },
      "not-a-date": { reviews: 5, quiz: 5, correct: 5 },
      "2026-12-16": "nope",
    },
  });
  assert.deepEqual({ ...clean.days["2026-12-17"] }, { reviews: 0, quiz: 4, correct: 4 });
  assert.equal(Object.keys(clean.days).length, 1);
  // Merge keeps the larger count per day: re-import never doubles.
  const merged = context.mergeActivity(
    { days: { "2026-12-17": { reviews: 5, quiz: 10, correct: 8 } } },
    { days: { "2026-12-17": { reviews: 5, quiz: 10, correct: 8 }, "2026-12-16": { reviews: 3, quiz: 0, correct: 0 } } },
  );
  assert.equal(merged.days["2026-12-17"].reviews, 5);
  assert.equal(merged.days["2026-12-16"].reviews, 3);
});

test("phase 3 pages: anki buttons, stats panel, datenschutz, readme counts", () => {
  const learn = read("docs/learn.html");
  assert.match(learn, /srsAnkiFavorites/);
  assert.match(learn, /srsAnkiAll/);
  assert.match(learn, /learningStats/);
  assert.match(read("docs/favorites.html"), /favAnki/);
  const datenschutz = read("docs/datenschutz.html");
  assert.match(datenschutz, /dp-activity/);
  assert.match(datenschutz, /Anki-Datei \(TSV\)/);
  assert.doesNotMatch(datenschutz, /Quiz-Antworten\s+werden nicht gespeichert/);
  assert.match(read("README.md"), /538 entries/);
  assert.match(read("public/js/learn.js"), /recordActivity\(\{ reviews: 1 \}\)/);
  assert.match(read("public/js/learn.js"), /recordActivity\(\{ quiz: 1/);
});
