// DeutschPortal Phase 2: local spaced repetition (SRS) + short quizzes.
// Everything runs on SEARCH_DATA (generated from data/verbs.json) and
// localStorage — no account, no network, works offline in the PWA.
// Loaded only on /learn, /quiz and /favorites (export/import of progress).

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
      interval: i, reps: r, lapses: l, due, last,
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
  const fresh = pool
    .filter((e) => !progress[e.id])
    .sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)));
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

function pickDistractors(data, entry, field, count, rng) {
  const answer = entry[field];
  const seen = new Set([normalizeText(answer)]);
  const sameGroup = data.filter(
    (e) => e.id !== entry.id && e[field] &&
      ((entry.level && e.level === entry.level) || (entry.topic && e.topic === entry.topic)),
  );
  const rest = data.filter((e) => e.id !== entry.id && e[field]);
  const out = [];
  for (const candidate of [...shuffle(sameGroup, rng), ...shuffle(rest, rng)]) {
    const value = candidate[field];
    const key = normalizeText(value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length === count) break;
  }
  return out;
}

function makeQuestion(data, entry, type, rng) {
  if (type === "case") {
    const options = shuffle(["Dativ", "Akkusativ", "Genitiv"], rng);
    return { entryId: entry.id, type, answer: entry.case, options };
  }
  const field = type === "preposition" ? "preposition" : "meaning";
  const distractors = pickDistractors(data, entry, field, 3, rng);
  if (distractors.length < 2) return null;
  return {
    entryId: entry.id, type, answer: entry[field],
    options: shuffle([entry[field], ...distractors], rng),
  };
}

function questionTypesFor(entry, wanted) {
  const possible = ["meaning"];
  if (entry.preposition) possible.push("preposition");
  if (entry.case) possible.push("case");
  if (wanted && wanted !== "mixed") return possible.includes(wanted) ? [wanted] : [];
  return possible;
}

function makeQuiz(data, { scope = "all", type = "mixed", count = 10, favorites = [], rng = Math.random } = {}) {
  const pool = shuffle(entriesInScope(data, scope, favorites), rng)
    .filter((e) => questionTypesFor(e, type).length);
  const questions = [];
  for (const entry of pool) {
    if (questions.length >= count) break;
    const types = questionTypesFor(entry, type);
    const chosen = types[Math.floor(rng() * types.length)];
    const question = makeQuestion(data, entry, chosen, rng);
    if (question) questions.push(question);
  }
  return questions;
}

// === Shared UI helpers ===================================================
const learnData = () => (Array.isArray(window.SEARCH_DATA) ? window.SEARCH_DATA : []);
const entryPhrase = (e) => [e.verb, e.preposition, e.case].filter(Boolean).join(" ");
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
  const meaning = el("p", "flashcard-meaning", entry.meaning);
  meaning.lang = "ar";
  const example = el("p", "example", entry.example || "");
  example.lang = "de";
  const actions = el("div", "fav-actions");
  actions.append(speakButton(entry), favButton(entry.id, entry.verb));
  const open = el("a", "", "Ansehen · عرض");
  open.href = targetUrl(entry);
  actions.appendChild(open);
  box.append(phrase, meaning, example, actions);
  return box;
}

function exportProgressFile() {
  const payload = {
    app: "DeutschPortal", version: 2,
    favorites: loadFavorites(), srs: loadProgress(),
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
  const imported = sanitizeProgress(parsed && parsed.srs, known);
  saveProgress(mergeProgress(loadProgress(), imported));
  document.dispatchEvent(new CustomEvent("dp-favorites-changed"));
  return { favorites: favCount, cards: Object.keys(imported).length };
}

// === SRS page ============================================================
function initLearnPage() {
  const statsBox = document.getElementById("srsStats");
  if (!statsBox) return;
  const data = learnData();
  const byId = new Map(data.map((e) => [e.id, e]));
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

  const renderStats = () => {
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
      el("p", "", "Präposition, Kasus und Bedeutung? · حرف الجر والحالة والمعنى؟"),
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
  meaning: (e) => `Was bedeutet „${entryPhrase(e)}“ auf Arabisch? · ما معنى هذا الفعل بالعربي؟`,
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
    const pool = entriesInScope(data, levelSelect.value, loadFavorites())
      .filter((e) => questionTypesFor(e, typeSelect.value).length);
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
        if (question.type === "meaning") button.lang = "ar";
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
    if (correct) score += 1;
    else mistakes.push({ entry, question, chosen });
    for (const optionButton of optionsBox.querySelectorAll(".quiz-option")) {
      optionButton.disabled = true;
      if (optionButton.textContent === question.answer) optionButton.classList.add("correct");
      else if (optionButton === button) optionButton.classList.add("wrong");
    }
    const verdict = el(
      "p", correct ? "quiz-verdict ok" : "quiz-verdict bad",
      correct ? "Richtig! ✅ · صح!" : `Nicht ganz. Richtig ist: ${question.answer} · الصح: ${question.answer}`,
    );
    const next = el("button", "submit-btn learn-wide",
      index + 1 < questions.length ? "Weiter · التالي" : "Ergebnis · النتيجة");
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
      el("p", "", percent >= 80 ? "Stark! 🎉 · ممتاز!" : percent >= 50 ? "Gut unterwegs. · كويس، كمّل." : "Übung macht den Meister. · التدريب هو الحل."),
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
        const meaning = el("p", "", entry.meaning);
        meaning.lang = "ar";
        card.append(meaning, el("p", "example", entry.example || ""));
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
      scope: levelSelect.value, type: typeSelect.value,
      count: 10, favorites: loadFavorites(),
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

document.addEventListener("DOMContentLoaded", () => {
  initLearnPage();
  initQuizPage();
});
