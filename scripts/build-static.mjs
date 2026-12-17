// Static export for GitHub Pages: renders every EJS page into docs/ with
// relative links so the site works under /Deutsch-Portal/ on a phone.
// Content comes from data/verbs.json via lib/site.js.
// Run with: npm run build
import { cpSync, mkdirSync, readdirSync, readFileSync, statSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ejs from "ejs";
import { execFileSync } from "node:child_process";
import { detailPages, staticPages, metaFor, entriesFor, SITE_URL } from "../lib/site.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs");

// Fresh search index first, then copy assets.
execFileSync(process.execPath, [path.join(root, "scripts/build-search-data.mjs")], {
  stdio: "inherit",
});
rmSync(docs, { recursive: true, force: true });
mkdirSync(docs, { recursive: true });
cpSync(path.join(root, "public"), docs, { recursive: true });

// Content-hash version per asset: every HTML page links css/js with
// ?v=<hash>, so new HTML can never be paired with stale cached CSS/JS
// (the mixed-version display bug seen on Amr's phone).
const assetVersion = (rel) =>
  createHash("sha256")
    .update(readFileSync(path.join(docs, rel)))
    .digest("hex")
    .slice(0, 12);
const ASSET_VERSIONS = {
  "css/style.css": assetVersion("css/style.css"),
  "js/script.js": assetVersion("js/script.js"),
  "js/learn.js": assetVersion("js/learn.js"),
  "js/search-data.js": assetVersion("js/search-data.js"),
};
function versionAssets(html) {
  for (const [rel, version] of Object.entries(ASSET_VERSIONS)) {
    html = html.replaceAll(`"${rel}"`, `"${rel}?v=${version}"`);
  }
  return html;
}

// Rewrite server-absolute URLs to relative static ones.
function relativize(html) {
  return versionAssets(
    html
      .replaceAll('href="/css/', 'href="css/')
      .replaceAll('src="/js/', 'src="js/')
      .replaceAll('href="/favicon.svg"', 'href="favicon.svg"')
      .replaceAll('href="/manifest.webmanifest"', 'href="manifest.webmanifest"')
      .replaceAll('href="/icons/', 'href="icons/')
      .replaceAll('href="/"', 'href="index.html"')
      .replace(/href="\/([a-z0-9-]+)"/g, 'href="$1.html"')
      .replaceAll('action="/contact"', 'action="contact.html" data-static-contact="1"'),
  );
}

async function render(template, data, outFile) {
  const html = await ejs.renderFile(path.join(root, "views", template), data, {
    views: [path.join(root, "views")],
  });
  // Strip trailing whitespace from generated HTML (html-validate gate).
  const clean = relativize(html).replace(/[ \t]+$/gm, "");
  writeFileSync(path.join(docs, outFile), clean);
  console.log("docs/" + outFile);
}

await render("index.ejs", { page: "home", meta: metaFor(staticPages.home, "home") }, "index.html");
await render("about.ejs", { meta: metaFor(staticPages.about, "about") }, "about.html");
await render("contact.ejs", { status: null, form: {}, meta: metaFor(staticPages.contact, "contact") }, "contact.html");
await render("favorites.ejs", { meta: metaFor(staticPages.favorites, "favorites") }, "favorites.html");
await render("learn.ejs", { meta: metaFor(staticPages.learn, "learn") }, "learn.html");
await render("quiz.ejs", { meta: metaFor(staticPages.quiz, "quiz") }, "quiz.html");
await render("diktat.ejs", { meta: metaFor(staticPages.diktat, "diktat") }, "diktat.html");
await render("satzbau.ejs", { meta: metaFor(staticPages.satzbau, "satzbau") }, "satzbau.html");
await render("pruefung.ejs", { meta: metaFor(staticPages.pruefung, "pruefung") }, "pruefung.html");
await render("offline.ejs", { meta: metaFor(staticPages.offline, "offline") }, "offline.html");
await render("impressum.ejs", { meta: metaFor(staticPages.impressum, "impressum") }, "impressum.html");
await render("datenschutz.ejs", { meta: metaFor(staticPages.datenschutz, "datenschutz") }, "datenschutz.html");
await render("404.ejs", { meta: metaFor(staticPages.notFound, "404") }, "404.html");
for (const [slug, page] of Object.entries(detailPages)) {
  await render(
    "details.ejs",
    { slug, page, items: entriesFor(slug), meta: metaFor({ ...page, file: `${slug}.html` }, slug) },
    `${slug}.html`,
  );
}

// SEO: sitemap + robots (absolute URLs for crawlers).
const urls = [
  `${SITE_URL}/`,
  ...["about", "contact", "impressum", "datenschutz"].map((s) => `${SITE_URL}/${s}.html`),
  ...Object.keys(detailPages).map((s) => `${SITE_URL}/${s}.html`),
];
writeFileSync(
  path.join(docs, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc></url>`)
    .join("\n")}\n</urlset>\n`,
);
writeFileSync(
  path.join(docs, "robots.txt"),
  `User-agent: *\nAllow: /\nDisallow: /favorites.html\nDisallow: /offline.html\nDisallow: /learn.html\nDisallow: /quiz.html\nDisallow: /diktat.html\nDisallow: /satzbau.html\nDisallow: /pruefung.html\nSitemap: ${SITE_URL}/sitemap.xml\n`,
);
writeFileSync(path.join(docs, ".nojekyll"), "");

// Automatic PWA cache version: hash of every generated file (except sw.js
// itself), so any content change busts installed users' caches.
const hash = createHash("sha256");
for (const file of readdirSync(docs, { recursive: true }).sort()) {
  const full = path.join(docs, file);
  if (file === "sw.js" || !statSync(full).isFile()) continue;
  hash.update(file).update(readFileSync(full));
}
const sw = readFileSync(path.join(docs, "sw.js"), "utf8")
  .replaceAll("__CACHE_VERSION__", hash.digest("hex").slice(0, 12))
  .replaceAll("__CSS_VERSION__", ASSET_VERSIONS["css/style.css"])
  .replaceAll("__SCRIPT_VERSION__", ASSET_VERSIONS["js/script.js"])
  .replaceAll("__LEARN_VERSION__", ASSET_VERSIONS["js/learn.js"])
  .replaceAll("__SEARCH_VERSION__", ASSET_VERSIONS["js/search-data.js"]);
writeFileSync(path.join(docs, "sw.js"), sw);
console.log("Static export complete.");
