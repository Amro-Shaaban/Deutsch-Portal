// Static export for GitHub Pages: renders every EJS page into docs/ with
// relative links so the site works under /Deutsch-Portal/ on a phone.
// Run with: npm run build
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ejs from "ejs";
import { execFileSync } from "node:child_process";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs");

// Fresh search index first, then copy assets.
execFileSync(process.execPath, [path.join(root, "scripts/build-search-data.mjs")], {
  stdio: "inherit",
});
rmSync(docs, { recursive: true, force: true });
mkdirSync(docs, { recursive: true });
cpSync(path.join(root, "public"), docs, { recursive: true });

const detailPages = {
  "level-a": "levels/level-a",
  "level-b1": "levels/level-b1",
  "level-b2": "levels/level-b2",
  "level-c1": "levels/level-c1",
  "level-c2": "levels/level-c2",
  konjunktiv: "levels/konjunktiv",
  nominalisierung: "levels/nominalisierung",
  exam: "levels/exam",
  med: "topics/med",
  it: "topics/it",
  eng: "topics/eng",
  law: "topics/law",
  pol: "topics/pol",
  danger: "topics/danger",
};

// Rewrite server-absolute URLs to relative static ones.
function relativize(html) {
  return html
    .replaceAll('href="/css/', 'href="css/')
    .replaceAll('src="/js/', 'src="js/')
    .replaceAll('href="/"', 'href="index.html"')
    .replace(/href="\/([a-z0-9-]+)"/g, 'href="$1.html"')
    .replaceAll('action="/contact"', 'action="contact.html" data-static-contact="1"');
}

async function render(template, data, outFile) {
  const html = await ejs.renderFile(path.join(root, "views", template), data, {
    views: [path.join(root, "views")],
  });
  writeFileSync(path.join(docs, outFile), relativize(html));
  console.log("docs/" + outFile);
}

await render("index.ejs", { page: "home" }, "index.html");
await render("about.ejs", {}, "about.html");
await render("contact.ejs", { status: null, form: {} }, "contact.html");
await render("404.ejs", {}, "404.html");
for (const [name, partialPath] of Object.entries(detailPages)) {
  await render("details.ejs", { partialPath }, `${name}.html`);
}
writeFileSync(path.join(docs, ".nojekyll"), "");
console.log("Static export complete.");
