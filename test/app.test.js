import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import app from "../app.js";

let server;
let base;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test("main pages respond 200", async () => {
  for (const route of ["/", "/about", "/contact"]) {
    const res = await fetch(base + route);
    assert.equal(res.status, 200, route);
  }
});

test("level and topic pages respond 200", async () => {
  for (const route of ["/level-a", "/level-b2", "/level-c2", "/med", "/it", "/exam"]) {
    const res = await fetch(base + route);
    assert.equal(res.status, 200, route);
  }
});

test("unknown route returns the 404 page", async () => {
  const res = await fetch(base + "/does-not-exist");
  assert.equal(res.status, 404);
  assert.match(await res.text(), /404/);
});

test("contact form rejects invalid input", async () => {
  const res = await fetch(base + "/contact", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ name: "", email: "nope", message: "hi" }),
  });
  assert.equal(res.status, 400);
});

test("contact form accepts valid input", async () => {
  const res = await fetch(base + "/contact", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      name: "Test",
      email: "test@example.com",
      message: "This is a long enough message.",
    }),
  });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Vielen Dank/);
});

test("security headers are set and x-powered-by is hidden", async () => {
  const res = await fetch(base + "/");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-powered-by"), null);
});
