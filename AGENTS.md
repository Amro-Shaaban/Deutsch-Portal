# DeutschPortal — agent guide

German-learning reference with meanings in Arabic, English, Turkish and Ukrainian (switchable in the header, `dp-lang` in localStorage; every entry carries `meanings {ar,en,tr,uk}`): A1–C2 and specialist
vocabulary, instant verb search, pronunciation, and dark mode. The Express
app is the source; `docs/` is the generated static site published by
GitHub Pages at https://amro-shaaban.github.io/Deutsch-Portal/

## Repo map

- `app.js` — Express server, routes, security headers, contact validation.
- `data/verbs.json` — structured verb content; the single source of truth
  for search data. Edit content here, not in generated files.
- `lib/site.js` — shared site metadata and page definitions.
- `views/` — EJS templates and partials (`head`, `navbar`, `section`, …).
- `public/js/learn.js` — SRS (simplified SM-2), quiz, dictation (Diktat),
  sentence building (Satzbau), timed mock exam (Prüfung), Anki TSV export
  and learning statistics, localStorage only (`dp-srs`, `dp-activity` daily
  counts, `dp-exam-best`), loaded on learn/quiz/diktat/satzbau/pruefung/
  favorites pages. Exam estimates are training-only, never certificates.
- Every `data/verbs.json` entry carries `principalParts`
  {praeteritum, partizipII, auxiliary}; keep them linguistically correct
  when adding content (separable/reflexive/strong verbs included).
- `public/` — CSS, client JS, favicon. `public/js/search-data.js` is
  generated from `data/verbs.json`.
- `scripts/build-search-data.mjs` — regenerates the search index.
- `scripts/build-static.mjs` — builds the static site into `docs/`,
  including sitemap, robots, and SEO metadata.
- `test/` — Node test runner suites for the app, mobile/static output, and
  Phase 0 guarantees (SEO, local assets, legal pages).
- `docs/` — generated output. Never edit by hand; rebuild instead.

## Commands

```bash
npm ci            # install exactly what the lockfile says
npm run lint      # Biome check (JS/CSS/JSON; EJS and generated files excluded)
npm run format    # Biome check with safe fixes and formatting
npm test          # node --test
npm run test:e2e  # Playwright mobile journeys + axe-core WCAG scans (Chromium)
npm run validate:html # html-validate on generated docs/ (recommended preset)
npm run lighthouse # Lighthouse CI on docs/ (warn-first budgets, reports in .lighthouseci/)
npm run build     # regenerate docs/ and search data
npm start         # run the Express app locally
```

CI runs install, Biome lint, tests, build, html-validate, Playwright e2e, and
fails if committed `docs/` or `public/js/search-data.js` is stale.
Lighthouse budgets are warn-first; the learn page has a lower SEO budget
because learning-mode pages are intentionally `noindex` app screens.
html-validate disables two recommended rules on purpose: `no-inline-style`
(the section heading sets a dynamic `--page-color` custom property inline)
and `prefer-native-element` (the search box is a custom combobox/listbox
autocomplete, not a native select). After changing content, templates, or
assets, run `npm run build` and commit the regenerated output.

## Working rules

- Smallest complete change: reuse existing helpers, partials, CSS, and
  native browser features before adding code or dependencies. A new
  dependency needs a clear reason.
- Never cut security headers, input validation, accessibility, mobile
  usability, legal pages (Impressum/Datenschutz), tests, or documentation
  to save lines.
- No external CDNs, fonts, or trackers: assets stay self-hosted for DSGVO.
  Any new external request needs explicit approval and a Datenschutz update.
- Content claims must match the data. Do not advertise levels or topics
  beyond what `data/verbs.json` and the views actually contain.
- Mobile first: no horizontal scrolling, touch targets at least 44px,
  tables become stacked cards on small screens.
- Search before reading whole files; keep diffs focused and readable.
- Verify before claiming done: tests pass, build is fresh, and the live
  page reflects the change after publishing.
