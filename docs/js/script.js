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

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initMenu();
  setupTableFeatures();
  initSearch();
  highlightFromQuery();
  initStaticContact();
  initFavoritesPage();
  initPwa();
});

// === Dark mode (persisted) ===
function initTheme() {
  const toggle = document.getElementById("themeToggle");
  const apply = (dark) => {
    document.body.classList.toggle("dark-mode", dark);
    setButtonIcon(toggle, dark ? "sun" : "moon");
    toggle?.setAttribute("aria-pressed", String(dark));
  };
  let saved = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {
    /* storage unavailable */
  }
  apply(
    saved ? saved === "dark" : window.matchMedia?.("(prefers-color-scheme: dark)").matches,
  );
  toggle?.addEventListener("click", () => {
    const dark = !document.body.classList.contains("dark-mode");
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
  toggle.addEventListener("click", () =>
    setOpen(!links.classList.contains("open")),
  );
  links.addEventListener("click", (e) => {
    if (e.target.closest("a")) setOpen(false);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".main-navbar")) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
}

// === Verb tables: row colours, speak buttons, mobile labels ===
function setupTableFeatures() {
  document.querySelectorAll("table.data-table").forEach((table) => {
    const headers = [...table.querySelectorAll("thead th")].map((th) =>
      th.textContent.trim(),
    );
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
        button.addEventListener("click", () => speakText(verbText, exampleText));
        firstCell.replaceChildren(button);
        const entryId = row.dataset.entryId;
        if (entryId) firstCell.appendChild(favButton(entryId, verbText));
      }
    });
  });
}

// === Text to speech ===
function speakText(verb, example) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterVerb = new SpeechSynthesisUtterance(verb);
  utterVerb.lang = "de-DE";
  utterVerb.rate = 0.8;
  window.speechSynthesis.speak(utterVerb);
  if (example) {
    const utterExample = new SpeechSynthesisUtterance(example);
    utterExample.lang = "de-DE";
    utterExample.rate = 0.9;
    window.speechSynthesis.speak(utterExample);
  }
}

// === Instant search over the generated index (all levels/topics) ===
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlighted(text, query) {
  const fragment = document.createDocumentFragment();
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

const isStaticPage = () => /\.html$/.test(window.location.pathname) ||
  window.location.pathname.includes("/Deutsch-Portal");

function targetUrl(entry) {
  const q = `?q=${encodeURIComponent(entry.verb)}`;
  return isStaticPage() ? `${entry.route.slice(1)}.html${q}` : `${entry.route}${q}`;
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
    selected = -1;
  };
  const open = () => {
    list.style.display = "block";
    input.setAttribute("aria-expanded", "true");
  };

  const go = (entry) => {
    close();
    input.value = entry.verb;
    // Same page already shows the row: jump instead of navigating.
    const row = [...document.querySelectorAll("tbody tr")].find(
      (tr) => tr.querySelector(".verb")?.textContent.trim() === entry.verb,
    );
    if (row) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      row.classList.add("highlight-row");
      setTimeout(() => row.classList.remove("highlight-row"), 2500);
    } else {
      window.location.href = targetUrl(entry);
    }
  };

  input.addEventListener("input", () => {
    const query = input.value.trim().toLowerCase();
    list.replaceChildren();
    selected = -1;
    if (!query) return close();

    current = data
      .filter(
        (item) =>
          item.verb.toLowerCase().includes(query) ||
          item.meaning.toLowerCase().includes(query),
      )
      .sort((a, b) => {
        const aStart = a.verb.toLowerCase().startsWith(query) ? 0 : 1;
        const bStart = b.verb.toLowerCase().startsWith(query) ? 0 : 1;
        return aStart - bStart || a.verb.localeCompare(b.verb);
      })
      .slice(0, 8);

    if (!current.length) {
      const li = document.createElement("li");
      li.className = "suggestion-empty";
      li.setAttribute("role", "option");
      li.textContent = `Keine Treffer für „${input.value.trim()}“ – anderes Verb versuchen.`;
      list.appendChild(li);
      return open();
    }

    current.forEach((entry, i) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.id = `suggestion-${i}`;
      const verbSpan = document.createElement("span");
      verbSpan.className = "suggestion-verb";
      verbSpan.appendChild(highlighted(entry.verb, query));
      const meaningSpan = document.createElement("span");
      meaningSpan.className = "suggestion-meaning";
      meaningSpan.appendChild(highlighted(entry.meaning.slice(0, 40), query));
      const speak = document.createElement("button");
      speak.type = "button";
      speak.className = "suggestion-speak";
      speak.setAttribute("aria-label", `Pronounce ${entry.verb}`);
      speak.innerHTML = iconSvg("volume");
      speak.addEventListener("click", (e) => {
        e.stopPropagation();
        speakText(entry.verb, entry.example);
      });
      li.append(verbSpan, meaningSpan, speak);
      li.addEventListener("click", () => go(entry));
      list.appendChild(li);
    });
    open();
  });

  input.addEventListener("keydown", (e) => {
    const items = [...list.querySelectorAll("li:not(.suggestion-empty)")];
    if (e.key === "Escape") return close();
    if (!items.length) return;
    if (e.key === "ArrowDown") selected = (selected + 1) % items.length;
    else if (e.key === "ArrowUp")
      selected = (selected - 1 + items.length) % items.length;
    else if (e.key === "Enter") {
      e.preventDefault();
      if (selected >= 0 && current[selected]) go(current[selected]);
      else if (current[0]) go(current[0]);
      return;
    } else return;
    items.forEach((li, i) => li.classList.toggle("highlight-li", i === selected));
    items[selected]?.scrollIntoView({ block: "nearest" });
    e.preventDefault();
  });

  document.addEventListener("click", (e) => {
    if (!input.contains(e.target) && !list.contains(e.target)) close();
  });
}

// Arriving from search (?q=verb): highlight and scroll to the row.
function highlightFromQuery() {
  const q = new URLSearchParams(window.location.search).get("q");
  if (!q) return;
  const row = [...document.querySelectorAll("tbody tr")].find(
    (tr) =>
      tr.querySelector(".verb")?.textContent.trim().toLowerCase() === q.toLowerCase(),
  );
  if (!row) return;
  setTimeout(() => {
    row.scrollIntoView({ behavior: "smooth", block: "center" });
    row.classList.add("highlight-row");
    setTimeout(() => row.classList.remove("highlight-row"), 3000);
  }, 150);
}

// Static (GitHub Pages) contact form: no server, so compose a GitHub issue
// instead of pretending the message was sent.
function initStaticContact() {
  const form = document.querySelector("form[data-static-contact]");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.elements.name?.value.trim() || "";
    const email = form.elements.email?.value.trim() || "";
    const message = form.elements.message?.value.trim() || "";
    const title = encodeURIComponent(`Kontakt von ${name || "Besucher"}`);
    const body = encodeURIComponent(`${message}\n\n— ${name} (${email})`);
    window.open(
      `https://github.com/Amro-Shaaban/Deutsch-Portal/issues/new?title=${title}&body=${body}`,
      "_blank",
      "noopener",
    );
  });
}

// Kept for compatibility with any inline handlers in content partials.
function showSection(id) {
  document.querySelectorAll(".section").forEach((div) =>
    div.classList.toggle("active", div.id === id),
  );
}
window.showSection = showSection;

// === Favorites (localStorage, no account, works offline) ===
const FAV_KEY = "dp-favorites";
function loadFavorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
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
    saveFavorites(
      ids.includes(entryId) ? ids.filter((id) => id !== entryId) : [...ids, entryId],
    );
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
    const query = (search?.value || "").trim().toLowerCase();
    const favorites = loadFavorites()
      .map((id) => byId.get(id))
      .filter(Boolean)
      .filter(
        (e) =>
          !query ||
          e.verb.toLowerCase().includes(query) ||
          e.meaning.toLowerCase().includes(query),
      );
    list.replaceChildren();
    if (empty) empty.hidden = loadFavorites().length > 0;
    if (noMatch) noMatch.hidden = !(loadFavorites().length && !favorites.length);
    for (const entry of favorites) {
      const card = document.createElement("article");
      card.className = "fav-card";
      const title = document.createElement("h3");
      title.textContent = entry.verb;
      const meta = document.createElement("p");
      meta.className = "fav-meta";
      meta.textContent = [entry.level, entry.case].filter(Boolean).join(" · ");
      const meaning = document.createElement("p");
      meaning.lang = "ar";
      meaning.textContent = entry.meaning;
      const example = document.createElement("p");
      example.className = "example";
      example.lang = "de";
      example.textContent = entry.example || "";
      const actions = document.createElement("div");
      actions.className = "fav-actions";
      const speak = document.createElement("button");
      speak.type = "button";
      speak.className = "speak-btn";
      speak.setAttribute("aria-label", `Pronounce ${entry.verb}`);
      speak.innerHTML = iconSvg("volume");
      speak.addEventListener("click", () => speakText(entry.verb, entry.example));
      const open = document.createElement("a");
      open.href = targetUrl(entry);
      open.textContent = "Ansehen · عرض";
      actions.append(speak, favButton(entry.id, entry.verb), open);
      card.append(title, meta, meaning, example, actions);
      list.appendChild(card);
    }
  };
  search?.addEventListener("input", render);
  document.addEventListener("dp-favorites-changed", render);
  render();
}

// === PWA: service worker (offline) + install prompt ===
function initPwa() {
  if ("serviceWorker" in navigator) {
    // Relative to the current page: works under /Deutsch-Portal/ and at /.
    navigator.serviceWorker.register("sw.js").catch(() => {
      /* offline support is progressive enhancement */
    });
  }
  const installBtn = document.getElementById("installBtn");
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
