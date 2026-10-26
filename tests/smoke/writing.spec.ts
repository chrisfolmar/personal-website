import { test, expect } from "@playwright/test";

test.describe("smoke: writing", () => {
  test("hides the Start here row while the catalog is short, and keeps featured posts in the list", async ({
    page,
  }) => {
    await page.goto("/writing");

    const cards = page.getByTestId(/^writing-card-/);
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThan(0);

    // The row only renders once there are enough visible posts to need
    // a curated entry point (see START_HERE_MIN_POSTS in writing.tsx).
    const startHere = page.getByTestId("writing-start-here");
    if (cardCount < 7) {
      await expect(startHere).toHaveCount(0);
    } else {
      await expect(startHere).toBeVisible();
      await expect(startHere.getByRole("link")).toHaveCount(3);
    }

    // Featured external pieces still link to their canonical publication.
    await expect(
      page.getByRole("link", { name: /How to Increase Project Throughput by 300%/ }).first(),
    ).toHaveAttribute(
      "href",
      "https://builders.fullscript.com/posts/how-to-increase-project-throughput",
    );
    await expect(
      page.getByRole("link", { name: /Elevating Your Team Through Effective Feedback/ }).first(),
    ).toHaveAttribute(
      "href",
      "https://builders.fullscript.com/posts/elevating-your-team-through-effective-feedback-insights-from-a-fullscript-technical-lead",
    );
  });

  test("category chip narrows visible posts", async ({ page }) => {
    await page.goto("/writing");
    await expect(page.getByTestId("writing-category-filters")).toBeVisible();

    const allChip = page.getByTestId("category-chip-all");
    await expect(allChip).toBeVisible();

    const articlesBefore = await page.getByTestId(/^writing-card-/).count();
    expect(articlesBefore).toBeGreaterThan(0);

    // Click the first non-"All" chip.
    const chips = page.getByTestId(/^category-chip-(?!count-)/);
    const chipCount = await chips.count();
    expect(chipCount).toBeGreaterThan(1);

    let narrowed = false;
    for (let i = 0; i < chipCount; i++) {
      const chip = chips.nth(i);
      const testId = await chip.getAttribute("data-testid");
      if (!testId || testId === "category-chip-all") continue;
      await chip.click();
      await page.waitForURL(/category=/);
      const after = await page.getByTestId(/^writing-card-/).count();
      if (after !== articlesBefore && after > 0) {
        narrowed = true;
        break;
      }
    }
    expect(narrowed, "selecting a category chip should change the visible card count").toBe(true);
  });
});
