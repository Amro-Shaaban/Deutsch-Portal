# DeutschPortal

A German-learning reference platform built with **Node.js, Express and EJS** —
created by a German learner, for German learners. It collects verbs with
prepositions and cases (Akkusativ/Dativ), level content from **A1 to C2**,
grammar topics such as Konjunktiv and Nominalisierung, exam preparation, and
specialist vocabulary (Fachsprache) for medicine, IT, engineering, law and
politics — with Arabic meanings and German example sentences.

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
- Font Awesome and Google Fonts via CDN

## Run locally

```bash
npm install
npm start        # http://localhost:3000  (set PORT to change)
npm test         # automated tests
```

## Project structure

```
app.js              Express server, route table, contact validation, 404/errors
views/              EJS pages and partials (levels/, topics/)
public/css/         Stylesheet
public/js/          Search, dark mode, text-to-speech
test/               Node test-runner tests
```

## Roadmap

- Move content into a database with a search API
- User accounts with saved favourites and learning progress
- Spaced-repetition flashcards and short quizzes
- Public deployment with a live demo link

## Author

**Amr Shaaban** — self-taught web developer in Germany (German B2, working
towards C1), preparing for a dual study programme (Duales Studium) in
Informatik / Medieninformatik.
GitHub: [Amro-Shaaban](https://github.com/Amro-Shaaban)
