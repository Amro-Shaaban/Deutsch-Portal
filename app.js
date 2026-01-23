import express from "express";
import path from "path";
import { fileURLToPath } from "url";

// تعريف __dirname يدوياً
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// ... أكمل باقي الكود كما هو
// إعداد EJS
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// إعداد الملفات الاستاتيكية (CSS, JS)
app.use(express.static(path.join(__dirname, "public")));

// --- الصفحات الأساسية ---
app.get("/", (req, res) => {
  res.render("index");
});

app.get("/about", (req, res) => {
  res.render("about");
});

app.get("/contact", (req, res) => {
  res.render("contact");
});

// --- مسارات المستويات (Levels) ---
app.get("/level-a", (req, res) => {
  res.render("details", { partialPath: "levels/level-a" });
});

app.get("/level-b1", (req, res) => {
  res.render("details", { partialPath: "levels/level-b1" });
});

app.get("/level-b2", (req, res) => {
  res.render("details", { partialPath: "levels/level-b2" });
});

app.get("/level-c1", (req, res) => {
  res.render("details", { partialPath: "levels/level-c1" });
});

app.get("/level-c2", (req, res) => {
  res.render("details", { partialPath: "levels/level-c2" });
});

app.get("/konjunktiv", (req, res) => {
  res.render("details", { partialPath: "levels/konjunktiv" });
});

app.get("/nominalisierung", (req, res) => {
  res.render("details", { partialPath: "levels/nominalisierung" });
});

app.get("/exam", (req, res) => {
  res.render("details", { partialPath: "levels/exam" });
});

// --- مسارات التخصصات (Topics) ---
app.get("/med", (req, res) => {
  res.render("details", { partialPath: "topics/med" });
});

app.get("/it", (req, res) => {
  res.render("details", { partialPath: "topics/it" });
});

app.get("/eng", (req, res) => {
  res.render("details", { partialPath: "topics/eng" });
});

app.get("/law", (req, res) => {
  res.render("details", { partialPath: "topics/law" });
});

app.get("/pol", (req, res) => {
  res.render("details", { partialPath: "topics/pol" });
});

app.get("/danger", (req, res) => {
  res.render("details", { partialPath: "topics/danger" });
});

// تشغيل السيرفر
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
