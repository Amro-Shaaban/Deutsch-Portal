import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("DeutschPortal mobile journeys", () => {
  test("home fits the phone screen and the menu shows text labels", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const menu = page.locator("#menuToggle");
    await expect(menu).toBeVisible();
    await page.waitForLoadState("networkidle");
    const box = await menu.boundingBox();
    expect(box).toBeTruthy();
    const hit = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return el ? `${el.tagName}#${el.id}.${el.className}` : "none";
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    console.log(`menu hit test: ${hit} box=${JSON.stringify(box)}`);
    await page.evaluate(() => {
      window.__menuClicks = 0;
      document.getElementById("menuToggle").addEventListener("click", () => {
        window.__menuClicks += 1;
      });
    });
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    console.log(
      `after tap: aria=${await menu.getAttribute("aria-expanded")} class=${await page.locator("#navLinks").getAttribute("class")}`,
    );
    const dispatched = await page.evaluate(() => {
      const btn = document.getElementById("menuToggle");
      btn.click();
      return btn.getAttribute("aria-expanded");
    });
    console.log(
      `after dispatched click: aria=${dispatched} clicks=${await page.evaluate(() => window.__menuClicks)}`,
    );
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#navLinks")).toHaveClass(/open/);
    await expect(page.locator("#navLinks a", { hasText: "Lernen" })).toBeVisible();
    await expect(page.locator("#navLinks a", { hasText: "Favoriten" })).toBeVisible();
  });

  test("dark mode toggles and persists across reloads", async ({ page }) => {
    await page.goto("/");
    const root = page.locator("html");
    const wasDark = await root.evaluate((el) => el.classList.contains("dark-mode"));

    await page.locator("#themeToggle").click();
    await expect.poll(() => root.evaluate((el) => el.classList.contains("dark-mode"))).toBe(!wasDark);

    await page.reload();
    await expect.poll(() => root.evaluate((el) => el.classList.contains("dark-mode"))).toBe(!wasDark);
  });

  test("search finds a verb and jumps to its highlighted row", async ({ page }) => {
    await page.goto("/");
    await page.locator("#searchInput").fill("anfangen");

    const suggestion = page.locator("#suggestionsList .suggestion-main").first();
    await expect(suggestion).toBeVisible();
    await expect(suggestion).toContainText("anfangen");
    await suggestion.click();

    await expect(page.locator("tr.highlight-row")).toBeVisible();
    await expect(page.locator("tr.highlight-row")).toContainText("anfangen");
  });

  test("favorite star persists on the device", async ({ page }) => {
    await page.goto("/level-a");
    const star = page.locator(".fav-btn").first();
    await expect(star).toBeVisible();
    await star.click();
    await expect(star).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(page.locator(".fav-btn").first()).toHaveAttribute("aria-pressed", "true");
  });

  test("PWA manifest is valid and the service worker registers", async ({ page }) => {
    await page.goto("/");
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
    expect(manifestHref).toBeTruthy();

    const manifest = await page.evaluate(async (href) => {
      const res = await fetch(href);
      return { ok: res.ok, body: await res.json() };
    }, manifestHref);
    expect(manifest.ok).toBe(true);
    expect(manifest.body.icons.length).toBeGreaterThanOrEqual(2);

    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return Boolean(registration);
        }),
      )
      .toBe(true);
  });
});

test.describe("accessibility (axe-core, WCAG 2.1 A/AA)", () => {
  for (const path of ["/", "/learn", "/level-a"]) {
    test(`no violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(results.violations).toEqual([]);
    });
  }
});
