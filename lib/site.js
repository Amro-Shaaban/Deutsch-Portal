// Central site metadata + content loader.
// data/verbs.json is the single source of truth for all learning content;
// level/topic pages and the search index are generated from it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export const SITE_URL = (process.env.SITE_URL || "https://amro-shaaban.github.io/Deutsch-Portal").replace(/\/$/, "");
export const SITE_NAME = "DeutschPortal";

const data = JSON.parse(readFileSync(path.join(root, "data/verbs.json"), "utf8"));
export const entries = data.entries;

// slug -> page definition. `kind` selects the table columns in section.ejs.
export const detailPages = {
  "level-a": {
    heading: "A1–A2: Grundlagen",
    color: "#4285F4",
    kind: "verb",
    title: "Deutsche Verben A1/A2 mit Präpositionen | DeutschPortal",
    description:
      "Grundlegende deutsche Verben mit Präposition und Kasus (Dativ/Akkusativ), Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch, Beispielsätzen und Aussprache – Niveau A1/A2.",
  },
  "level-b1": {
    heading: "B1: Mittelstufe",
    color: "#F57C00",
    kind: "verb",
    title: "Deutsche Verben B1 mit Präpositionen | DeutschPortal",
    description:
      "Deutsche Verben auf B1-Niveau mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch, Beispielen und Aussprache.",
  },
  "level-b2": {
    heading: "B2: Fortgeschritten",
    color: "#EA4335",
    kind: "verb",
    title: "Deutsche Verben B2 mit Präpositionen | DeutschPortal",
    description:
      "Deutsche Verben auf B2-Niveau mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch, Beispielen und Aussprache – ideal für Berufssprachkurse.",
  },
  "level-c1": {
    heading: "C1: Kompetente Sprachverwendung",
    color: "#9C27B0",
    kind: "verb",
    title: "Deutsche Verben C1 mit Präpositionen | DeutschPortal",
    description:
      "Anspruchsvolle deutsche Verben auf C1-Niveau mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch, Beispielen und Aussprache.",
  },
  "level-c2": {
    heading: "C2: Annähernd muttersprachlich",
    color: "var(--c2-color)",
    kind: "verb",
    title: "Deutsche Verben C2 mit Präpositionen | DeutschPortal",
    description:
      "Deutsche Verben auf C2-Niveau mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Beispielen.",
  },
  konjunktiv: {
    heading: "Konjunktiv",
    color: "var(--konj-color)",
    kind: "form",
    title: "Konjunktiv I und II – Formen und Beispiele | DeutschPortal",
    description:
      "Konjunktiv I und II deutscher Verben mit Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Beispielsätzen für indirekte Rede.",
  },
  nominalisierung: {
    heading: "Nominalisierung",
    color: "var(--nom-color)",
    kind: "noun",
    title: "Nominalisierung: Verb zu Nomen | DeutschPortal",
    description:
      "Deutsche Verben und ihre Nominalisierungen mit Artikel und Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch.",
  },
  exam: {
    heading: "Prüfungstraining",
    color: "var(--exam-color)",
    kind: "exam",
    title: "Prüfungsausdrücke für Aufsätze und Grafiken | DeutschPortal",
    description:
      "Wichtige Ausdrücke für deutsche Prüfungen: Grafiken beschreiben, Argumente bewerten und Themen erörtern, mit Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch.",
  },
  med: {
    heading: "Medizin",
    color: "var(--med-color)",
    kind: "verb",
    title: "Medizinische Fachsprache: Verben mit Präpositionen | DeutschPortal",
    description:
      "Medizinische deutsche Verben mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Beispielen aus dem Klinikalltag.",
  },
  it: {
    heading: "IT",
    color: "var(--it-color)",
    kind: "verb",
    title: "IT-Fachsprache: deutsche Verben mit Präpositionen | DeutschPortal",
    description:
      "Deutsche IT-Verben mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Beispielen für Entwickler.",
  },
  eng: {
    heading: "Ingenieur",
    color: "var(--eng-color)",
    kind: "verb",
    title: "Technische Fachsprache für Ingenieure | DeutschPortal",
    description:
      "Deutsche Verben der Ingenieur-Fachsprache mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Beispielen.",
  },
  law: {
    heading: "Recht & Finanzen",
    color: "var(--law-color)",
    kind: "verb",
    title: "Recht & Finanzen: deutsche Verben mit Präpositionen | DeutschPortal",
    description:
      "Deutsche Verben aus Recht und Finanzen mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Beispielen.",
  },
  pol: {
    heading: "Politik",
    color: "var(--pol-color)",
    kind: "verb",
    title: "Politische Fachsprache: deutsche Verben | DeutschPortal",
    description:
      "Deutsche Verben der Politik-Fachsprache mit Präposition, Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Beispielen.",
  },
  danger: {
    heading: "Achtung",
    color: "#ef4444",
    kind: "contrast",
    title: "Achtung Verwechslungsgefahr: ähnliche Verben | DeutschPortal",
    description: "Leicht verwechselbare deutsche Verbpaare mit unterschiedlichen Präpositionen im direkten Vergleich.",
  },
};

export const staticPages = {
  home: {
    route: "/",
    file: "index.html",
    title: "DeutschPortal – Deutsche Verben mit Präpositionen lernen",
    description:
      "DeutschPortal: wachsende Sammlung deutscher Verben mit Präpositionen und Kasus, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch, Beispielsätzen, Sofortsuche und Aussprache – von A1 bis C2 plus Fachsprache.",
  },
  about: {
    route: "/about",
    file: "about.html",
    title: "Über DeutschPortal | DeutschPortal",
    description:
      "Über DeutschPortal: ein persönliches Lernprojekt, das deutschen Wortschatz mit Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch zugänglich macht.",
  },
  contact: {
    route: "/contact",
    file: "contact.html",
    title: "Kontakt | DeutschPortal",
    description:
      "Kontakt zu DeutschPortal: Fragen, Korrekturen und Anregungen zum deutschen Wortschatz mit Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch.",
  },
  impressum: {
    route: "/impressum",
    file: "impressum.html",
    title: "Impressum | DeutschPortal",
    description: "Impressum von DeutschPortal, einem persönlichen, nicht kommerziellen Lernprojekt.",
  },
  datenschutz: {
    route: "/datenschutz",
    file: "datenschutz.html",
    title: "Datenschutzerklärung | DeutschPortal",
    description: "Datenschutzerklärung von DeutschPortal: keine Cookies, kein Tracking, keine externen Schriftarten.",
  },
  favorites: {
    route: "/favorites",
    file: "favorites.html",
    noindex: true,
    title: "Meine Favoriten – المفضلة | DeutschPortal",
    description:
      "Deine gespeicherten deutschen Verben mit Präpositionen, Bedeutungen auf Arabisch, Englisch, Türkisch und Ukrainisch und Aussprache – lokal auf deinem Gerät, auch offline.",
  },
  learn: {
    route: "/learn",
    file: "learn.html",
    noindex: true,
    title: "Lernen: SRS-Karten – تعلّم | DeutschPortal",
    description:
      "Spaced-Repetition-Karten (SRS) zu deutschen Verben mit Präpositionen – lokal auf deinem Gerät, auch offline.",
  },
  quiz: {
    route: "/quiz",
    file: "quiz.html",
    noindex: true,
    title: "Quiz: Präposition, Kasus, Bedeutung – اختبار | DeutschPortal",
    description:
      "Kurzes Quiz zu deutschen Verben: Präposition, Kasus und Bedeutung auf Arabisch, Englisch, Türkisch und Ukrainisch mit sofortiger Korrektur – auch offline.",
  },
  diktat: {
    route: "/diktat",
    file: "diktat.html",
    noindex: true,
    title: "Diktat: Hören und Schreiben – إملاء واستماع | DeutschPortal",
    description:
      "Deutsches Diktat mit Sprachausgabe: Beispielsätze hören, schreiben und Wort für Wort korrigieren lassen – lokal und offline.",
  },
  satzbau: {
    route: "/satzbau",
    file: "satzbau.html",
    noindex: true,
    title: "Satzbau: Wörter ordnen – بناء جملة | DeutschPortal",
    description:
      "Deutsche Beispielsätze aus gemischten Wörtern wieder zusammensetzen, mit Hinweisen und sofortiger Korrektur – lokal und offline.",
  },
  pruefung: {
    route: "/pruefung",
    file: "pruefung.html",
    noindex: true,
    title: "Prüfungstraining: 20 Fragen – امتحان تدريبي | DeutschPortal",
    description:
      "Gemischtes Prüfungstraining mit 20 Fragen und Timer zu Präposition, Kasus und Bedeutung – lokale Übung, kein Zertifikat.",
  },
  offline: {
    route: "/offline",
    file: "offline.html",
    noindex: true,
    title: "Offline | DeutschPortal",
    description: "Du bist offline. DeutschPortal funktioniert als installierte App auch ohne Internet.",
  },
  notFound: {
    route: "/404",
    file: "404.html",
    noindex: true,
    title: "Seite nicht gefunden | DeutschPortal",
    description: "Diese Seite existiert nicht. Zurück zur Übersicht der deutschen Verben mit Präpositionen.",
  },
};

export function metaFor(page, slug) {
  const canonical = slug === "home" ? `${SITE_URL}/` : `${SITE_URL}/${page.file}`;
  return {
    title: page.title,
    description: page.description,
    canonical,
    ogImage: `${SITE_URL}/og-image.png`,
    noindex: Boolean(page.noindex),
  };
}

export function entriesFor(slug) {
  return entries.filter((e) => e.tags.includes(slug));
}
