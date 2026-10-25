import { test, expect } from "@playwright/test";
import { projects, caseStudies, visibleBlogPosts } from "../../client/src/lib/data";
import { projectIdSegment } from "../../client/src/lib/metadata/routes";

const internalPosts = visibleBlogPosts.filter((post) => !post.externalUrl);
const routes = [
  "/", "/resume", "/about", "/contact", "/beliefs", "/case-studies",
  "/now", "/services", "/writing", "/sitemap",
  ...caseStudies.map((study) => `/case-studies/${study.slug}`),
  ...internalPosts.map((post) => `/blog/${post.id}`),
  ...projects.map((project) => `/project/${projectIdSegment(project)}`),
];

test.describe("content structure and discovery", () => {
  for (const route of routes) {
    test(`${route} has exactly one main H1`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator("main h1")).not.toBeEmpty();
    });
  }

  test("all indexed projects are linked from the HTML sitemap", async ({ page, request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    await page.goto("/sitemap");
    for (const project of projects) {
      const href = `/project/${projectIdSegment(project)}`;
      expect(xml).toContain(`https://chrisfolmar.com${href}</loc>`);
      await expect(page.locator(`main a[href="${href}"]`)).toHaveText(project.title);
    }
    await expect(page.locator("footer a[href='/sitemap']")).toHaveCount(1);
  });

  test("Services links to restaurant and therapist examples and back navigation reaches the project list", async ({ page }) => {
    await page.goto("/services");
    const examples = projects.filter((project) =>
      project.tags.some((tag) => ["Food & Beverage", "Hospitality", "Professional Services"].includes(tag)),
    );
    expect(examples).toHaveLength(4);
    for (const project of examples) {
      await expect(page.locator(`main a[href="/project/${projectIdSegment(project)}"]`)).toHaveText(project.title);
    }
    const project = examples[0];
    await page.getByRole("link", { name: project.title, exact: true }).click();
    await expect(page.locator("main h1")).toHaveText(project.title);
    const back = page.getByRole("link", { name: "Back to Projects" });
    await expect(back).toHaveAttribute("href", "/sitemap#projects");
    await back.click();
    await expect(page).toHaveURL(/\/sitemap#projects$/);
    await expect(page.getByRole("heading", { name: "Projects", exact: true })).toBeInViewport();
  });
});
