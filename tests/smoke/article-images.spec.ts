import { test, expect } from "@playwright/test";
import sharp from "sharp";

const covers = [
  { id: 1, name: "wordpress-small-business" },
  { id: 2, name: "minimum-cost-approach" },
  { id: 3, name: "healthcare-websites" },
  { id: 5, name: "perfect-balance" },
];

test.describe("article cover delivery", () => {
  for (const { id, name } of covers) {
    test(`${name}: all format and width candidates are valid, small images`, async ({
      request,
    }) => {
      for (const format of ["avif", "webp", "jpg"]) {
        for (const width of [480, 800, 1024]) {
          const response = await request.get(`/images/blog/${name}-${width}.${format}`);
          expect(response.ok()).toBe(true);
          expect(response.headers()["content-type"]).toBe(
            `image/${format === "jpg" ? "jpeg" : format}`,
          );
          const body = await response.body();
          expect(body.byteLength).toBeLessThan(300_000);
          expect((await sharp(body).metadata()).width).toBe(width);
        }
      }
    });

    for (const viewportWidth of [390, 1280]) {
      test(`${name}: responsive cover at ${viewportWidth}px never requests the original`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: viewportWidth, height: 900 });
        const pngRequests: string[] = [];
        page.on("request", (request) => {
          if (request.resourceType() === "image" && request.url().includes(`${name}.png`)) {
            pngRequests.push(request.url());
          }
        });
        await page.goto(`/blog/${id}`);
        const picture = page.locator("article picture").first();
        const image = picture.locator("img");
        await expect(image).toBeVisible();
        await expect(image).toHaveAttribute("alt", await page.locator("h1").innerText());
        await expect(image).toHaveCSS("object-position", "50% 0%");
        await expect(image).toHaveAttribute("src", `/images/blog/${name}-1024.jpg`);
        for (const format of ["avif", "webp", "jpg"]) {
          const candidate =
            format === "jpg" ? image : picture.locator(`source[type="image/${format}"]`);
          await expect(candidate).toHaveAttribute(
            "srcset",
            [480, 800, 1024]
              .map((width) => `/images/blog/${name}-${width}.${format} ${width}w`)
              .join(", "),
          );
          await expect(candidate).toHaveAttribute("sizes", "(min-width: 768px) 768px, 100vw");
        }
        await expect
          .poll(() =>
            image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
          )
          .toBe(true);
        const selectedWidth = viewportWidth < 768 ? 480 : 800;
        expect(await image.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(
          new RegExp(`${name}-${selectedWidth}\\.avif$`),
        );
        expect(pngRequests).toEqual([]);
      });
    }
  }
});
