import { test, expect, type Page } from "@playwright/test";

// Guards the visitor-action analytics events. Click events depend on
// `data-track` attributes read by one document listener (see
// client/src/lib/analytics.ts), so a markup refactor that drops an
// attribute would otherwise go unnoticed until the numbers fall to zero.

type TrackedEvent = { name: string; data: Record<string, unknown> | undefined };

async function trackEvents(page: Page): Promise<TrackedEvent[]> {
  const events: TrackedEvent[] = [];
  await page.exposeFunction("__recordUmami", (name: string, data?: Record<string, unknown>) => {
    events.push({ name, data });
  });
  await page.addInitScript(() => {
    (window as unknown as { umami: unknown }).umami = {
      track: (name: string, data?: unknown) =>
        (window as unknown as { __recordUmami: (n: string, d?: unknown) => void }).__recordUmami(
          name,
          data,
        ),
    };
    // Keep external / mailto navigations from leaving the page. This runs
    // after the site's capture-phase tracker, so events still fire.
    document.addEventListener("click", (event) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (/^(https?:)?\/\//i.test(href) || href.startsWith("mailto:")) {
        event.preventDefault();
      }
    });
  });
  return events;
}

/** SSR markup is visible before React hydrates; wait for it to settle. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function expectEvent(
  events: TrackedEvent[],
  name: string,
  data: Record<string, unknown>,
) {
  await expect
    .poll(() => events.find((e) => e.name === name)?.data ?? null, {
      message: `expected analytics event ${name}`,
    })
    .toMatchObject(data);
}

test.describe("smoke: analytics events", () => {
  test("contact_cta_clicked fires from the hero", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/");
    await page.locator('[data-track="contact_cta_clicked"][data-track-location="hero"]').click();
    await expectEvent(events, "contact_cta_clicked", { location: "hero" });
  });

  test("email_link_clicked fires on the contact page", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/contact");
    await page
      .locator('a[href^="mailto:"][data-track="email_link_clicked"][data-track-location="contact_page"]')
      .click();
    await expectEvent(events, "email_link_clicked", { location: "contact_page" });
  });

  test("theme_toggled fires from the header toggle", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/");
    await page.locator("#theme-toggle, #mobile-theme-toggle").filter({ visible: true }).first().click();
    await expectEvent(events, "theme_toggled", {
      mode: expect.stringMatching(/^(dark|light)$/),
      location: expect.stringMatching(/^header/),
    });
  });

  test("writing_category_selected fires when a category chip is chosen", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/writing");
    const chips = page.getByTestId(/^category-chip-(?!count-|all$)/);
    expect(await chips.count()).toBeGreaterThan(0);
    await chips.first().click();
    await expectEvent(events, "writing_category_selected", {
      category: expect.any(String),
    });
  });

  test("external_article_opened fires for external writing", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/writing");
    await page.getByTestId(/^writing-card-external-/).first().click();
    await expectEvent(events, "external_article_opened", {
      article_id: expect.any(String),
      publication: expect.any(String),
      location: expect.any(String),
    });
  });

  test("case_study_card_clicked fires from a case study card", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/case-studies");
    await page.locator('a[data-track="case_study_card_clicked"]').first().click();
    await expectEvent(events, "case_study_card_clicked", {
      slug: expect.any(String),
      location: expect.any(String),
    });
  });

  test("client_site_clicked fires from a project detail page", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/project/jennifer-mello-licsw-trauma-therapy");
    await page.locator('a[data-track="client_site_clicked"]').first().click();
    await expectEvent(events, "client_site_clicked", {
      project: "jennifer-mello-licsw-trauma-therapy",
      location: "project_detail",
    });
  });

  test("not_found_viewed fires on an unknown path", async ({ page }) => {
    const events = await trackEvents(page);
    await open(page, "/this-page-does-not-exist");
    await expectEvent(events, "not_found_viewed", { path: "/this-page-does-not-exist" });
  });
});
