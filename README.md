# DeutschPortal

A German-learning reference platform built with **Node.js, Express and EJS** —
created by a German learner, for German learners. It collects verbs with
prepositions and cases (Akkusativ/Dativ), level content from **A1 to C2**,
grammar topics such as Konjunktiv and Nominalisierung, exam preparation, and
specialist vocabulary (Fachsprache) for medicine, IT, engineering, law and
politics — with Arabic meanings and German example sentences.

## Live demo

**https://amro-shaaban.github.io/Deutsch-Portal/** — mobile-friendly static
version published with GitHub Pages (works on any phone, no install needed).

## Features

- **Instant verb search** with suggestions, keyboard navigation (arrow keys +
  Enter) and match highlighting
- **Pronunciation** of verbs and examples via the Web Speech API
- **Dark mode** persisted in `localStorage`, working on every page
- Level pages (A1/A2, B1, B2, C1, C2), grammar topics and specialist sections
- Server-side validated contact form, custom 404 page, basic security headers
- Automated route/form tests with Node's built-in test runner

## Tech stack

- Node.js (ES modules), Express 5, EJS templates with shared partials
- Vanilla JavaScript and CSS on the front end (no framework)
- No external CDNs: system fonts and local inline SVG icons (DSGVO-friendly)
- Content as structured data in `data/verbs.json` (134 entries), pages and search generated from it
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
public/js/          Search, dark mode, text-to-speech
test/               Node test-runner tests
scripts/            Search-index generator + static export (docs/)
docs/               Generated GitHub Pages site (npm run build)
```

## Roadmap

- PWA: installable, offline-capable, own domain
- Move content into a database with a search API
- User accounts with saved favourites and learning progress
- Spaced-repetition flashcards and short quizzes

## Author

**Amr Shaaban** — self-taught web developer in Germany (German B2, working
towards C1), preparing for a dual study programme (Duales Studium) in
Informatik / Medieninformatik.
GitHub: [Amro-Shaaban](https://github.com/Amro-Shaaban)
