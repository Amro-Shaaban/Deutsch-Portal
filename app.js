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

// Contact form: validate on the server. This portfolio build does not send
// or store messages yet, and the page says so honestly after submitting.
app.post("/contact", (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim();
  const message = String(req.body.message || "").trim();
  const [localPart, domain, ...rest] = email.split("@");
  const emailOk =
    email.length <= 254 &&
    rest.length === 0 &&
    Boolean(localPart) &&
    Boolean(domain) &&
    !/\s/.test(email) &&
    domain.includes(".") &&
    !domain.startsWith(".") &&
    !domain.endsWith(".");

  if (!name || !emailOk || message.length < 10) {
    return res.status(400).render("contact", {
      meta: metaFor(staticPages.contact, "contact"),
      status: {
        type: "error",
        text: "Bitte füllen Sie alle Felder korrekt aus (Nachricht mindestens 10 Zeichen).",
      },
      form: { name, email, message },
    });
  }

  return res.render("contact", {
    meta: metaFor(staticPages.contact, "contact"),
    status: {
      type: "success",
      text: `Vielen Dank, ${name}! Ihre Eingaben sind gültig. Hinweis: Diese Portfolio-Version versendet und speichert noch keine Nachrichten.`,
    },
    form: {},
  });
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
