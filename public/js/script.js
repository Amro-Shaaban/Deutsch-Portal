// DeutschPortal front-end behaviour.
// Every feature checks that its elements exist first, so this file is safe
// on pages without a search box (About, Contact, level/topic details).

const searchData = [];
let selectedIndex = -1;

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  setupTableFeatures();
  initSearch();
});

// === Dark mode ===
function initTheme() {
  const toggle = document.getElementById("themeToggle");
  const icon = toggle?.querySelector("i");

  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark-mode");
    icon?.classList.replace("fa-moon", "fa-sun");
  }

  toggle?.addEventListener("click", () => {
    const dark = document.body.classList.toggle("dark-mode");
    icon?.classList.replace(dark ? "fa-moon" : "fa-sun", dark ? "fa-sun" : "fa-moon");
    localStorage.setItem("theme", dark ? "dark" : "light");
    toggle.setAttribute("aria-pressed", String(dark));
  });
}

// === Verb tables: row colours, speak buttons, search index ===
function setupTableFeatures() {
  document.querySelectorAll("tbody tr").forEach((row) => {
    if (row.querySelector(".badge.akk")) row.classList.add("row-akk");
    else if (row.querySelector(".badge.dat")) row.classList.add("row-dat");

    const firstCell = row.querySelector("td");
    const verbText = row.querySelector(".verb")?.textContent.trim();
    const exampleText = row.querySelector(".example")?.textContent.trim() || "";
    const meaningText = row.querySelector(".meaning")?.textContent.trim() || "";

    if (firstCell && verbText) {
      const button = document.createElement("button");
      button.className = "speak-btn";
      button.type = "button";
      button.title = "نطق الكلمة";
      button.setAttribute("aria-label", `Pronounce ${verbText}`);
      const icon = document.createElement("i");
      icon.className = "fas fa-volume-up";
      button.appendChild(icon);
      button.addEventListener("click", () => speakText(verbText, exampleText));
      firstCell.replaceChildren(button);
    }

    const section = row.closest(".section");
    if (verbText && section?.id) {
      searchData.push({ verb: verbText, meaning: meaningText, element: row, sectionId: section.id });
    }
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

// === Instant search with suggestions ===
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlighted(text, query) {
  const fragment = document.createDocumentFragment();
  const parts = text.split(new RegExp(`(${escapeRegExp(query)})`, "ig"));
  parts.forEach((part) => {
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

function initSearch() {
  const searchInput = document.getElementById("searchInput");
  const suggestionsList = document.getElementById("suggestionsList");
  if (!searchInput || !suggestionsList) return; // not the home page

  const hideSuggestions = () => {
    suggestionsList.style.display = "none";
  };

  searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim().toLowerCase();
    suggestionsList.replaceChildren();
    selectedIndex = -1;

    if (!query) return hideSuggestions();

    const matches = searchData.filter(
      (item) =>
        item.verb.toLowerCase().startsWith(query) ||
        item.meaning.toLowerCase().includes(query),
    );

    if (!matches.length) return hideSuggestions();

    suggestionsList.style.display = "block";
    matches.slice(0, 8).forEach((match) => {
      let shortMeaning = match.meaning.split(/Wann|Ich|Die/)[0].trim();
      if (shortMeaning.length > 25) shortMeaning = `${shortMeaning.substring(0, 25)}...`;

      const li = document.createElement("li");
      const verbSpan = document.createElement("span");
      verbSpan.className = "suggestion-verb";
      verbSpan.appendChild(highlighted(match.verb, query));
      const meaningSpan = document.createElement("span");
      meaningSpan.className = "suggestion-meaning";
      meaningSpan.appendChild(highlighted(shortMeaning, query));
      li.append(verbSpan, document.createTextNode(" - "), meaningSpan);
      li.addEventListener("click", () => jumpToRow(match, searchInput, hideSuggestions));
      suggestionsList.appendChild(li);
    });
  });

  document.addEventListener("click", (e) => {
    if (!searchInput.contains(e.target) && !suggestionsList.contains(e.target)) {
      hideSuggestions();
    }
  });

  searchInput.addEventListener("keydown", (e) => {
    const items = suggestionsList.querySelectorAll("li");
    if (!items.length) return;

    if (e.key === "ArrowDown") {
      selectedIndex = (selectedIndex + 1) % items.length;
    } else if (e.key === "ArrowUp") {
      selectedIndex = (selectedIndex - 1 + items.length) % items.length;
    } else if (e.key === "Enter") {
      if (selectedIndex >= 0) items[selectedIndex].click();
      e.preventDefault();
      return;
    } else {
      return;
    }
    items.forEach((li, idx) => li.classList.toggle("highlight-li", idx === selectedIndex));
    e.preventDefault();
  });
}

function jumpToRow(match, searchInput, hideSuggestions) {
  hideSuggestions();
  searchInput.value = match.verb;
  showSection(match.sectionId);
  match.element.scrollIntoView({ behavior: "smooth", block: "center" });
  match.element.classList.add("highlight-row");
  setTimeout(() => match.element.classList.remove("highlight-row"), 2500);
}

// === Section navigation (used by inline onclick in the templates) ===
function showSection(id) {
  document.querySelectorAll(".section").forEach((div) => div.classList.remove("active"));
  document.querySelectorAll(".nav-card").forEach((card) => card.classList.remove("active"));

  document.getElementById(id)?.classList.add("active");
  document
    .querySelector(`.nav-card[onclick="showSection('${id}')"]`)
    ?.classList.add("active");
}
window.showSection = showSection;
