// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express, { type Express } from "express";
import request from "supertest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { blogPosts, caseStudies, projects } from "../../client/src/lib/data";
import {
  blogPostMetadata,
  buildWritingIndexJsonLd,
  projectIdSegment,
  resolvePageRoute,
} from "../../client/src/lib/metadata/routes";
import { getBlogPostUrl, PRIMARY_DOMAIN } from "../../client/src/lib/metadata/seo";
import { renderSsrHead } from "../../client/src/lib/metadata/renderHead";
import { buildSitemapEntries } from "../../server/sitemap";
import { render } from "../../client/src/entry-server";
import { JSDOM } from "jsdom";
import DOMPurify from "isomorphic-dompurify";

// Exercise the actual development fallback without starting Vite's HMR server.
vi.mock("vite", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vite")>()),
  createServer: vi.fn(async () => ({
    middlewares: (_req: unknown, _res: unknown, next: () => void) => next(),
    transformIndexHtml: async (_url: string, html: string) => html,
    ssrFixStacktrace: () => {},
    ssrLoadModule: async () => ({ render }),
  })),
}));
vi.mock("../../server/mail-service", () => ({
  sendContactFormEmail: async () => ({ sent: true }),
}));

const { registerRoutes } = await import("../../server/routes");
const { serveStatic, setupVite } = await import("../../server/vite");
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "page-routing-"));
fs.writeFileSync(
  path.join(fixture, "index.html"),
  '<html><head><!--ssr-head--></head><body><div id="root"><!--ssr-body--></div></body></html>',
);
fs.writeFileSync(path.join(fixture, "asset.txt"), "static asset");
afterAll(() => fs.rmSync(fixture, { recursive: true, force: true }));

const missingPaths = [
  "/does-not-exist",
  "/not-found",
  "/404",
  "/blog/999999",
  "/blog/4junk",
  "/blog/04",
  "/blog/4/extra",
  "/case-studies/missing",
  "/project/missing",
  "/assets/missing.png",
];

describe.each(["development", "production"])("%s HTTP page handling", (mode) => {
  let app: Express;
  beforeAll(async () => {
    app = express();
    const server = await registerRoutes(app);
    if (mode === "development") await setupVite(app, server);
    else serveStatic(app, fixture, render);
  });

  it("returns 200 for all sitemap pages and other known routes", async () => {
    const paths = new Set([
      ...buildSitemapEntries().map((entry) => new URL(entry.loc).pathname),
      "/sitemap",
      ...blogPosts.filter((post) => !post.externalUrl).map((post) => `/blog/${post.id}`),
      ...caseStudies.map((study) => `/case-studies/${study.slug}`),
      ...projects.map((project) => `/project/${projectIdSegment(project)}`),
    ]);
    for (const url of paths) {
      const response = await request(app).get(url);
      expect(response.status, url).toBe(200);
      expect(response.text, url).not.toContain("<title>Page Not Found");
      const dom = new JSDOM(response.text, { url: PRIMARY_DOMAIN });
      const document = dom.window.document;
      expect(document.querySelector("#root main h1")?.textContent?.trim(), url).toBeTruthy();
      expect(document.querySelector("#root header a[href='/services']"), url).not.toBeNull();
      expect(document.querySelector("#root footer a[href='/sitemap']"), url).not.toBeNull();
      expect(document.querySelector("#root main")?.textContent?.length, url).toBeGreaterThan(200);
      expect(document.querySelector("#root [style*='opacity:0']"), url).toBeNull();
      expect(document.querySelector("#root img.opacity-0"), url).toBeNull();
      dom.window.close();
    }
  });

  it("includes complete local articles, cover images and related links in raw HTML", async () => {
    for (const post of blogPosts.filter((post) => !post.externalUrl)) {
      const response = await request(app).get(`/blog/${post.id}`);
      const dom = new JSDOM(response.text, { url: PRIMARY_DOMAIN });
      const document = dom.window.document;
      expect(document.querySelector("h1")?.textContent).toBe(post.title);
      const expected = new JSDOM(DOMPurify.sanitize(post.content!));
      expect(document.querySelector(".prose")?.textContent?.trim()).toBe(
        expected.window.document.body.textContent?.trim(),
      );
      expect(document.querySelector("article img")?.getAttribute("src")).toBeTruthy();
      expect(
        document.querySelector("article a[href^='/blog/'], article a[href^='/case-studies/']"),
      ).not.toBeNull();
      expected.window.close();
      dom.window.close();
    }
  });

  it("renders full case-study sections and a route-specific canonical", async () => {
    for (const study of caseStudies) {
      const response = await request(app).get(`/case-studies/${study.slug}/?source=crawler`);
      const dom = new JSDOM(response.text, { url: PRIMARY_DOMAIN });
      const document = dom.window.document;
      expect(document.querySelector("h1")?.textContent).toBe(study.title);
      expect(document.querySelector("main")?.textContent).toContain(study.summary);
      expect(document.querySelector("link[rel='canonical']")?.getAttribute("href")).toBe(
        `${PRIMARY_DOMAIN}/case-studies/${study.slug}`,
      );
      dom.window.close();
    }
  });

  it.each(missingPaths)("returns a real 404 and not-found metadata for %s", async (url) => {
    const response = await request(app).get(`${url}?utm_source=test`);
    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.text).toContain("<title>Page Not Found | Chris Folmar</title>");
    expect(response.text).not.toContain('type="application/ld+json"');
    expect(response.text).toContain("That page isn");
    expect((await request(app).head(url)).status).toBe(404);
  });

  it("permanently redirects every external post for GET, HEAD, trailing slash and query URLs", async () => {
    const external = blogPosts.filter((post) => post.externalUrl);
    expect(external.length).toBeGreaterThan(0);
    for (const post of external) {
      for (const url of [
        `/blog/${post.id}`,
        `/blog/${post.id}/?utm_source=test`,
        `/blog/${post.id}///`,
      ]) {
        for (const method of ["get", "head"] as const) {
          const response = await request(app)[method](url);
          expect(response.status).toBe(301);
          expect(response.headers.location).toBe(post.externalUrl);
          expect(response.text ?? "").not.toContain('rel="canonical"');
        }
      }
    }
  });

  it("keeps missing trailing-slash routes at 404 and known ones at 200", async () => {
    expect((await request(app).get("/writing/?q=test")).status).toBe(200);
    expect((await request(app).get("/case-studies/missing/")).status).toBe(404);
  });

  if (mode === "production") {
    it("still serves existing static assets", async () => {
      const response = await request(app).get("/asset.txt");
      expect(response.status).toBe(200);
      expect(response.text).toBe("static asset");
    });
  }
});

describe("canonical and structured-data alignment", () => {
  it("uses each article's actual publication URL throughout the writing index", () => {
    const jsonLd = buildWritingIndexJsonLd(blogPosts);
    jsonLd.mainEntity.itemListElement.forEach((entry: any, index: number) => {
      const url = getBlogPostUrl(blogPosts[index]);
      expect(entry.url).toBe(url);
      expect(entry.item.url).toBe(url);
      expect(entry.item["@id"]).toBe(url);
      expect(entry.item.mainEntityOfPage["@id"]).toBe(url);
    });
  });

  it("aligns external canonical, social URL and BlogPosting entity", () => {
    for (const post of blogPosts.filter((post) => post.externalUrl)) {
      const metadata = blogPostMetadata(post);
      const head = renderSsrHead(metadata);
      expect(head).toContain(`<link rel="canonical" href="${post.externalUrl}"`);
      expect(head).toContain(`property="og:url" content="${post.externalUrl}"`);
      expect(head).not.toContain(`${PRIMARY_DOMAIN}/blog/${post.id}`);
      expect(resolvePageRoute(`/blog/${post.id}`)).toMatchObject({
        status: 301,
        redirectUrl: post.externalUrl,
      });
    }
  });
});
