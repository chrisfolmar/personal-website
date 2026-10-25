import { test, expect } from "@playwright/test";

test.describe("public accessibility", () => {
  for (const theme of ["light", "dark"]) {
    test(`mobile menu has a visible keyboard focus indicator in ${theme} mode`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
      await page.goto("/services");

      const menu = page.getByRole("button", { name: "Toggle navigation menu" });
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(menu).toBeFocused();
      const outline = await menu.evaluate((element) => {
        const style = getComputedStyle(element);
        return { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor };
      });
      expect(outline.style).toBe("solid");
      expect(outline.width).toBe("2px");
      expect(outline.color).not.toBe("rgba(0, 0, 0, 0)");

      await page.keyboard.press("Enter");
      await expect(page.locator("#mobile-menu")).toBeVisible();
    });
  }

  test("related project cards are native links operable with the keyboard", async ({ page }) => {
    await page.goto("/project/portfolio-website-personal-showcase");
    const relatedSection = page.getByRole("heading", { name: "More Projects" }).locator("..");
    const links = relatedSection.getByRole("link");
    await expect(links).toHaveCount(2);

    const firstLink = links.first();
    const destination = await firstLink.getAttribute("href");
    expect(destination).toMatch(/^\/project\/.+/);
    await firstLink.focus();
    await page.keyboard.press("Tab");
    await expect(links.nth(1)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(firstLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(destination!);
  });

  test("service offering, region, and FAQ titles are subordinate headings", async ({ page }) => {
    await page.goto("/services");
    for (const id of ["services-what-you-get", "services-area", "services-faq"]) {
      const section = page.locator(`section[aria-labelledby="${id}"]`);
      await expect(section.getByRole("heading", { level: 3 })).toHaveCount(1);
      const cards = id === "services-area"
        ? section.locator(".grid > div")
        : section.locator("ul > li");
      expect(await cards.count()).toBeGreaterThan(0);
      for (const card of await cards.all()) {
        await expect(card.getByRole("heading", { level: 4 })).toHaveCount(1);
      }
    }
  });
});
