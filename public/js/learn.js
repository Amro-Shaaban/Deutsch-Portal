// DeutschPortal: local spaced repetition (SRS), short quizzes, dictation,
// sentence building, a timed mock exam, Anki export and learning statistics.
// Everything runs on SEARCH_DATA (generated from data/verbs.json) and
// localStorage — no account, no network, works offline in the PWA.
// Loaded only on /learn, /quiz, /diktat, /satzbau, /pruefung and /favorites.

const SRS_KEY = "dp-srs";
const DAY_MS = 24 * 60 * 60 * 1000;

// Simplified SM-2 scheduling. A card is
// { ease, interval (days), reps, lapses, due (epoch ms), last (epoch ms) }.
// Grades: 0 = again (نسيت), 1 = hard (صعب), 2 = good (جيد), 3 = easy (سهل).
// "again" relearns in 10 minutes; good grows 1d -> 6d -> interval*ease;
// hard grows slowly (x1.2) and lowers ease; easy jumps ahead and raises it.
function scheduleCard(card, grade, now = Date.now()) {
  const prev = card && typeof card === "object" ? card : {};
  let ease = Number.isFinite(prev.ease) ? prev.ease : 2.5;
  let interval = Number.isFinite(prev.interval) ? prev.interval : 0;
  let reps = Number.isInteger(prev.reps) ? prev.reps : 0;
  let lapses = Number.isInteger(prev.lapses) ? prev.lapses : 0;

  if (grade === 0) {
    lapses += reps > 0 ? 1 : 0;
    reps = 0;
    interval = 0;
    ease -= 0.2;
    return finish(ease, interval, reps, lapses, now + 10 * 60 * 1000, now);
  }
  if (grade === 1) {
    interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    ease -= 0.15;
  } else if (grade === 3) {
    interval = reps === 0 ? 4 : Math.max(4, Math.round(interval * ease * 1.3));
    ease += 0.15;
  } else {
    interval = reps === 0 ? 1 : reps === 1 ? 6 : Math.max(1, Math.round(interval * ease));
  }
  reps += 1;
  return finish(ease, interval, reps, lapses, now + interval * DAY_MS, now);

  function finish(e, i, r, l, due, last) {
    return {
      ease: Math.min(2.8, Math.max(1.3, Math.round(e * 100) / 100)),
      interval: i,
      reps: r,
      lapses: l,
      due,
      last,
    };
  }
}

function sanitizeProgress(raw, known) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [id, card] of Object.entries(raw)) {
    if (known && !known.has(id)) continue;
    if (!card || typeof card !== "object") continue;
    const num = (v, d) => (Number.isFinite(v) ? v : d);
    out[id] = {
      ease: Math.min(2.8, Math.max(1.3, num(card.ease, 2.5))),
      interval: Math.max(0, num(card.interval, 0)),
      reps: Math.max(0, Math.trunc(num(card.reps, 0))),
      lapses: Math.max(0, Math.trunc(num(card.lapses, 0))),
      due: num(card.due, 0),
      last: num(card.last, 0),
    };
  }
  return out;
}

function loadProgress() {
  try {
    return sanitizeProgress(JSON.parse(localStorage.getItem(SRS_KEY) || "{}"), knownIds());
  } catch {
    return {};
  }
}
function saveProgress(progress) {
  try {
    localStorage.setItem(SRS_KEY, JSON.stringify(progress));
  } catch {
    /* storage unavailable */
  }
}
// Merge imported progress: per card the more recently reviewed one wins.
function mergeProgress(current, imported) {
  const merged = { ...current };
  for (const [id, card] of Object.entries(imported)) {
    if (!merged[id] || (card.last || 0) >= (merged[id].last || 0)) merged[id] = card;
  }
  return merged;
}

// === Learning activity (local counts only) ===============================
// dp-activity stores per-day COUNTS {reviews, quiz, correct} — never quiz
// answers or card contents. It powers the weekly progress, quiz accuracy
// and day streak on the learn page and is included in the JSON export.
const ACTIVITY_KEY = "dp-activity";

function activityDayKey(now) {
  const d = new Date(now);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function dayKeyToTime(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime(); // noon: DST-safe day steps
}
function sanitizeActivity(raw) {
  const days = {};
  const src = raw && typeof raw === "object" && raw.days && typeof raw.days === "object" ? raw.days : {};
  for (const [key, value] of Object.entries(src)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !value || typeof value !== "object") continue;
    const count = (v) => Math.max(0, Math.trunc(Number.isFinite(v) ? v : 0));
    days[key] = {
      reviews: count(value.reviews),
      quiz: count(value.quiz),
      correct: Math.min(count(value.correct), count(value.quiz)),
    };
  }
  return { days };
}
function loadActivity() {
  try {
    return sanitizeActivity(JSON.parse(localStorage.getItem(ACTIVITY_KEY) || "{}"));
  } catch {
    return { days: {} };
  }
}
function saveActivity(activity) {
  try {
    const clean = sanitizeActivity(activity);
    const keys = Object.keys(clean.days).sort();
    for (const key of keys.slice(0, Math.max(0, keys.length - 400))) delete clean.days[key];
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(clean));
  } catch {
    /* storage unavailable */
  }
}
function recordActivity({ reviews = 0, quiz = 0, correct = 0 } = {}, now = Date.now()) {
  const activity = loadActivity();
  const key = activityDayKey(now);
  const day = activity.days[key] || { reviews: 0, quiz: 0, correct: 0 };
  day.reviews += reviews;
  day.quiz += quiz;
  day.correct += correct;
  activity.days[key] = day;
  saveActivity(activity);
  return activity;
}
// Merge imported activity: per day the larger count wins, so importing the
// same backup twice never doubles the statistics.
function mergeActivity(current, imported) {
  const merged = sanitizeActivity(current);
  for (const [key, day] of Object.entries(sanitizeActivity(imported).days)) {
    const existing = merged.days[key] || { reviews: 0, quiz: 0, correct: 0 };
    merged.days[key] = {
      reviews: Math.max(existing.reviews, day.reviews),
      quiz: Math.max(existing.quiz, day.quiz),
      correct: Math.max(existing.correct, day.correct),
    };
  }
  return merged;
}
function learningStats(activity, now = Date.now()) {
  const { days } = sanitizeActivity(activity);
  const today = activityDayKey(now);
  const todayTime = dayKeyToTime(today);
  let reviews7 = 0,
    quiz7 = 0,
    correct7 = 0,
    activeDays7 = 0;
  for (let i = 0; i < 7; i++) {
    const day = days[activityDayKey(todayTime - i * DAY_MS)];
    if (!day) continue;
    reviews7 += day.reviews;
    quiz7 += day.quiz;
    correct7 += day.correct;
    if (day.reviews + day.quiz > 0) activeDays7 += 1;
  }
  const isActive = (time) => {
    const day = days[activityDayKey(time)];
    return Boolean(day && day.reviews + day.quiz > 0);
  };
  let streak = 0;
  let cursor = isActive(todayTime) ? todayTime : todayTime - DAY_MS;
  while (isActive(cursor)) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return {
    reviews7,
    quiz7,
    correct7,
    activeDays7,
    streak,
    accuracy7: quiz7 ? Math.round((correct7 / quiz7) * 100) : null,
  };
}

// === Anki export (TSV, importable via Anki "Import File") ================
function ankiField(value) {
  return String(value || "")
    .replace(/[\t\r\n]+/g, " ")
    .trim();
}
function buildAnkiTsv(list, lang = getLang()) {
  const lines = ["#separator:tab", "#html:false", "#tags column:3"];
  for (const entry of list) {
    const front = entryPhrase(entry);
    const back = [
      meaningOf(entry, lang),
      formatPrincipalParts(entry) ? `Stammformen: ${formatPrincipalParts(entry)}` : "",
      entry.example ? `Beispiel: ${entry.example}` : "",
      [entry.level, entry.topic].filter(Boolean).join(" · "),
    ]
      .filter(Boolean)
      .join(" | ");
    const tag = (entry.level || (entry.topic ? `Fachsprache ${entry.topic}` : "")).replace(/[^\p{L}\p{N}_-]+/gu, "_");
    lines.push([ankiField(front), ankiField(back), ankiField(`DeutschPortal ${lang} ${tag}`.trim())].join("\t"));
  }
  return lines.join("\n") + "\n";
}
function downloadAnki(list, filename) {
  if (!list.length) {
    announce("Keine Einträge für den Anki-Export. · لا توجد مدخلات للتصدير.");
    return;
  }
  const blob = new Blob(["\uFEFF" + buildAnkiTsv(list)], { type: "text/tab-separated-values;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  announce(`Anki-Export: ${list.length} Karten. · تم تصدير ${list.length} بطاقة Anki.`);
}
function initAnkiButtons() {
  const data = learnData();
  const favoritesOnly = () => {
    const fav = new Set(loadFavorites());
    return data.filter((e) => fav.has(e.id));
  };
  document
    .getElementById("srsAnkiFavorites")
    ?.addEventListener("click", () => downloadAnki(favoritesOnly(), "deutschportal-anki-favoriten.tsv"));
  document
    .getElementById("srsAnkiAll")
    ?.addEventListener("click", () => downloadAnki(data, "deutschportal-anki-alle.tsv"));
  document
    .getElementById("favAnki")
    ?.addEventListener("click", () => downloadAnki(favoritesOnly(), "deutschportal-anki-favoriten.tsv"));
}

function entriesInScope(data, scope, favorites) {
  if (scope === "favorites") {
    const fav = new Set(favorites || []);
    return data.filter((e) => fav.has(e.id));
  }
  if (scope === "topic") return data.filter((e) => e.topic);
  if (scope && scope !== "all") return data.filter((e) => e.level === scope);
  return [...data];
}

function endOfToday(now) {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

// Session queue: due cards first (oldest due first), then new cards
// (favourites first), capped so a session stays short.
function buildQueue(data, progress, favorites, scope, now = Date.now(), limit = 20) {
  const pool = entriesInScope(data, scope, favorites);
  const fav = new Set(favorites || []);
  const due = pool
    .filter((e) => progress[e.id] && progress[e.id].due <= now)
    .sort((a, b) => progress[a.id].due - progress[b.id].due);
  const fresh = pool.filter((e) => !progress[e.id]).sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)));
  return [...due, ...fresh].slice(0, limit);
}

function srsStats(data, progress, favorites, scope, now = Date.now()) {
  const pool = entriesInScope(data, scope, favorites);
  return {
    total: pool.length,
    dueToday: pool.filter((e) => progress[e.id] && progress[e.id].due <= endOfToday(now)).length,
    dueNow: pool.filter((e) => progress[e.id] && progress[e.id].due <= now).length,
    fresh: pool.filter((e) => !progress[e.id]).length,
    learned: pool.filter((e) => progress[e.id] && progress[e.id].reps > 0).length,
  };
}

// === Quiz generation =====================================================
// Distractors prefer entries from the same level/topic, are always unique
// and never equal the answer. `rng` is injectable for deterministic tests.
function shuffle(list, rng = Math.random) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fieldValue(entry, field, lang) {
  return field === "meaning" ? meaningOf(entry, lang) : entry[field];
}
function pickDistractors(data, entry, field, count, rng, lang = getLang()) {
  const answer = fieldValue(entry, field, lang);
  const seen = new Set([normalizeText(answer)]);
  const sameGroup = data.filter(
    (e) =>
      e.id !== entry.id &&
      fieldValue(e, field, lang) &&
      ((entry.level && e.level === entry.level) || (entry.topic && e.topic === entry.topic)),
  );
  const rest = data.filter((e) => e.id !== entry.id && fieldValue(e, field, lang));
  const out = [];
  for (const candidate of [...shuffle(sameGroup, rng), ...shuffle(rest, rng)]) {
    const value = fieldValue(candidate, field, lang);
    const key = normalizeText(value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length === count) break;
  }
  return out;
}

function makeQuestion(data, entry, type, rng, lang = getLang()) {
  if (type === "case") {
    const options = shuffle(["Dativ", "Akkusativ", "Genitiv"], rng);
    return { entryId: entry.id, type, answer: entry.case, options };
  }
  const field = type === "preposition" ? "preposition" : "meaning";
  const distractors = pickDistractors(data, entry, field, 3, rng, lang);
  if (distractors.length < 2) return null;
  return {
    entryId: entry.id,
    type,
    answer: fieldValue(entry, field, lang),
    options: shuffle([fieldValue(entry, field, lang), ...distractors], rng),
  };
}

function questionTypesFor(entry, wanted) {
  const possible = ["meaning"];
  if (entry.preposition) possible.push("preposition");
  if (entry.case) possible.push("case");
  if (wanted && wanted !== "mixed") return possible.includes(wanted) ? [wanted] : [];
  return possible;
}

function makeQuiz(
  data,
  { scope = "all", type = "mixed", count = 10, favorites = [], rng = Math.random, lang = getLang() } = {},
) {
  const pool = shuffle(entriesInScope(data, scope, favorites), rng).filter((e) => questionTypesFor(e, type).length);
  const questions = [];
  for (const entry of pool) {
    if (questions.length >= count) break;
    const types = questionTypesFor(entry, type);
    const chosen = types[Math.floor(rng() * types.length)];
    const question = makeQuestion(data, entry, chosen, rng, lang);
    if (question) questions.push(question);
  }
  return questions;
}

// === Dictation + sentence building =======================================
// Tokenisation ignores punctuation/quotes; comparison ignores letter case
// and ß/ss spelling, but umlauts still count (ä is not a in a Diktat).
function sentenceTokens(text) {
  return String(text || "")
    .replace(/[„“”"«»‚‘’'()[\]{}:;,.!?…–—-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}
function dictationKey(word) {
  return String(word || "")
    .toLowerCase()
    .replaceAll("ß", "ss");
}
// Word alignment via longest common subsequence, so one missing/extra word
// does not mark the whole rest of the sentence wrong.
function compareDictation(expectedText, inputText) {
  const expected = sentenceTokens(expectedText);
  const given = sentenceTokens(inputText);
  const eKeys = expected.map(dictationKey);
  const gKeys = given.map(dictationKey);
  const dp = Array.from({ length: expected.length + 1 }, () => new Array(given.length + 1).fill(0));
  for (let i = expected.length - 1; i >= 0; i--) {
    for (let j = given.length - 1; j >= 0; j--) {
      dp[i][j] = eKeys[i] === gKeys[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const parts = [];
  let i = 0,
    j = 0,
    correct = 0;
  while (i < expected.length && j < given.length) {
    if (eKeys[i] === gKeys[j]) {
      parts.push({ word: expected[i], status: "correct" });
      correct += 1;
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      parts.push({ word: expected[i], status: "missing" });
      i += 1;
    } else {
      parts.push({ word: given[j], status: "extra" });
      j += 1;
    }
  }
  while (i < expected.length) parts.push({ word: expected[i++], status: "missing" });
  while (j < given.length) parts.push({ word: given[j++], status: "extra" });
  return {
    parts,
    correct,
    total: expected.length,
    given: given.length,
    percent: expected.length ? Math.round((correct / expected.length) * 100) : 0,
    exact: correct === expected.length && given.length === expected.length,
  };
}
function practicePool(data, scope, favorites) {
  return entriesInScope(data, scope, favorites).filter((e) => sentenceTokens(e.example).length >= 3);
}
function makePracticeRound(data, { scope = "all", favorites = [], count = 5, rng = Math.random } = {}) {
  return shuffle(practicePool(data, scope, favorites), rng).slice(0, count);
}
// Shuffle sentence words (as {word, index} so duplicates stay distinct);
// never hand back the already-solved order when another order exists.
function shuffleSentence(text, rng = Math.random) {
  const tokens = sentenceTokens(text).map((word, index) => ({ word, index }));
  if (tokens.length < 2) return tokens;
  for (let attempt = 0; attempt < 12; attempt++) {
    const mixed = shuffle(tokens, rng);
    if (mixed.some((t, i) => t.index !== i)) return mixed;
  }
  return [...tokens.slice(1), tokens[0]];
}
function checkSentenceOrder(selected, expectedText) {
  const expected = sentenceTokens(expectedText);
  const given = (selected || []).map((t) => (typeof t === "string" ? t : t.word));
  let correctPositions = 0;
  for (let i = 0; i < Math.min(given.length, expected.length); i++) {
    if (dictationKey(given[i]) === dictationKey(expected[i])) correctPositions += 1;
  }
  const exact = given.length === expected.length && correctPositions === expected.length;
  // Hint: first position where the built sentence leaves the solution.
  let hintIndex = -1;
  for (let i = 0; i < expected.length; i++) {
    if (dictationKey(given[i] || "") !== dictationKey(expected[i])) {
      hintIndex = i;
      break;
    }
  }
  return {
    exact,
    correctPositions,
    total: expected.length,
    given: given.length,
    hintIndex,
    hintWord: hintIndex >= 0 ? expected[hintIndex] : "",
  };
}

// === Mock exam (Prüfung) =================================================
// 20 mixed questions, stratified across levels so the estimate below rests
// on B2/C1 performance too, not only easy wins. Types rotate for balance.
const EXAM_PLAN = [
  ["A1/A2", 3],
  ["B1", 4],
  ["B2", 5],
  ["C1", 5],
  ["C2", 2],
  ["topic", 1],
];
function makeExam(data, { count = 20, rng = Math.random, lang = getLang() } = {}) {
  const types = shuffle(["preposition", "case", "meaning"], rng);
  const questions = [];
  const used = new Set();
  const addFrom = (pool, wanted) => {
    for (const entry of shuffle(pool, rng)) {
      if (wanted <= 0 || questions.length >= count) break;
      if (used.has(entry.id)) continue;
      const possible = questionTypesFor(entry, "mixed");
      if (!possible.length) continue;
      const preferred = types[questions.length % types.length];
      const type = possible.includes(preferred) ? preferred : possible[0];
      const question = makeQuestion(data, entry, type, rng, lang);
      if (!question) continue;
      used.add(entry.id);
      questions.push({ ...question, level: entry.level || "Fachsprache" });
      wanted -= 1;
    }
  };
  for (const [scope, wanted] of EXAM_PLAN) {
    addFrom(entriesInScope(data, scope, []), Math.min(wanted, count));
  }
  if (questions.length < count) addFrom(data, count - questions.length);
  return shuffle(questions, rng).slice(0, count);
}
// Honest training estimate for THIS verb set only — never a certificate.
function gradeExam(questions, answers) {
  const total = questions.length;
  let score = 0;
  const byLevel = {};
  const mistakes = [];
  questions.forEach((question, i) => {
    const level = question.level || "Fachsprache";
    byLevel[level] = byLevel[level] || { correct: 0, total: 0 };
    byLevel[level].total += 1;
    if (answers && answers[i] === question.answer) {
      score += 1;
      byLevel[level].correct += 1;
    } else {
      mistakes.push({ question, chosen: answers?.[i] || "" });
    }
  });
  const percent = total ? Math.round((score / total) * 100) : 0;
  const strongAt = (level) => {
    const row = byLevel[level];
    return row && row.total >= 2 && row.correct / row.total >= 0.7;
  };
  let estimate = "A2/B1-Training";
  if (percent >= 90 && strongAt("C1")) estimate = "C1-Training";
  else if (percent >= 75 && strongAt("B2")) estimate = "B2/C1-Training";
  else if (percent >= 60) estimate = "B2-Training";
  else if (percent >= 40) estimate = "B1-Training";
  return { score, total, percent, estimate, byLevel, mistakes };
}

// Best mock-exam result, local only (dp-exam-best).
const EXAM_BEST_KEY = "dp-exam-best";
function sanitizeExamBest(raw) {
  if (!raw || typeof raw !== "object") return null;
  const total = Math.trunc(Number.isFinite(raw.total) ? raw.total : 0);
  const score = Math.trunc(Number.isFinite(raw.score) ? raw.score : -1);
  if (total <= 0 || score < 0 || score > total) return null;
  return {
    score,
    total,
    percent: Math.round((score / total) * 100),
    estimate: typeof raw.estimate === "string" ? raw.estimate.slice(0, 40) : "",
    date: Number.isFinite(raw.date) ? raw.date : 0,
  };
}
function loadExamBest() {
  try {
    return sanitizeExamBest(JSON.parse(localStorage.getItem(EXAM_BEST_KEY) || "null"));
  } catch {
    return null;
  }
}
function recordExamBest(result, now = Date.now()) {
  const candidate = sanitizeExamBest({ ...result, date: now });
  const current = loadExamBest();
  const best = candidate && (!current || candidate.percent > current.percent) ? candidate : current;
  try {
    if (best) localStorage.setItem(EXAM_BEST_KEY, JSON.stringify(best));
  } catch {
    /* storage unavailable */
  }
  return best;
}
function mergeExamBest(current, imported) {
  const a = sanitizeExamBest(current);
  const b = sanitizeExamBest(imported);
  if (!a) return b;
  if (!b) return a;
  return b.percent > a.percent ? b : a;
}

// === Shared UI helpers ===================================================
const learnData = () => (Array.isArray(window.SEARCH_DATA) ? window.SEARCH_DATA : []);
const entryPhrase = (e) =>
  [e.verb, e.preposition && !e.verb.endsWith(` ${e.preposition}`) ? e.preposition : "", e.case]
    .filter(Boolean)
    .join(" ");
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

function speakButton(entry) {
  const button = el("button", "speak-btn");
  button.type = "button";
  button.setAttribute("aria-label", `Pronounce ${entry.verb}`);
  button.innerHTML = iconSvg("volume");
  button.addEventListener("click", () => speakText(entryPhrase(entry), entry.example));
  return button;
}

function answerBlock(entry) {
  const box = el("div", "flashcard-answer");
  const phrase = el("p", "flashcard-phrase", entryPhrase(entry));
  phrase.lang = "de";
  phrase.dir = "ltr";
  const meaning = el("p", "flashcard-meaning", meaningOf(entry));
  meaning.lang = getLang();
  meaning.dir = langDir(getLang());
  const principal = el("p", "flashcard-principal", formatPrincipalParts(entry));
  principal.lang = "de";
  principal.dir = "ltr";
  const example = el("p", "example", entry.example || "");
  example.lang = "de";
  example.dir = "ltr";
  const actions = el("div", "fav-actions");
  actions.append(speakButton(entry), favButton(entry.id, entry.verb));
  const open = el("a", "", DP_UI[getLang()].view);
  open.href = targetUrl(entry);
  actions.appendChild(open);
  box.append(phrase, meaning, principal, example, actions);
  return box;
}

function exportProgressFile() {
  const payload = {
    app: "DeutschPortal",
    version: 4,
    favorites: loadFavorites(),
    srs: loadProgress(),
    activity: loadActivity(),
    examBest: loadExamBest(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "deutschportal-fortschritt.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

async function importProgressFile(file) {
  const parsed = JSON.parse(await file.text());
  const favIds = Array.isArray(parsed) ? parsed : parsed.favorites;
  const known = knownIds();
  let favCount = 0;
  if (Array.isArray(favIds)) {
    const valid = favIds.filter((id) => typeof id === "string" && (!known || known.has(id)));
    saveFavorites([...new Set([...loadFavorites(), ...valid])]);
    favCount = valid.length;
  }
  const imported = sanitizeProgress(parsed?.srs, known);
  saveProgress(mergeProgress(loadProgress(), imported));
  const activity = mergeActivity(loadActivity(), parsed?.activity);
  saveActivity(activity);
  const examBest = mergeExamBest(loadExamBest(), parsed?.examBest);
  try {
    if (examBest) localStorage.setItem(EXAM_BEST_KEY, JSON.stringify(examBest));
  } catch {
    /* storage unavailable */
  }
  document.dispatchEvent(new CustomEvent("dp-favorites-changed"));
  return {
    favorites: favCount,
    cards: Object.keys(imported).length,
    activityDays: Object.keys(activity.days).length,
  };
}

// === SRS page ============================================================
function initLearnPage() {
  const statsBox = document.getElementById("srsStats");
  if (!statsBox) return;
  const data = learnData();
  const scopeSelect = document.getElementById("srsScope");
  const session = document.getElementById("srsSession");
  const done = document.getElementById("srsDone");
  const cardBox = document.getElementById("srsCard");
  const actions = document.getElementById("srsActions");
  const progressLabel = document.getElementById("srsProgress");
  const progressFill = document.getElementById("srsProgressFill");
  if (loadFavorites().length) scopeSelect.value = "favorites";

  let queue = [];
  let total = 0;
  let reviewed = 0;

  const renderLearningStats = () => {
    const box = document.getElementById("learningStats");
    if (!box) return;
    const s = learningStats(loadActivity());
    box.replaceChildren(
      ...[
        [`${s.reviews7}`, "Wiederholungen (7 Tage) · مراجعات الأسبوع"],
        [
          s.accuracy7 == null ? "–" : `${s.accuracy7}%`,
          `Quiz-Trefferquote (7 Tage) · دقة الاختبارات (${s.correct7}/${s.quiz7})`,
        ],
        [`${s.streak}`, "Tage Serie · سلسلة أيام"],
        [`${s.activeDays7}/7`, "aktive Tage · أيام نشطة"],
        ...(() => {
          const best = loadExamBest();
          return best ? [[`${best.percent}%`, `beste Prüfung · أفضل امتحان (${best.score}/${best.total})`]] : [];
        })(),
      ].map(([num, label]) => {
        const stat = el("div", "learn-stat");
        stat.append(el("strong", "", num), el("span", "", label));
        return stat;
      }),
    );
  };

  const renderStats = () => {
    renderLearningStats();
    const s = srsStats(data, loadProgress(), loadFavorites(), scopeSelect.value);
    statsBox.replaceChildren(
      ...[
        [`${s.dueToday}`, "heute fällig · مستحق اليوم"],
        [`${s.fresh}`, "neu · جديد"],
        [`${s.learned}`, "gelernt · تم تعلمه"],
        [`${s.total}`, "im Bereich · في النطاق"],
      ].map(([num, label]) => {
        const box = el("div", "learn-stat");
        box.append(el("strong", "", num), el("span", "", label));
        return box;
      }),
    );
  };

  const showCard = () => {
    const entry = queue[0];
    if (!entry) {
      session.hidden = true;
      done.hidden = false;
      const s = srsStats(data, loadProgress(), loadFavorites(), scopeSelect.value);
      done.replaceChildren(
        el("h2", "", "Fertig für jetzt 🎉 · خلصت دلوقتي"),
        el("p", "", `${reviewed} Karten wiederholt. Heute noch fällig: ${s.dueToday}. · راجعت ${reviewed} بطاقة.`),
      );
      const quizLink = el("a", "back-btn", "Weiter zum Quiz · كمّل بالاختبار");
      quizLink.href = isStaticPage() ? "quiz.html" : "/quiz";
      done.appendChild(quizLink);
      renderStats();
      return;
    }
    done.hidden = true;
    session.hidden = false;
    progressLabel.textContent = `Karte ${reviewed + 1} von ${total} · بطاقة ${reviewed + 1} من ${total}`;
    progressFill.style.width = `${total ? Math.round((reviewed / total) * 100) : 0}%`;
    cardBox.replaceChildren(
      el("p", "fav-meta", [entry.level, entry.topic].filter(Boolean).join(" · ")),
      el("h2", "flashcard-verb", entry.verb),
      el("p", "", "Präposition, Kasus, Bedeutung und Stammformen? · حرف الجر والحالة والمعنى والتصريفات؟"),
    );
    const reveal = el("button", "submit-btn learn-wide", "Antwort zeigen · أظهر الإجابة");
    reveal.type = "button";
    actions.replaceChildren(reveal);
    reveal.focus();
    reveal.addEventListener("click", () => {
      cardBox.appendChild(answerBlock(entry));
      const grades = [
        [0, "again", "Vergessen · نسيت"],
        [1, "hard", "Schwer · صعب"],
        [2, "good", "Gut · جيد"],
        [3, "easy", "Leicht · سهل"],
      ];
      const row = el("div", "grade-row");
      for (const [grade, cls, label] of grades) {
        const next = scheduleCard(loadProgress()[entry.id], grade);
        const when = grade === 0 ? "10 Min." : next.interval === 1 ? "1 Tag" : `${next.interval} Tage`;
        const button = el("button", `grade-btn grade-${cls}`, `${label} (${when})`);
        button.type = "button";
        button.addEventListener("click", () => {
          const progress = loadProgress();
          progress[entry.id] = scheduleCard(progress[entry.id], grade);
          saveProgress(progress);
          recordActivity({ reviews: 1 });
          queue.shift();
          reviewed += 1;
          if (grade === 0) queue.push(entry); // relearn within this session
          renderStats();
          showCard();
        });
        row.appendChild(button);
      }
      actions.replaceChildren(row);
      row.querySelector(".grade-good")?.focus();
    });
  };

  document.getElementById("srsStart").addEventListener("click", () => {
    queue = buildQueue(data, loadProgress(), loadFavorites(), scopeSelect.value);
    total = queue.length;
    reviewed = 0;
    if (!queue.length) {
      announce("Nichts fällig in diesem Bereich. · لا شيء مستحق في هذا النطاق.");
      renderStats();
      return;
    }
    showCard();
    session.scrollIntoView({ block: "start" });
  });
  scopeSelect.addEventListener("change", renderStats);
  document.getElementById("srsExport")?.addEventListener("click", exportProgressFile);
  const importInput = document.getElementById("srsImport");
  importInput?.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const result = await importProgressFile(file);
      announce(`Importiert: ${result.cards} Karten, ${result.favorites} Favoriten. · تم الاستيراد.`);
      renderStats();
    } catch {
      announce("Import fehlgeschlagen: ungültige Datei. · فشل الاستيراد: ملف غير صالح.");
    }
    importInput.value = "";
  });
  renderStats();
}

// === Quiz page ===========================================================
const QUIZ_PROMPTS = {
  preposition: (e) => `Welche Präposition gehört zu „${e.verb}“? · ما حرف الجر مع هذا الفعل؟`,
  case: (e) => `Welcher Kasus folgt auf „${entryPhrase(e).replace(` ${e.case}`, "")}“? · ما الحالة بعد حرف الجر؟`,
  meaning: (e) =>
    ({
      ar: `Was bedeutet „${entryPhrase(e)}“ auf Arabisch? · ما معنى هذا الفعل بالعربي؟`,
      en: `Was bedeutet „${entryPhrase(e)}“ auf Englisch? · What does this verb mean in English?`,
      tr: `Was bedeutet „${entryPhrase(e)}“ auf Türkisch? · Bu fiilin Türkçe anlamı nedir?`,
      uk: `Was bedeutet „${entryPhrase(e)}“ auf Ukrainisch? · Що означає це дієслово українською?`,
    })[getLang()],
};

function initQuizPage() {
  const setup = document.getElementById("quizSetup");
  if (!setup) return;
  const data = learnData();
  const byId = new Map(data.map((e) => [e.id, e]));
  const levelSelect = document.getElementById("quizLevel");
  const typeSelect = document.getElementById("quizType");
  const hint = document.getElementById("quizHint");
  const session = document.getElementById("quizSession");
  const result = document.getElementById("quizResult");
  const cardBox = document.getElementById("quizCard");
  const optionsBox = document.getElementById("quizOptions");
  const feedback = document.getElementById("quizFeedback");
  const progressLabel = document.getElementById("quizProgress");
  const progressFill = document.getElementById("quizProgressFill");

  let questions = [];
  let index = 0;
  let score = 0;
  let mistakes = [];

  const updateHint = () => {
    const pool = entriesInScope(data, levelSelect.value, loadFavorites()).filter(
      (e) => questionTypesFor(e, typeSelect.value).length,
    );
    hint.textContent = pool.length
      ? `${pool.length} Verben in dieser Auswahl. · ${pool.length} فعل في هذا الاختيار.`
      : "Keine Verben in dieser Auswahl – Favoriten hinzufügen oder anderes Niveau wählen. · لا توجد أفعال هنا.";
  };

  const showQuestion = () => {
    const question = questions[index];
    if (!question) return showResult();
    const entry = byId.get(question.entryId);
    session.hidden = false;
    result.hidden = true;
    progressLabel.textContent = `Frage ${index + 1} von ${questions.length} · سؤال ${index + 1} من ${questions.length} · Punkte: ${score}`;
    progressFill.style.width = `${Math.round((index / questions.length) * 100)}%`;
    cardBox.replaceChildren(
      el("p", "fav-meta", [entry.level, entry.topic].filter(Boolean).join(" · ")),
      el("h2", "flashcard-verb", entry.verb),
      el("p", "", QUIZ_PROMPTS[question.type](entry)),
    );
    feedback.replaceChildren();
    optionsBox.replaceChildren(
      ...question.options.map((option) => {
        const button = el("button", "quiz-option", option);
        button.type = "button";
        button.lang = question.type === "meaning" ? getLang() : "de";
        button.dir = question.type === "meaning" ? langDir(getLang()) : "ltr";
        button.addEventListener("click", () => answer(button, option));
        return button;
      }),
    );
    optionsBox.querySelector(".quiz-option")?.focus();
  };

  const answer = (button, chosen) => {
    const question = questions[index];
    const entry = byId.get(question.entryId);
    const correct = chosen === question.answer;
    recordActivity({ quiz: 1, correct: correct ? 1 : 0 });
    if (correct) score += 1;
    else mistakes.push({ entry, question, chosen });
    for (const optionButton of optionsBox.querySelectorAll(".quiz-option")) {
      optionButton.disabled = true;
      if (optionButton.textContent === question.answer) optionButton.classList.add("correct");
      else if (optionButton === button) optionButton.classList.add("wrong");
    }
    const verdict = el(
      "p",
      correct ? "quiz-verdict ok" : "quiz-verdict bad",
      correct ? "Richtig! ✅ · صح!" : `Nicht ganz. Richtig ist: ${question.answer} · الصح: ${question.answer}`,
    );
    const next = el(
      "button",
      "submit-btn learn-wide",
      index + 1 < questions.length ? "Weiter · التالي" : "Ergebnis · النتيجة",
    );
    next.type = "button";
    next.addEventListener("click", () => {
      index += 1;
      showQuestion();
    });
    feedback.replaceChildren(verdict, answerBlock(entry), next);
    next.focus();
  };

  const showResult = () => {
    session.hidden = true;
    result.hidden = false;
    const percent = questions.length ? Math.round((score / questions.length) * 100) : 0;
    result.replaceChildren(
      el("h2", "", `Ergebnis: ${score}/${questions.length} (${percent}%) · نتيجتك`),
      el(
        "p",
        "",
        percent >= 80
          ? "Stark! 🎉 · ممتاز!"
          : percent >= 50
            ? "Gut unterwegs. · كويس، كمّل."
            : "Übung macht den Meister. · التدريب هو الحل.",
      ),
    );
    if (mistakes.length) {
      result.appendChild(el("h3", "", "Deine Fehler · أخطاؤك"));
      const list = el("div", "fav-list");
      for (const { entry, question, chosen } of mistakes) {
        const card = el("article", "fav-card");
        card.append(
          el("h3", "", entryPhrase(entry)),
          el("p", "", `Deine Antwort: ${chosen} · Richtig: ${question.answer}`),
        );
        const meaning = el("p", "", meaningOf(entry));
        meaning.lang = getLang();
        meaning.dir = langDir(getLang());
        const example = el("p", "example", entry.example || "");
        example.lang = "de";
        example.dir = "ltr";
        meaning.className = "meaning-ar";
        card.append(meaning, example);
        list.appendChild(card);
      }
      result.appendChild(list);
      const saveMistakes = el("button", "back-btn", "⭐ Fehler zu Favoriten · أضف الأخطاء للمفضلة");
      saveMistakes.type = "button";
      saveMistakes.addEventListener("click", () => {
        saveFavorites([...new Set([...loadFavorites(), ...mistakes.map((m) => m.entry.id)])]);
        announce("Fehler zu Favoriten hinzugefügt – sie erscheinen in der SRS-Wiederholung. · أُضيفت الأخطاء للمفضلة.");
        saveMistakes.disabled = true;
      });
      result.appendChild(saveMistakes);
    }
    const again = el("button", "submit-btn learn-wide", "Nochmal · العب تاني");
    again.type = "button";
    again.addEventListener("click", start);
    result.appendChild(again);
    result.scrollIntoView({ block: "start" });
  };

  const start = () => {
    questions = makeQuiz(data, {
      scope: levelSelect.value,
      type: typeSelect.value,
      count: 10,
      favorites: loadFavorites(),
    });
    index = 0;
    score = 0;
    mistakes = [];
    if (!questions.length) {
      announce("Keine Fragen in dieser Auswahl. · لا أسئلة في هذا الاختيار.");
      updateHint();
      return;
    }
    showQuestion();
    session.scrollIntoView({ block: "start" });
  };

  document.getElementById("quizStart").addEventListener("click", start);
  levelSelect.addEventListener("change", updateHint);
  typeSelect.addEventListener("change", updateHint);
  updateHint();
}

// === Dictation page ======================================================
function practiceScopeHint(select, hint) {
  const pool = practicePool(learnData(), select.value, loadFavorites());
  hint.textContent = pool.length
    ? `${pool.length} Sätze in dieser Auswahl. · ${pool.length} جملة في هذا الاختيار.`
    : "Keine Sätze in dieser Auswahl – Favoriten hinzufügen oder anderes Niveau wählen. · لا توجد جمل هنا.";
  return pool;
}

function initDiktatPage() {
  const setup = document.getElementById("diktatSetup");
  if (!setup) return;
  const scopeSelect = document.getElementById("diktatScope");
  const targetSelect = document.getElementById("diktatTarget");
  const hint = document.getElementById("diktatHint");
  const session = document.getElementById("diktatSession");
  const result = document.getElementById("diktatResult");
  const cardBox = document.getElementById("diktatCard");
  const input = document.getElementById("diktatInput");
  const feedback = document.getElementById("diktatFeedback");
  const progressLabel = document.getElementById("diktatProgress");
  const progressFill = document.getElementById("diktatProgressFill");
  const checkBtn = document.getElementById("diktatCheck");
  const revealBtn = document.getElementById("diktatReveal");
  const nextBtn = document.getElementById("diktatNext");

  let round = [];
  let index = 0;
  let wordsCorrect = 0;
  let wordsTotal = 0;
  let checked = false;

  const targetText = (entry) => (targetSelect.value === "phrase" ? entryPhrase(entry) : entry.example);
  const play = (rate) => {
    const entry = round[index];
    if (!entry) return;
    if (!speakText(targetText(entry), null, rate)) {
      feedback.replaceChildren(
        el(
          "p",
          "quiz-verdict bad",
          "Sprachausgabe nicht verfügbar – bitte Browser/Gerät prüfen oder „Lösung zeigen“ nutzen. · النطق غير متاح على هذا الجهاز.",
        ),
      );
    }
  };

  const showItem = () => {
    const entry = round[index];
    if (!entry) return showResult();
    checked = false;
    session.hidden = false;
    result.hidden = true;
    progressLabel.textContent = `Diktat ${index + 1} von ${round.length} · جملة ${index + 1} من ${round.length}`;
    progressFill.style.width = `${Math.round((index / round.length) * 100)}%`;
    cardBox.replaceChildren(
      el("p", "fav-meta", [entry.level, entry.topic].filter(Boolean).join(" · ")),
      el("h2", "flashcard-verb", "🎧"),
      el(
        "p",
        "",
        targetSelect.value === "phrase"
          ? "Hör den Ausdruck und schreib ihn. · اسمع التركيب واكتبه."
          : "Hör den Satz und schreib ihn. · اسمع الجملة واكتبها.",
      ),
    );
    input.value = "";
    input.disabled = false;
    feedback.replaceChildren();
    checkBtn.hidden = false;
    revealBtn.hidden = false;
    nextBtn.hidden = true;
    nextBtn.textContent = index + 1 < round.length ? "Weiter · التالي" : "Ergebnis · النتيجة";
    play(0.85);
    input.focus();
  };

  const diffLine = (comparison) => {
    const line = el("p", "dictation-diff");
    line.lang = "de";
    line.dir = "ltr";
    for (const part of comparison.parts) {
      const span = el("span", `dictation-word ${part.status}`, part.word);
      span.title =
        part.status === "correct"
          ? "richtig · صح"
          : part.status === "missing"
            ? "fehlt · ناقصة"
            : "zu viel / falsch · زائدة أو خطأ";
      line.append(span, document.createTextNode(" "));
    }
    return line;
  };

  const finishItem = (comparison, revealed) => {
    const entry = round[index];
    checked = true;
    wordsCorrect += comparison.correct;
    wordsTotal += comparison.total;
    recordActivity({ quiz: comparison.total, correct: comparison.correct });
    input.disabled = true;
    checkBtn.hidden = true;
    revealBtn.hidden = true;
    nextBtn.hidden = false;
    const verdict = el(
      "p",
      comparison.exact && !revealed ? "quiz-verdict ok" : "quiz-verdict bad",
      revealed
        ? "Lösung: · الحل:"
        : comparison.exact
          ? "Perfekt! ✅ · ممتاز، كله صح!"
          : `${comparison.correct}/${comparison.total} Wörter richtig (${comparison.percent}%). · ${comparison.correct} من ${comparison.total} كلمات صح.`,
    );
    feedback.replaceChildren(verdict, diffLine(comparison), answerBlock(entry));
    nextBtn.focus();
  };

  const showResult = () => {
    session.hidden = true;
    result.hidden = false;
    const percent = wordsTotal ? Math.round((wordsCorrect / wordsTotal) * 100) : 0;
    const again = el("button", "submit-btn learn-wide", "Nochmal · العب تاني");
    again.type = "button";
    again.addEventListener("click", start);
    const satzbau = el("a", "back-btn", "Weiter zum Satzbau · كمّل ببناء الجملة");
    satzbau.href = isStaticPage() ? "satzbau.html" : "/satzbau";
    result.replaceChildren(
      el("h2", "", `Ergebnis: ${wordsCorrect}/${wordsTotal} Wörter (${percent}%) · نتيجتك`),
      el(
        "p",
        "",
        percent >= 85
          ? "Starkes Ohr! 🎉 · سمع ممتاز!"
          : percent >= 55
            ? "Gut unterwegs. · كويس، كمّل."
            : "Langsam anhören und wiederholen hilft. · اسمع ببطء وكرر.",
      ),
      again,
      satzbau,
    );
    result.scrollIntoView({ block: "start" });
  };

  const start = () => {
    round = makePracticeRound(learnData(), {
      scope: scopeSelect.value,
      favorites: loadFavorites(),
      count: 5,
    });
    index = 0;
    wordsCorrect = 0;
    wordsTotal = 0;
    if (!round.length) {
      announce("Keine Sätze in dieser Auswahl. · لا جمل في هذا الاختيار.");
      practiceScopeHint(scopeSelect, hint);
      return;
    }
    showItem();
    session.scrollIntoView({ block: "start" });
  };

  document.querySelectorAll("[data-diktat-rate]").forEach((button) => {
    button.addEventListener("click", () => play(Number(button.dataset.diktatRate)));
  });
  checkBtn.addEventListener("click", () => {
    if (checked || !round[index]) return;
    if (!input.value.trim()) {
      announce("Bitte erst schreiben, was du gehört hast. · اكتب اللي سمعته الأول.");
      input.focus();
      return;
    }
    finishItem(compareDictation(targetText(round[index]), input.value), false);
  });
  revealBtn.addEventListener("click", () => {
    if (checked || !round[index]) return;
    finishItem(compareDictation(targetText(round[index]), input.value), true);
  });
  nextBtn.addEventListener("click", () => {
    index += 1;
    showItem();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) checkBtn.click();
  });
  document.getElementById("diktatStart").addEventListener("click", start);
  scopeSelect.addEventListener("change", () => practiceScopeHint(scopeSelect, hint));
  practiceScopeHint(scopeSelect, hint);
}

// === Sentence-building page ==============================================
function initSatzbauPage() {
  const setup = document.getElementById("satzbauSetup");
  if (!setup) return;
  const scopeSelect = document.getElementById("satzbauScope");
  const hint = document.getElementById("satzbauHint");
  const session = document.getElementById("satzbauSession");
  const result = document.getElementById("satzbauResult");
  const cardBox = document.getElementById("satzbauCard");
  const answerTray = document.getElementById("satzbauAnswer");
  const bankTray = document.getElementById("satzbauBank");
  const feedback = document.getElementById("satzbauFeedback");
  const progressLabel = document.getElementById("satzbauProgress");
  const progressFill = document.getElementById("satzbauProgressFill");
  const checkBtn = document.getElementById("satzbauCheck");
  const hintBtn = document.getElementById("satzbauHintBtn");
  const clearBtn = document.getElementById("satzbauClear");
  const revealBtn = document.getElementById("satzbauReveal");
  const nextBtn = document.getElementById("satzbauNext");

  let round = [];
  let index = 0;
  let bank = [];
  let selected = [];
  let solved = 0;
  let hintsUsed = 0;
  let finished = false;

  const renderTrays = () => {
    const chip = (token, onTap, label) => {
      const button = el("button", "word-chip", token.word);
      button.type = "button";
      button.lang = "de";
      button.dir = "ltr";
      button.disabled = finished;
      button.setAttribute("aria-label", `${label}: ${token.word}`);
      button.addEventListener("click", onTap);
      return button;
    };
    answerTray.replaceChildren(
      ...(selected.length
        ? selected.map((token, i) =>
            chip(
              token,
              () => {
                selected.splice(i, 1);
                bank.push(token);
                renderTrays();
              },
              "Wort zurücklegen · رجّع الكلمة",
            ),
          )
        : [
            el(
              "span",
              "word-tray-empty",
              "Tippe unten auf die Wörter in der richtigen Reihenfolge. · دوس الكلمات بالترتيب الصح.",
            ),
          ]),
    );
    bankTray.replaceChildren(
      ...bank.map((token, i) =>
        chip(
          token,
          () => {
            bank.splice(i, 1);
            selected.push(token);
            renderTrays();
          },
          "Wort wählen · اختر الكلمة",
        ),
      ),
    );
  };

  const showItem = () => {
    const entry = round[index];
    if (!entry) return showResult();
    finished = false;
    bank = shuffleSentence(entry.example);
    selected = [];
    session.hidden = false;
    result.hidden = true;
    progressLabel.textContent = `Satz ${index + 1} von ${round.length} · جملة ${index + 1} من ${round.length}`;
    progressFill.style.width = `${Math.round((index / round.length) * 100)}%`;
    const meaning = el("p", "flashcard-meaning", meaningOf(entry));
    meaning.lang = getLang();
    meaning.dir = langDir(getLang());
    cardBox.replaceChildren(
      el("p", "fav-meta", [entry.level, entry.topic].filter(Boolean).join(" · ")),
      el("h2", "flashcard-verb", entry.verb),
      meaning,
      el("p", "", "Baue den Beispielsatz. · رتّب جملة المثال."),
    );
    feedback.replaceChildren();
    checkBtn.hidden = false;
    hintBtn.hidden = false;
    clearBtn.hidden = false;
    revealBtn.hidden = false;
    nextBtn.hidden = true;
    nextBtn.textContent = index + 1 < round.length ? "Weiter · التالي" : "Ergebnis · النتيجة";
    renderTrays();
  };

  const finishItem = (wasSolved, revealed) => {
    const entry = round[index];
    finished = true;
    if (wasSolved) solved += 1;
    recordActivity({ quiz: 1, correct: wasSolved ? 1 : 0 });
    checkBtn.hidden = true;
    hintBtn.hidden = true;
    clearBtn.hidden = true;
    revealBtn.hidden = true;
    nextBtn.hidden = false;
    renderTrays();
    feedback.replaceChildren(
      el(
        "p",
        wasSolved ? "quiz-verdict ok" : "quiz-verdict bad",
        revealed ? "Lösung: · الحل:" : "Richtig gebaut! ✅ · ترتيب صح!",
      ),
      answerBlock(entry),
    );
    nextBtn.focus();
  };

  const showResult = () => {
    session.hidden = true;
    result.hidden = false;
    const again = el("button", "submit-btn learn-wide", "Nochmal · العب تاني");
    again.type = "button";
    again.addEventListener("click", start);
    const pruefung = el("a", "back-btn", "Weiter zur Prüfung · كمّل بالامتحان");
    pruefung.href = isStaticPage() ? "pruefung.html" : "/pruefung";
    result.replaceChildren(
      el("h2", "", `Ergebnis: ${solved}/${round.length} Sätze · نتيجتك`),
      el("p", "", `Hinweise benutzt: ${hintsUsed}. · استخدمت ${hintsUsed} تلميح.`),
      again,
      pruefung,
    );
    result.scrollIntoView({ block: "start" });
  };

  const start = () => {
    round = makePracticeRound(learnData(), {
      scope: scopeSelect.value,
      favorites: loadFavorites(),
      count: 5,
    });
    index = 0;
    solved = 0;
    hintsUsed = 0;
    if (!round.length) {
      announce("Keine Sätze in dieser Auswahl. · لا جمل في هذا الاختيار.");
      practiceScopeHint(scopeSelect, hint);
      return;
    }
    showItem();
    session.scrollIntoView({ block: "start" });
  };

  checkBtn.addEventListener("click", () => {
    const entry = round[index];
    if (finished || !entry) return;
    const check = checkSentenceOrder(selected, entry.example);
    if (check.exact) return finishItem(true, false);
    feedback.replaceChildren(
      el(
        "p",
        "quiz-verdict bad",
        check.given < check.total
          ? `Noch ${check.total - check.given} Wörter übrig. · لسه ${check.total - check.given} كلمات.`
          : `${check.correctPositions}/${check.total} Wörter stehen schon richtig. · ${check.correctPositions} من ${check.total} في مكانها الصح.`,
      ),
    );
  });
  hintBtn.addEventListener("click", () => {
    const entry = round[index];
    if (finished || !entry) return;
    const check = checkSentenceOrder(selected, entry.example);
    if (check.exact) return finishItem(true, false);
    hintsUsed += 1;
    feedback.replaceChildren(
      el(
        "p",
        "",
        `Hinweis: An Position ${check.hintIndex + 1} gehört „${check.hintWord}“. · تلميح: الكلمة رقم ${check.hintIndex + 1} هي «${check.hintWord}».`,
      ),
    );
  });
  clearBtn.addEventListener("click", () => {
    if (finished) return;
    bank = shuffleSentence(round[index].example);
    selected = [];
    feedback.replaceChildren();
    renderTrays();
  });
  revealBtn.addEventListener("click", () => {
    if (!finished && round[index]) finishItem(false, true);
  });
  nextBtn.addEventListener("click", () => {
    index += 1;
    showItem();
  });
  document.getElementById("satzbauStart").addEventListener("click", start);
  scopeSelect.addEventListener("change", () => practiceScopeHint(scopeSelect, hint));
  practiceScopeHint(scopeSelect, hint);
}

// === Mock-exam page ======================================================
function initExamPage() {
  const setup = document.getElementById("examSetup");
  if (!setup) return;
  const data = learnData();
  const byId = new Map(data.map((e) => [e.id, e]));
  const bestBox = document.getElementById("examBest");
  const session = document.getElementById("examSession");
  const result = document.getElementById("examResult");
  const cardBox = document.getElementById("examCard");
  const optionsBox = document.getElementById("examOptions");
  const progressLabel = document.getElementById("examProgress");
  const progressFill = document.getElementById("examProgressFill");
  const timerBox = document.getElementById("examTimer");
  const skipBtn = document.getElementById("examSkip");
  const EXAM_SECONDS = 10 * 60;

  let questions = [];
  let answers = [];
  let index = 0;
  let secondsLeft = EXAM_SECONDS;
  let timer = null;
  let finished = false;

  const renderBest = () => {
    const best = loadExamBest();
    bestBox.textContent = best
      ? `Dein bestes Ergebnis: ${best.score}/${best.total} (${best.percent}%)${best.estimate ? ` · ${best.estimate}` : ""}. · أفضل نتيجة ليك: ${best.percent}%`
      : "Noch kein Ergebnis gespeichert. · لسه ما عندكش نتيجة محفوظة.";
  };
  const renderTimer = () => {
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
    const ss = String(secondsLeft % 60).padStart(2, "0");
    timerBox.textContent = `${mm}:${ss}`;
    timerBox.classList.toggle("urgent", secondsLeft <= 60);
  };

  const showQuestion = () => {
    const question = questions[index];
    if (!question) return finish(false);
    const entry = byId.get(question.entryId);
    session.hidden = false;
    result.hidden = true;
    progressLabel.textContent = `Frage ${index + 1} von ${questions.length} · سؤال ${index + 1} من ${questions.length}`;
    progressFill.style.width = `${Math.round((index / questions.length) * 100)}%`;
    cardBox.replaceChildren(
      el("p", "fav-meta", [entry.level, entry.topic].filter(Boolean).join(" · ")),
      el("h2", "flashcard-verb", entry.verb),
      el("p", "", QUIZ_PROMPTS[question.type](entry)),
    );
    optionsBox.replaceChildren(
      ...question.options.map((option) => {
        const button = el("button", "quiz-option", option);
        button.type = "button";
        button.lang = question.type === "meaning" ? getLang() : "de";
        button.dir = question.type === "meaning" ? langDir(getLang()) : "ltr";
        button.addEventListener("click", () => answer(option));
        return button;
      }),
    );
    optionsBox.querySelector(".quiz-option")?.focus();
  };

  const answer = (chosen) => {
    if (finished) return;
    answers[index] = chosen;
    index += 1;
    showQuestion();
  };

  const finish = (timeUp) => {
    if (finished) return;
    finished = true;
    clearInterval(timer);
    timer = null;
    const graded = gradeExam(questions, answers);
    recordActivity({ quiz: graded.total, correct: graded.score });
    const previousBest = loadExamBest();
    const best = recordExamBest(graded);
    session.hidden = true;
    result.hidden = false;
    const children = [
      el("h2", "", `Ergebnis: ${graded.score}/${graded.total} (${graded.percent}%) · نتيجتك`),
      el("p", "", timeUp ? "Zeit um! ⏰ · الوقت خلص!" : "Fertig! · خلصت!"),
      el(
        "p",
        "",
        `Übungseinschätzung: ${graded.estimate} – nur für diese Verben, kein Zertifikat. · تقدير تدريبي تقريبي على أفعال التطبيق فقط، مش شهادة.`,
      ),
    ];
    if (best) {
      children.push(
        el(
          "p",
          "",
          previousBest && best.percent > previousBest.percent
            ? `Neues bestes Ergebnis: ${best.percent}% 🎉 · رقم قياسي جديد!`
            : `Bestes Ergebnis: ${best.score}/${best.total} (${best.percent}%). · أفضل نتيجة محفوظة: ${best.percent}%`,
        ),
      );
    }
    const levelRows = Object.entries(graded.byLevel)
      .map(([level, row]) => `${level}: ${row.correct}/${row.total}`)
      .join(" · ");
    if (levelRows) children.push(el("p", "fav-note", levelRows));
    if (graded.mistakes.length) {
      children.push(el("h3", "", "Deine Fehler · أخطاؤك"));
      const list = el("div", "fav-list");
      for (const { question, chosen } of graded.mistakes) {
        const entry = byId.get(question.entryId);
        const card = el("article", "fav-card");
        card.append(
          el("h3", "", entryPhrase(entry)),
          el("p", "", `Deine Antwort: ${chosen || "—"} · Richtig: ${question.answer}`),
        );
        const meaning = el("p", "", meaningOf(entry));
        meaning.lang = getLang();
        meaning.dir = langDir(getLang());
        const example = el("p", "example", entry.example || "");
        example.lang = "de";
        example.dir = "ltr";
        meaning.className = "meaning-ar";
        card.append(meaning, example);
        list.appendChild(card);
      }
      children.push(list);
      const saveMistakes = el("button", "back-btn", "⭐ Fehler zu Favoriten (SRS) · أضف الأخطاء للمفضلة والمراجعة");
      saveMistakes.type = "button";
      saveMistakes.addEventListener("click", () => {
        saveFavorites([...new Set([...loadFavorites(), ...graded.mistakes.map((m) => m.question.entryId)])]);
        announce("Fehler zu Favoriten hinzugefügt – sie erscheinen in der SRS-Wiederholung. · أُضيفت الأخطاء للمفضلة.");
        saveMistakes.disabled = true;
      });
      children.push(saveMistakes);
    }
    const again = el("button", "submit-btn learn-wide", "Nochmal · امتحان تاني");
    again.type = "button";
    again.addEventListener("click", start);
    const learn = el("a", "back-btn", "Zu den SRS-Karten · إلى بطاقات المراجعة");
    learn.href = isStaticPage() ? "learn.html" : "/learn";
    children.push(again, learn);
    result.replaceChildren(...children);
    renderBest();
    result.scrollIntoView({ block: "start" });
  };

  const start = () => {
    questions = makeExam(data, { count: 20 });
    answers = new Array(questions.length).fill("");
    index = 0;
    secondsLeft = EXAM_SECONDS;
    finished = false;
    if (!questions.length) {
      announce("Keine Fragen verfügbar. · لا أسئلة متاحة.");
      return;
    }
    renderTimer();
    clearInterval(timer);
    timer = setInterval(() => {
      secondsLeft -= 1;
      renderTimer();
      if (secondsLeft <= 0) finish(true);
    }, 1000);
    showQuestion();
    session.scrollIntoView({ block: "start" });
  };

  skipBtn.addEventListener("click", () => answer(""));
  document.getElementById("examStart").addEventListener("click", start);
  renderBest();
  renderTimer();
}

document.addEventListener("DOMContentLoaded", () => {
  initLearnPage();
  initQuizPage();
  initDiktatPage();
  initSatzbauPage();
  initExamPage();
  initAnkiButtons();
});
