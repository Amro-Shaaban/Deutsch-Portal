let searchData = [];
let selectedIndex = -1; // لتتبع العنصر المحدد

document.addEventListener("DOMContentLoaded", function () {
  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark-mode");
    document
      .querySelector("#themeToggle i")
      .classList.replace("fa-moon", "fa-sun");
  }

  setupTableFeatures();
});

// === تجهيز الجداول ===
function setupTableFeatures() {
  document.querySelectorAll("tbody tr").forEach((row) => {
    if (row.querySelector(".badge.akk")) row.classList.add("row-akk");
    else if (row.querySelector(".badge.dat")) row.classList.add("row-dat");

    const firstCell = row.querySelector("td");
    const verbText = row.querySelector(".verb")?.textContent.trim();
    const exampleText = row.querySelector(".example")?.textContent.trim() || "";

    if (firstCell && verbText) {
      firstCell.innerHTML = `<button class="speak-btn" onclick="speakText('${verbText}', '${exampleText.replace(/'/g, "\\'")}')" title="نطق الكلمة"><i class="fas fa-volume-up"></i></button>`;
    }

    const meaningText = row.querySelector(".meaning")?.textContent.trim() || "";

    if (verbText) {
      searchData.push({
        verb: verbText,
        meaning: meaningText,
        element: row,
        sectionId: row.closest(".section").id,
      });
    }
  });
}

// === النطق الصوتي ===
function speakText(verb, example) {
  window.speechSynthesis.cancel();
  let utterVerb = new SpeechSynthesisUtterance(verb);
  utterVerb.lang = "de-DE";
  utterVerb.rate = 0.8;
  window.speechSynthesis.speak(utterVerb);

  if (example) {
    let utterExample = new SpeechSynthesisUtterance(example);
    utterExample.lang = "de-DE";
    utterExample.rate = 0.9;
    window.speechSynthesis.speak(utterExample);
  }
}

// === البحث الذكي + Highlight + اقتراحات ===
const searchInput = document.getElementById("searchInput");
const suggestionsList = document.getElementById("suggestionsList");

searchInput.addEventListener("input", function () {
  const query = this.value.trim().toLowerCase();
  suggestionsList.innerHTML = "";
  selectedIndex = -1;

  if (!query) {
    suggestionsList.style.display = "none";
    return;
  }

  const matches = searchData.filter((item) => {
    const verbStarts = item.verb.toLowerCase().startsWith(query);
    const meaningContains = item.meaning.toLowerCase().includes(query);
    return verbStarts || meaningContains;
  });

  if (matches.length > 0) {
    suggestionsList.style.display = "block";
    matches.slice(0, 8).forEach((match) => {
      const li = document.createElement("li");
      let shortMeaning = match.meaning
        .split("Wann")[0]
        .split("Ich")[0]
        .split("Die")[0]
        .trim();
      if (shortMeaning.length > 25)
        shortMeaning = shortMeaning.substring(0, 25) + "...";

      const verbHighlighted = match.verb.replace(
        new RegExp(query, "ig"),
        (m) => `<mark>${m}</mark>`,
      );
      const meaningHighlighted = shortMeaning.replace(
        new RegExp(query, "ig"),
        (m) => `<mark>${m}</mark>`,
      );

      li.innerHTML = `<span class="suggestion-verb">${verbHighlighted}</span> - <span class="suggestion-meaning">${meaningHighlighted}</span>`;
      li.addEventListener("click", () => jumpToRow(match));
      suggestionsList.appendChild(li);
    });
  } else {
    suggestionsList.style.display = "none";
  }
});

// === إخفاء القائمة عند النقر خارجها ===
document.addEventListener("click", function (e) {
  if (!searchInput.contains(e.target) && !suggestionsList.contains(e.target)) {
    suggestionsList.style.display = "none";
  }
});

// === الانتقال للنتيجة المختارة ===
function jumpToRow(match) {
  suggestionsList.style.display = "none";
  searchInput.value = match.verb;
  showSection(match.sectionId);

  match.element.scrollIntoView({ behavior: "smooth", block: "center" });
  match.element.classList.add("highlight-row");
  setTimeout(() => match.element.classList.remove("highlight-row"), 2500);
}

// === التنقل بين الأقسام ===
function showSection(id) {
  document
    .querySelectorAll(".section")
    .forEach((div) => div.classList.remove("active"));
  document
    .querySelectorAll(".nav-card")
    .forEach((card) => card.classList.remove("active"));

  const section = document.getElementById(id);
  if (section) section.classList.add("active");

  const btn = document.querySelector(
    `.nav-card[onclick="showSection('${id}')"]`,
  );
  if (btn) btn.classList.add("active");
}

// === الوضع الليلي ===
document.getElementById("themeToggle").addEventListener("click", function () {
  document.body.classList.toggle("dark-mode");
  const icon = this.querySelector("i");
  if (document.body.classList.contains("dark-mode")) {
    icon.classList.replace("fa-moon", "fa-sun");
    localStorage.setItem("theme", "dark");
  } else {
    icon.classList.replace("fa-sun", "fa-moon");
    localStorage.setItem("theme", "light");
  }
});

// === التحكم بالكيبورد في البحث ===
searchInput.addEventListener("keydown", function (e) {
  const items = suggestionsList.querySelectorAll("li");
  if (!items.length) return;

  if (e.key === "ArrowDown") {
    selectedIndex = (selectedIndex + 1) % items.length;
    updateHighlight(items);
    e.preventDefault();
  } else if (e.key === "ArrowUp") {
    selectedIndex = (selectedIndex - 1 + items.length) % items.length;
    updateHighlight(items);
    e.preventDefault();
  } else if (e.key === "Enter") {
    if (selectedIndex >= 0 && selectedIndex < items.length) {
      items[selectedIndex].click();
    }
    e.preventDefault();
  }
});

function updateHighlight(items) {
  items.forEach((li, idx) => {
    li.classList.toggle("highlight-li", idx === selectedIndex);
  });
}
