// DeutschPortal front-end behaviour.
// Every feature checks that its elements exist first, so this file is safe
// on every page (home, About, Contact, level/topic details, 404).

// Local inline SVG icons (no external CDN).
const ICON_PATHS = {
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  bars: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  times: '<path d="M18 6 6 18M6 6l12 12"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8Z"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4V5Zm4.5 2.5a5 5 0 0 1 0 9M18 5a9 9 0 0 1 0 14"/>',
};
function iconSvg(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[name] || ""}</svg>`;
}
function setButtonIcon(button, name) {
  if (button) button.innerHTML = iconSvg(name);
}
function announce(message) {
  let toast = document.getElementById("dpToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "dpToast";
    toast.className = "dp-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => {
    toast.hidden = true;
  }, 4500);
}

// === Interface + meaning language (ar/en/tr/uk, extensible) =============
// German stays the target language; the chosen language only changes the
// meanings and key interface labels. Add a language by adding its code to
// DP_LANGS, its meanings in data/verbs.json and its labels in DP_UI.
const DP_LANGS = ["ar", "en", "tr", "uk"];
const DP_LANG_KEY = "dp-lang";
const DP_UI = {
  ar: {
    learnTitle: "تعلّم",
    quizTitle: "اختبار قصير",
    diktatTitle: "إملاء واستماع",
    satzbauTitle: "بناء جملة",
    pruefungTitle: "امتحان تدريبي",
    home: "Startseite · الرئيسية",
    learn: "Lernen · تعلّم",
    quiz: "Quiz · اختبار",
    diktat: "Diktat · إملاء",
    satzbau: "Satzbau · بناء جملة",
    pruefung: "Prüfung · امتحان",
    favorites: "Favoriten · المفضلة",
    install: "App installieren · ثبّت التطبيق",
    about: "Über uns · عن المشروع",
    contact: "Kontakt · تواصل",
    start: "Kurs starten · ابدأ",
    meaning: "المعنى العربي",
    view: "Ansehen · عرض",
    language: "اللغة",
  },
  en: {
    learnTitle: "Learn",
    quizTitle: "Quiz",
    diktatTitle: "Dictation",
    satzbauTitle: "Sentence building",
    pruefungTitle: "Mock exam",
    home: "Startseite · Home",
    learn: "Lernen · Learn",
    quiz: "Quiz · Quiz",
    diktat: "Diktat · Dictation",
    satzbau: "Satzbau · Sentence building",
    pruefung: "Prüfung · Mock exam",
    favorites: "Favoriten · Favorites",
    install: "App installieren · Install app",
    about: "Über uns · About",
    contact: "Kontakt · Contact",
    start: "Kurs starten · Start course",
    meaning: "English meaning",
    view: "Ansehen · View",
    language: "Language",
  },
  tr: {
    learnTitle: "Öğren",
    quizTitle: "Test",
    diktatTitle: "Dikte",
    satzbauTitle: "Cümle kurma",
    pruefungTitle: "Deneme sınavı",
    home: "Startseite · Ana sayfa",
    learn: "Lernen · Öğren",
    quiz: "Quiz · Test",
    diktat: "Diktat · Dikte",
    satzbau: "Satzbau · Cümle kurma",
    pruefung: "Prüfung · Deneme sınavı",
    favorites: "Favoriten · Favoriler",
    install: "App installieren · Uygulamayı yükle",
    about: "Über uns · Hakkında",
    contact: "Kontakt · İletişim",
    start: "Kurs starten · Kursa başla",
    meaning: "Türkçe anlam",
    view: "Ansehen · Görüntüle",
    language: "Dil",
  },
  uk: {
    learnTitle: "Навчання",
    quizTitle: "Тест",
    diktatTitle: "Диктант",
    satzbauTitle: "Побудова речень",
    pruefungTitle: "Пробний іспит",
    home: "Startseite · Головна",
    learn: "Lernen · Навчання",
    quiz: "Quiz · Тест",
    diktat: "Diktat · Диктант",
    satzbau: "Satzbau · Побудова речень",
    pruefung: "Prüfung · Пробний іспит",
    favorites: "Favoriten · Обране",
    install: "App installieren · Встановити застосунок",
    about: "Über uns · Про проєкт",
    contact: "Kontakt · Контакт",
    start: "Kurs starten · Почати курс",
    meaning: "Українське значення",
    view: "Ansehen · Переглянути",
    language: "Мова",
  },
};
function getLang() {
  try {
    const saved = localStorage.getItem(DP_LANG_KEY);
    if (DP_LANGS.includes(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return "ar";
}
function langDir(lang) {
  return lang === "ar" ? "rtl" : "ltr";
}
function meaningOf(entry, lang = getLang()) {
  if (!entry) return "";
  return entry.meanings?.[lang] || entry.meaning || entry.meaningAr || "";
}
function allMeanings(entry) {
  return entry?.meanings ? Object.values(entry.meanings) : [entry?.meaning || ""];
}
function applyLanguage(lang = getLang()) {
  document.documentElement.dataset.uiLang = lang;
  const select = document.getElementById("langSelect");
  if (select) {
    select.value = lang;
    select.setAttribute("aria-label", DP_UI[lang].language);
  }
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const text = DP_UI[lang][node.dataset.i18n];
    if (text) node.textContent = text;
  });
  // Static level/topic tables: swap the meaning cell from SEARCH_DATA.
  const data = Array.isArray(window.SEARCH_DATA) ? window.SEARCH_DATA : [];
  const byId = new Map(data.map((e) => [e.id, e]));
  document.querySelectorAll("tbody tr[data-entry-id] .meaning-ar").forEach((node) => {
    const entry = byId.get(node.closest("tr")?.dataset.entryId);
    if (!entry) return;
    node.textContent = meaningOf(entry, lang);
    node.lang = lang;
    node.dir = langDir(lang);
    node.classList.toggle("meaning-rtl", lang === "ar");
  });
}
function initLanguage() {
  const select = document.getElementById("langSelect");
  applyLanguage();
  select?.addEventListener("change", () => {
    const lang = DP_LANGS.includes(select.value) ? select.value : "ar";
    try {
      localStorage.setItem(DP_LANG_KEY, lang);
    } catch {
      /* ignore */
    }
    applyLanguage(lang);
    document.dispatchEvent(new CustomEvent("dp-lang-changed", { detail: { lang } }));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initLanguage();
  initTheme();
  initMenu();
  setupTableFeatures();
  initSearch();
  highlightFromQuery();
  initContact();
  initFavoritesPage();
  initPwa();
});

// === Dark mode (persisted; initial class set inline in <head>, no flash) ===
function initTheme() {
  const toggle = document.getElementById("themeToggle");
  const apply = (dark) => {
    document.documentElement.classList.toggle("dark-mode", dark);
    setButtonIcon(toggle, dark ? "sun" : "moon");
    toggle?.setAttribute("aria-pressed", String(dark));
  };
  apply(document.documentElement.classList.contains("dark-mode"));
  toggle?.addEventListener("click", () => {
    const dark = !document.documentElement.classList.contains("dark-mode");
    apply(dark);
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* storage unavailable */
    }
  });
}

// === Mobile hamburger menu ===
function initMenu() {
  const toggle = document.getElementById("menuToggle");
  const links = document.getElementById("navLinks");
  if (!toggle || !links) return;
  const setOpen = (open) => {
    links.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
    setButtonIcon(toggle, open ? "times" : "bars");
  };
  toggle.addEventListener("click", (e) => {
    // setOpen replaces the button icon, detaching the clicked SVG node;
    // without stopPropagation the document handler below would see a
    // detached target, treat the tap as "outside", and close the menu.
    e.stopPropagation();
    setOpen(!links.classList.contains("open"));
  });
  links.addEventListener("click", (e) => {
    if (e.target.closest("a")) setOpen(false);
  });
  document.addEventListener("click", (e) => {
    if (!e.composedPath().some((node) => node.classList?.contains("main-navbar"))) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
}

// === Verb tables: row colours, speak buttons, mobile labels ===
function setupTableFeatures() {
  document.querySelectorAll("table.data-table").forEach((table) => {
    const headers = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    table.querySelectorAll("tbody tr").forEach((row) => {
      if (row.querySelector(".badge.akk")) row.classList.add("row-akk");
      else if (row.querySelector(".badge.dat")) row.classList.add("row-dat");

      [...row.children].forEach((cell, i) => {
        if (headers[i]) cell.dataset.label = headers[i];
      });

      const firstCell = row.querySelector("td");
      const verbText = row.querySelector(".verb")?.textContent.trim();
      const exampleText = row.querySelector(".example")?.textContent.trim() || "";
      if (firstCell && verbText && !firstCell.querySelector(".speak-btn")) {
        const button = document.createElement("button");
        button.className = "speak-btn";
        button.type = "button";
        button.title = `„${verbText}“ anhören`;
        button.setAttribute("aria-label", `Pronounce ${verbText}`);
        button.innerHTML = iconSvg("volume");
        button.addEventListener("click", () => speakText(row.dataset.speak || verbText, exampleText));
        const actions = document.createElement("div");
        actions.className = "card-actions";
        actions.appendChild(button);
        const entryId = row.dataset.entryId;
        if (entryId) actions.appendChild(favButton(entryId, verbText));
        firstCell.classList.add("col-audio");
        firstCell.replaceChildren(actions);
      }
    });
  });
}

// === Text to speech (German voice when available, failures announced) ===
// Returns false when speech is unavailable so callers (Diktat) can show a
// visible fallback instead of failing silently. `rate` lets the dictation
// mode replay slowly/normally/fast; without an example only `verb` is read.
function speakText(verb, example, rate) {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    announce("Sprachausgabe wird von diesem Browser nicht unterstützt. · النطق غير مدعوم في هذا المتصفح.");
    return false;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const germanVoice = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith("de"));
  const speak = (text, r) => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "de-DE";
    if (germanVoice) utter.voice = germanVoice;
    utter.rate = r;
    utter.onerror = () => announce("Sprachausgabe fehlgeschlagen. · تعذّر تشغيل النطق.");
    synth.speak(utter);
  };
  if (example) {
    speak(verb, 0.8);
    speak(example, 0.9);
  } else {
    speak(verb, Number.isFinite(rate) ? rate : 0.85);
  }
  return true;
}

// === Search: German/Arabic normalisation, preposition/case fields, ranking ===
// Folds ä->ae, ß->ss, accents and Arabic hamza/taa-marbuta variants so
// "argern", "fur" and "يبدا" find "ärgern", "für" and "يبدأ".
function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replaceAll("ß", "ss")
    .replaceAll("ä", "a")
    .replaceAll("ö", "o")
    .replaceAll("ü", "u")
    .replaceAll("ae", "a")
    .replaceAll("oe", "o")
    .replaceAll("ue", "u")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replaceAll("ة", "ه")
    .replaceAll("ى", "ي")
    .replaceAll("ؤ", "و")
    .replaceAll("ئ", "ي")
    .replace(/[\u0640\u064b-\u065f]/g, "")
    .trim();
}

// "ging · ist gegangen" from an entry's principalParts (Stammformen).
function formatPrincipalParts(entry) {
  const pp = entry?.principalParts;
  if (!pp) return "";
  return `${pp.praeteritum} · ${pp.auxiliary === "sein" ? "ist" : "hat"} ${pp.partizipII}`;
}

function searchEntries(data, rawQuery, limit = 8) {
  const query = normalizeText(rawQuery);
  if (!query) return [];
  const scored = [];
  for (const item of data) {
    const verb = normalizeText(item.verb);
    const meanings = allMeanings(item).map(normalizeText);
    const meaning = meanings.join(" ");
    const prep = normalizeText(item.preposition);
    const caseName = normalizeText(item.case);
    const meta = normalizeText(`${item.level || ""} ${item.topic || ""}`);
    const principal = normalizeText(formatPrincipalParts(item));
    const example = normalizeText(item.example);
    let score = -1;
    if (verb === query) score = 100;
    else if (verb.startsWith(query)) score = 90;
    else if (verb.split(/\s+/).some((w) => w.startsWith(query))) score = 80;
    else if (verb.includes(query)) score = 70;
    else if (principal?.split(/[^a-z0-9]+/).some((w) => w === query)) score = 65;
    else if (principal?.includes(query)) score = 62;
    else if (prep && prep === query) score = 60;
    else if (caseName && (caseName === query || caseName[0] === query)) score = 55;
    else if (meanings.some((m) => m.startsWith(query))) score = 50;
    else if (meaning.includes(query)) score = 45;
    else if (prep?.includes(query)) score = 40;
    else if (meta.includes(query)) score = 30;
    else if (example.includes(query)) score = 20;
    if (score >= 0) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.verb.localeCompare(b.item.verb))
    .slice(0, limit)
    .map((s) => s.item);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlighted(text, query) {
  const fragment = document.createDocumentFragment();
  if (!query || !text.toLowerCase().includes(query.toLowerCase())) {
    fragment.appendChild(document.createTextNode(text));
    return fragment;
  }
  text.split(new RegExp(`(${escapeRegExp(query)})`, "ig")).forEach((part) => {
    if (part.toLowerCase() === query.toLowerCase()) {
      const mark = document.createElement("mark");
      mark.textContent = part;
      fragment.appendChild(mark);
    } else {
      fragment.appendChild(document.createTextNode(part));
    }
  });
  return fragment;
}

const isStaticPage = () =>
  /\.html$/.test(window.location.pathname) || window.location.pathname.includes("/Deutsch-Portal");

function targetUrl(entry) {
  const q = `?id=${encodeURIComponent(entry.id)}`;
  return isStaticPage() ? `${entry.route.slice(1)}.html${q}` : `${entry.route}${q}`;
}

function scrollToRow(row) {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  row.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  row.classList.add("highlight-row");
  setTimeout(() => row.classList.remove("highlight-row"), 2500);
}

function initSearch() {
  const input = document.getElementById("searchInput");
  const list = document.getElementById("suggestionsList");
  if (!input || !list) return;
  const data = Array.isArray(window.SEARCH_DATA) ? window.SEARCH_DATA : [];
  let selected = -1;
  let current = [];

  const close = () => {
    list.style.display = "none";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    selected = -1;
  };
  const open = () => {
    list.style.display = "block";
    input.setAttribute("aria-expanded", "true");
  };

  const go = (entry) => {
    close();
    input.value = entry.verb;
    const row = document.querySelector(`tbody tr[data-entry-id="${entry.id}"]`);
    if (row) scrollToRow(row);
    else window.location.href = targetUrl(entry);
  };

  input.addEventListener("input", () => {
    const raw = input.value.trim();
    list.replaceChildren();
    selected = -1;
    input.removeAttribute("aria-activedescendant");
    if (!raw) return close();

    current = searchEntries(data, raw);

    if (!current.length) {
      const li = document.createElement("li");
      li.className = "suggestion-empty";
      li.textContent = `Keine Treffer für „${raw}“ – anderes Verb versuchen.`;
      list.appendChild(li);
      return open();
    }

    current.forEach((entry, i) => {
      const li = document.createElement("li");
      const main = document.createElement("button");
      main.type = "button";
      main.className = "suggestion-main";
      main.id = `suggestion-${i}`;
      main.setAttribute("role", "option");
      main.setAttribute("aria-selected", "false");
      main.tabIndex = -1;
      const verbSpan = document.createElement("span");
      verbSpan.lang = "de";
      verbSpan.dir = "ltr";
      verbSpan.className = "suggestion-verb";
      verbSpan.appendChild(highlighted(entry.verb, raw));
      const detail = [entry.preposition, entry.case].filter(Boolean).join(" + ");
      if (detail) verbSpan.append(` ${detail}`);
      const principal = formatPrincipalParts(entry);
      if (principal) {
        const principalSpan = document.createElement("span");
        principalSpan.className = "suggestion-principal";
        principalSpan.textContent = principal;
        verbSpan.appendChild(principalSpan);
      }
      const meaningSpan = document.createElement("span");
      meaningSpan.className = "suggestion-meaning";
      meaningSpan.lang = getLang();
      meaningSpan.dir = langDir(getLang());
      meaningSpan.appendChild(highlighted(meaningOf(entry).slice(0, 40), raw));
      main.append(verbSpan, meaningSpan);
      main.addEventListener("click", () => go(entry));
      const speak = document.createElement("button");
      speak.type = "button";
      speak.className = "suggestion-speak";
      speak.setAttribute("aria-label", `Pronounce ${entry.verb}`);
      speak.innerHTML = iconSvg("volume");
      speak.addEventListener("click", (e) => {
        e.stopPropagation();
        speakText([entry.verb, entry.preposition, entry.case].filter(Boolean).join(" "), entry.example);
      });
      li.append(main, speak);
      list.appendChild(li);
    });
    open();
  });

  input.addEventListener("keydown", (e) => {
    const items = [...list.querySelectorAll(".suggestion-main")];
    if (e.key === "Escape") return close();
    if (!items.length) return;
    if (e.key === "ArrowDown") selected = (selected + 1) % items.length;
    else if (e.key === "ArrowUp") selected = (selected - 1 + items.length) % items.length;
    else if (e.key === "Enter") {
      e.preventDefault();
      if (selected >= 0 && current[selected]) go(current[selected]);
      else if (current[0]) go(current[0]);
      return;
    } else return;
    items.forEach((btn, i) => {
      btn.setAttribute("aria-selected", String(i === selected));
      btn.closest("li")?.classList.toggle("highlight-li", i === selected);
    });
    if (items[selected]) {
      input.setAttribute("aria-activedescendant", items[selected].id);
      items[selected].scrollIntoView({ block: "nearest" });
    }
    e.preventDefault();
  });

  document.addEventListener("click", (e) => {
    if (!input.contains(e.target) && !list.contains(e.target)) close();
  });
}

// Arriving from search (?id=entry-id, legacy ?q=verb): highlight the row.
function highlightFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const q = params.get("q");
  let row = id ? document.querySelector(`tbody tr[data-entry-id="${CSS.escape(id)}"]`) : null;
  if (!row && q) {
    row = [...document.querySelectorAll("tbody tr")].find(
      (tr) => tr.querySelector(".verb")?.textContent.trim().toLowerCase() === q.toLowerCase(),
    );
  }
  if (row) setTimeout(() => scrollToRow(row), 150);
}

// Contact: there is no private inbox. The form composes a PUBLIC GitHub
// issue (the page warns about this in DE/AR) and never includes an email.
function initContact() {
  const form = document.querySelector("form[data-contact-form]");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.elements.name?.value.trim() || "";
    const message = form.elements.message?.value.trim() || "";
    if (message.length < 10) {
      announce("Bitte eine Nachricht mit mindestens 10 Zeichen eingeben. · اكتب رسالة من 10 أحرف على الأقل.");
      form.elements.message?.focus();
      return;
    }
    const title = encodeURIComponent(`Kontakt von ${name || "Besucher"}`);
    const body = encodeURIComponent(`${message}\n\n— ${name || "Besucher"}`);
    window.open(
      `https://github.com/Amro-Shaaban/Deutsch-Portal/issues/new?title=${title}&body=${body}`,
      "_blank",
      "noopener",
    );
  });
}

// Kept for compatibility with any inline handlers in content partials.
function showSection(id) {
  document.querySelectorAll(".section").forEach((div) => {
    div.classList.toggle("active", div.id === id);
  });
}
window.showSection = showSection;

// === Favorites (localStorage, no account, works offline) ===
const FAV_KEY = "dp-favorites";
function knownIds() {
  const data = Array.isArray(window.SEARCH_DATA) ? window.SEARCH_DATA : null;
  return data ? new Set(data.map((e) => e.id)) : null;
}
function loadFavorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
    if (!Array.isArray(ids)) return [];
    const clean = [...new Set(ids.filter((id) => typeof id === "string"))];
    const known = knownIds();
    const pruned = known ? clean.filter((id) => known.has(id)) : clean;
    if (pruned.length !== clean.length) saveFavorites(pruned);
    return pruned;
  } catch {
    return [];
  }
}
function saveFavorites(ids) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable */
  }
}
function favButton(entryId, label) {
  const button = document.createElement("button");
  button.className = "fav-btn";
  button.type = "button";
  const paint = () => {
    const active = loadFavorites().includes(entryId);
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute(
      "aria-label",
      active ? `„${label}“ aus Favoriten entfernen` : `„${label}“ zu Favoriten hinzufügen`,
    );
    button.innerHTML = iconSvg("star");
  };
  button.addEventListener("click", () => {
    const ids = loadFavorites();
    saveFavorites(ids.includes(entryId) ? ids.filter((id) => id !== entryId) : [...ids, entryId]);
    paint();
    document.dispatchEvent(new CustomEvent("dp-favorites-changed"));
  });
  paint();
  return button;
}

function initFavoritesPage() {
  const list = document.getElementById("favList");
  if (!list) return;
  const empty = document.getElementById("favEmpty");
  const noMatch = document.getElementById("favNoMatch");
  const search = document.getElementById("favSearch");
  const data = Array.isArray(window.SEARCH_DATA) ? window.SEARCH_DATA : [];
  const byId = new Map(data.map((e) => [e.id, e]));

  const render = () => {
    const query = normalizeText(search?.value || "");
    const all = loadFavorites()
      .map((id) => byId.get(id))
      .filter(Boolean);
    const favorites = all.filter(
      (e) =>
        !query ||
        normalizeText(e.verb).includes(query) ||
        allMeanings(e).some((m) => normalizeText(m).includes(query)) ||
        normalizeText(e.preposition).includes(query) ||
        normalizeText(formatPrincipalParts(e)).includes(query),
    );
    list.replaceChildren();
    if (empty) empty.hidden = all.length > 0;
    if (noMatch) noMatch.hidden = !(all.length && !favorites.length);
    for (const entry of favorites) {
      const card = document.createElement("article");
      card.className = "fav-card";
      const title = document.createElement("h3");
      title.lang = "de";
      title.dir = "ltr";
      title.textContent = [entry.verb, entry.preposition].filter(Boolean).join(" ");
      const meta = document.createElement("p");
      meta.className = "fav-meta";
      meta.lang = "de";
      meta.dir = "ltr";
      meta.textContent = [entry.level, entry.topic, entry.case].filter(Boolean).join(" · ");
      const principal = document.createElement("p");
      principal.className = "principal-parts";
      principal.lang = "de";
      principal.dir = "ltr";
      principal.textContent = formatPrincipalParts(entry);
      const meaning = document.createElement("p");
      meaning.className = "meaning-ar";
      meaning.lang = getLang();
      meaning.dir = langDir(getLang());
      meaning.textContent = meaningOf(entry);
      const example = document.createElement("p");
      example.className = "example";
      example.lang = "de";
      example.dir = "ltr";
      example.textContent = entry.example || "";
      const actions = document.createElement("div");
      actions.className = "fav-actions";
      const speak = document.createElement("button");
      speak.type = "button";
      speak.className = "speak-btn";
      speak.setAttribute("aria-label", `Pronounce ${entry.verb}`);
      speak.innerHTML = iconSvg("volume");
      speak.addEventListener("click", () =>
        speakText([entry.verb, entry.preposition, entry.case].filter(Boolean).join(" "), entry.example),
      );
      const open = document.createElement("a");
      open.href = targetUrl(entry);
      open.textContent = DP_UI[getLang()].view;
      actions.append(speak, favButton(entry.id, entry.verb), open);
      card.append(title, meta, principal, meaning, example, actions);
      list.appendChild(card);
    }
  };
  search?.addEventListener("input", render);
  document.addEventListener("dp-favorites-changed", render);
  document.addEventListener("dp-lang-changed", render);

  // Export / import so favorites survive a device or browser change.
  // Export/import includes SRS progress when learn.js is loaded (it is on
  // this page), so one file backs up favorites + learning state together.
  document.getElementById("favExport")?.addEventListener("click", () => {
    if (typeof exportProgressFile === "function") return exportProgressFile();
    const blob = new Blob([JSON.stringify({ app: "DeutschPortal", favorites: loadFavorites() }, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "deutschportal-favoriten.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  const importInput = document.getElementById("favImport");
  importInput?.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      if (typeof importProgressFile === "function") {
        const result = await importProgressFile(file);
        announce(
          `Importiert: ${result.favorites} Favoriten, ${result.cards} Lernkarten. · تم استيراد المفضلة والتقدم.`,
        );
      } else {
        const parsed = JSON.parse(await file.text());
        const ids = Array.isArray(parsed) ? parsed : parsed.favorites;
        if (!Array.isArray(ids)) throw new Error("bad format");
        const known = knownIds();
        const valid = ids.filter((id) => typeof id === "string" && (!known || known.has(id)));
        saveFavorites([...new Set([...loadFavorites(), ...valid])]);
        announce(`Favoriten importiert: ${valid.length}. · تم استيراد المفضلة.`);
      }
      render();
    } catch {
      announce("Import fehlgeschlagen: ungültige Datei. · فشل الاستيراد: ملف غير صالح.");
    }
    importInput.value = "";
  });
  render();
}

// === PWA: service worker (offline) + install prompt + iOS instructions ===
function initPwa() {
  if ("serviceWorker" in navigator) {
    // Force-update flow: check for a new worker on every visit, activate it
    // immediately, and reload exactly once when it takes control — guarded
    // by sessionStorage so a reload loop is impossible. First install
    // (no previous controller) never reloads.
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController) return;
      try {
        if (sessionStorage.getItem("dp-sw-reloaded")) return;
        sessionStorage.setItem("dp-sw-reloaded", "1");
      } catch {
        /* storage unavailable: still reload once below */
      }
      window.location.reload();
    });
    navigator.serviceWorker
      .register("sw.js", { updateViaCache: "none" })
      .then((registration) => {
        registration.update().catch(() => {});
        const promote = (worker) => worker?.postMessage("SKIP_WAITING");
        promote(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              promote(worker);
            }
          });
        });
      })
      .catch(() => {
        /* offline support is progressive enhancement */
      });
  }
  const installBtn = document.getElementById("installBtn");
  const iosBtn = document.getElementById("iosInstallBtn");
  const iosHelp = document.getElementById("iosInstallHelp");
  const isIos =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (isIos && !standalone && iosBtn) {
    iosBtn.hidden = false;
    iosBtn.addEventListener("click", () => {
      if (iosHelp) iosHelp.hidden = !iosHelp.hidden;
    });
  }
  if (!installBtn) return;
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null;
    installBtn.hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    installBtn.hidden = true;
  });
}
