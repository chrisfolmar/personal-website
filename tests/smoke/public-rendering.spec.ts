import { test, expect } from "@playwright/test";

const routes = [
  "/",
  "/about",
  "/services",
  "/writing",
  "/blog/5",
  "/blog/8",
  "/case-studies",
  "/case-studies/team-gsd-ai-transformation",
  "/now",
  "/resume",
  "/beliefs",
  "/contact",
  "/sitemap",
];

test.describe("public server rendering", () => {
  test("public content and links remain visible with JavaScript disabled", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.status(), route).toBe(200);
      await expect(page.locator("main h1"), route).toBeVisible();
      expect(await page.locator("main").innerText(), route).not.toHaveLength(0);
      await expect(page.locator("footer a[href='/sitemap']")).toBeVisible();
      const hiddenContent = await page.locator("main").evaluate(
        (main) =>
          [...main.querySelectorAll("p, h1, h2, img")].filter((el) => {
            for (
              let parent: Element | null = el;
              parent && parent !== main;
              parent = parent.parentElement
            ) {
              if (getComputedStyle(parent).opacity === "0") return true;
            }
            return false;
          }).length,
      );
      expect(hiddenContent, route).toBe(0);
    }
    await page.goto("/blog/5");
    await expect(page.locator("article .prose")).toBeVisible();
    await expect(page.locator("article img").first()).toBeVisible();
    await context.close();
  });

  test("all public routes hydrate cleanly on desktop and mobile", async ({ browser }) => {
    // 13 routes x 2 viewports of full dev-server page loads (about 1s each
    // against Vite) regularly runs past the 30s default.
    test.setTimeout(120_000);
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.route("**/api/vitals", (route) => route.fulfill({ status: 204 }));
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (
          message.type() === "error" &&
          /hydrat|server HTML|matching|did not match|validateDOMNesting/i.test(message.text())
        ) {
          errors.push(message.text());
        }
      });
      for (const route of routes) {
        await page.goto(route);
        await expect(page.locator("main h1"), route).toBeVisible();
        if (viewport.width < 1024) {
          await page.getByRole("button", { name: "Toggle navigation menu" }).click();
        }
        // Effects run only after hydration; the toggle proves React attached handlers.
        const toggle = page
          .getByRole("button", { name: "Toggle dark mode" })
          .filter({ visible: true });
        const wasDark = await page.locator("html").evaluate((el) => el.classList.contains("dark"));
        await toggle.click();
        await expect
          .poll(() => page.locator("html").evaluate((el) => el.classList.contains("dark")))
          .toBe(!wasDark);
      }
      expect(errors, `${viewport.width}px: ${errors.join("\n")}`).toEqual([]);
      await context.close();
    }
  });
});
