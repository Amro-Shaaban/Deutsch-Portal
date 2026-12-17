# DeutschPortal

A German-learning reference platform built with **Node.js, Express and EJS** —
created by a German learner, for German learners. It collects verbs with
prepositions and cases (Akkusativ/Dativ), growing level content from **A1 to C2**,
grammar topics such as Konjunktiv and Nominalisierung, exam preparation, and
specialist vocabulary (Fachsprache) for medicine, IT, engineering, law and
politics — with meanings in **Arabic, English, Turkish and Ukrainian** (switchable in the header, saved on your device) and German example sentences.

## Live demo

**https://amro-shaaban.github.io/Deutsch-Portal/** — mobile-friendly static
version published with GitHub Pages (works on any phone, no install needed).

## Install as an app (PWA)

DeutschPortal is an installable Progressive Web App: it works offline after
the first visit, including your favourites.

- **Android (Chrome):** open the live link, tap the **⋮ menu → “Install app”**
  (or “Add to Home screen”), or use the **“App installieren · ثبّت التطبيق”**
  button in the site menu when it appears. Confirm with **Install**.
- **iPhone/iPad (Safari):** open the live link, tap **Share → “Add to Home
  Screen”**, then **Add**.
- **Desktop (Chrome/Edge):** click the install icon in the address bar.

Your chosen meaning language, favourites (⭐), SRS learning progress, simple learning statistics (daily
counts only), your best mock-exam result and the dark-mode choice are stored
only on your device
(`localStorage`) — no account, no tracking. Favourites, learning progress and
statistics can be exported and imported together as one JSON file from the
favourites or learn page, and favourites or all entries can be exported as an
Anki TSV file.

## Features

- **Instant verb search** with suggestions, keyboard navigation (arrow keys +
  Enter) and match highlighting
- **Pronunciation** of verbs and examples via the Web Speech API
- **Dark mode** persisted in `localStorage`, working on every page
- **Installable PWA**: offline-capable via service worker, app icons, install prompt
- **Favourites** (⭐ per verb) stored locally, with their own searchable page
- **Principal parts (Stammformen)** for every entry — Präteritum, Partizip II
  and auxiliary — on level pages, in search suggestions, favourites and cards
- **SRS flashcards** (`/learn`): simplified SM-2 spaced repetition over your
  favourites or all 538 entries, due-today counter, recall grading
  (again/hard/good/easy), progress export/import — fully offline
- **Learning statistics** (`/learn`): reviews in the last 7 days, quiz
  accuracy, active days and day streak, from local daily counts only
- **Anki export**: favourites or all entries as an importable TSV file
  (front = verb + preposition + case, back = Arabic meaning, principal
  parts, example, level tag)
- **Short quizzes** (`/quiz`): 10 generated questions on preposition, case or
  Arabic meaning, filterable by level, instant correction with the example
  sentence, score + mistake review (mistakes can be saved to favourites)
- **Dictation** (`/diktat`): hear the example sentence or verb phrase via
  German text-to-speech (slow/normal/fast replay), type what you heard, and
  get a word-by-word correction that ignores letter case and punctuation
- **Sentence building** (`/satzbau`): rebuild shuffled example sentences by
  tapping the words, with hints and instant checking
- **Mock exam** (`/pruefung`): 20 mixed questions stratified A1/A2–C2 plus
  specialist vocabulary against a 10-minute timer, percentage score, an
  honest training-level estimate (not a certificate), mistake review into
  favourites/SRS, and your best result kept locally
- Level pages (A1/A2, B1, B2, C1, C2), grammar topics and specialist sections
- Contact form that honestly opens a public GitHub issue (no private inbox, no email collected), custom 404 page, CSP + security headers
- Automated route/form tests with Node's built-in test runner

## Tech stack

- Node.js (ES modules), Express 5, EJS templates with shared partials
- Vanilla JavaScript and CSS on the front end (no framework)
- No external CDNs: system fonts and local inline SVG icons (DSGVO-friendly)
- Content as structured data in `data/verbs.json` (538 entries), pages and search generated from it
- SEO per page (unique titles, Open Graph, canonical, sitemap, robots) and GitHub Actions CI

## Run locally

```bash
npm install
npm start        # http://localhost:3000  (set PORT to change)
npm test         # automated tests
npm run build    # regenerate the static GitHub Pages export in docs/
```

## Project structure

```
app.js              Express server, routes, contact validation, 404/errors
data/verbs.json     Single source of truth: all verbs/topics as structured data
lib/site.js         Page metadata (SEO) + content loader
views/              EJS pages and partials (section table generated from data)
public/css/         Stylesheet
public/js/          Search, dark mode, TTS, SRS/quiz/dictation/sentence/exam (learn.js)
test/               Node test-runner tests
scripts/            Search-index generator + static export (docs/)
docs/               Generated GitHub Pages site (npm run build)
```

## Roadmap

- Own domain (decision pending)
- Expand content further with linguistic review (538 entries after the
  2026-12-17 content rounds: study/work, everyday life, family, transport,
  careers, health, services, academic argumentation, IT, engineering, law,
  politics and medicine, principal parts for all)
- User accounts with sync only if real users ask for it
- Store app via Capacitor only after the PWA proves itself with real users

## Author

**Amr Shaaban** — self-taught web developer in Germany (German B2, working
towards C1), preparing for a dual study programme (Duales Studium) in
Informatik / Medieninformatik.
GitHub: [Amro-Shaaban](https://github.com/Amro-Shaaban)
