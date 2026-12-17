import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { detailPages, staticPages, metaFor, entriesFor } from "./lib/site.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable("x-powered-by");

// Basic security headers (no extra dependency needed)
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'self'; form-action 'self' https://github.com; frame-ancestors 'self'",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  next();
});

// View engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Static files (CSS, JS) and form bodies
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

// --- Main pages ---
app.get("/", (req, res) =>
  res.render("index", { page: "home", meta: metaFor(staticPages.home, "home") }),
);
app.get("/about", (req, res) =>
  res.render("about", { meta: metaFor(staticPages.about, "about") }),
);
app.get("/contact", (req, res) =>
  res.render("contact", {
    status: null,
    form: {},
    meta: metaFor(staticPages.contact, "contact"),
  }),
);
app.get("/favorites", (req, res) =>
  res.render("favorites", { meta: metaFor(staticPages.favorites, "favorites") }),
);
app.get("/learn", (req, res) =>
  res.render("learn", { meta: metaFor(staticPages.learn, "learn") }),
);
app.get("/quiz", (req, res) =>
  res.render("quiz", { meta: metaFor(staticPages.quiz, "quiz") }),
);
app.get("/diktat", (req, res) =>
  res.render("diktat", { meta: metaFor(staticPages.diktat, "diktat") }),
);
app.get("/satzbau", (req, res) =>
  res.render("satzbau", { meta: metaFor(staticPages.satzbau, "satzbau") }),
);
app.get("/pruefung", (req, res) =>
  res.render("pruefung", { meta: metaFor(staticPages.pruefung, "pruefung") }),
);
app.get("/offline", (req, res) =>
  res.render("offline", { meta: metaFor(staticPages.offline, "offline") }),
);
app.get("/impressum", (req, res) =>
  res.render("impressum", { meta: metaFor(staticPages.impressum, "impressum") }),
);
app.get("/datenschutz", (req, res) =>
  res.render("datenschutz", {
    meta: metaFor(staticPages.datenschutz, "datenschutz"),
  }),
);

// Contact: there is no private inbox. A valid submission redirects to a
// PUBLIC GitHub issue (the page warns about this in DE/AR); no email is
// collected, nothing is stored or sent by this server.
const contactHits = new Map();
app.post("/contact", (req, res) => {
  const now = Date.now();
  const hits = (contactHits.get(req.ip) || []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= 5) {
    return res.status(429).render("contact", {
      meta: metaFor(staticPages.contact, "contact"),
      status: { type: "error", text: "Zu viele Anfragen. Bitte später erneut versuchen." },
      form: {},
    });
  }
  hits.push(now);
  contactHits.set(req.ip, hits);

  const name = String(req.body.name || "").trim().slice(0, 100);
  const message = String(req.body.message || "").trim();
  if (message.length < 10 || message.length > 2000) {
    return res.status(400).render("contact", {
      meta: metaFor(staticPages.contact, "contact"),
      status: {
        type: "error",
        text: "Bitte eine Nachricht mit 10 bis 2000 Zeichen eingeben.",
      },
      form: { name, message },
    });
  }
  const title = encodeURIComponent(`Kontakt von ${name || "Besucher"}`);
  const body = encodeURIComponent(`${message}\n\n— ${name || "Besucher"}`);
  return res.redirect(
    303,
    `https://github.com/Amro-Shaaban/Deutsch-Portal/issues/new?title=${title}&body=${body}`,
  );
});

// --- Level and topic pages: generated from data/verbs.json (lib/site.js) ---
for (const [slug, page] of Object.entries(detailPages)) {
  app.get(`/${slug}`, (req, res) =>
    res.render("details", {
      slug,
      page,
      items: entriesFor(slug),
      meta: metaFor({ ...page, file: `${slug}.html` }, slug),
    }),
  );
}

// --- 404 + error handling ---
app.use((req, res) =>
  res.status(404).render("404", { meta: metaFor(staticPages.notFound, "404") }),
);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large" || err.status === 413) {
    return res.status(413).render("contact", {
      meta: metaFor(staticPages.contact, "contact"),
      status: { type: "error", text: "Die Nachricht ist zu groß (max. 10 KB)." },
      form: {},
    });
  }
  console.error(err);
  res.status(500).render("404", {
    meta: metaFor(staticPages.notFound, "404"),
    heading: "500 – Serverfehler",
    text: "Etwas ist schiefgelaufen. Bitte versuchen Sie es später erneut.",
  });
});

const PORT = process.env.PORT || 3000;
if (process.argv[1] === __filename) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export default app;
