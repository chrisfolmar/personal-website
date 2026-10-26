import { describe, it, expect } from "vitest";
import {
  buildBlogPostingJsonLd,
  buildCaseStudyArticleJsonLd,
  buildProfilePageJsonLd,
  getAbsoluteURL,
  getCanonicalURL,
  PRIMARY_DOMAIN,
} from "../../client/src/lib/metadata/seo";
import { renderSsrHead } from "../../client/src/lib/metadata/renderHead";
import type { BlogPost, CaseStudy } from "../../client/src/types";
import { blogPosts } from "../../client/src/lib/data";
import {
  ABOUT_METADATA,
  CASE_STUDIES_METADATA,
  CONTACT_METADATA,
  HOME_METADATA,
  NOW_METADATA,
  RESUME_METADATA,
  SERVICES_METADATA,
  SERVICES_TITLE,
  SERVICES_DESCRIPTION,
  WRITING_METADATA,
  caseStudyDetailMetadata,
} from "../../client/src/lib/metadata/routes";
import { caseStudies } from "../../client/src/lib/data";

const samplePost: BlogPost = {
  id: 42,
  title: "On <Operating> Models",
  excerpt: "What it really takes to run a team well.",
  content: "<p>body</p>",
  date: "2026-01-15",
  category: "Leadership",
  coverImage: "/cover.png",
  readTime: "5 min",
};

const sampleStudy: CaseStudy = {
  slug: "team-gsd",
  title: "Team GSD",
  summary: "Standing up an AI transformation team.",
  tools: ["LangChain", "TypeScript"],
} as unknown as CaseStudy;

describe("services search metadata", () => {
  it("keeps the service and primary location in concise search snippets", () => {
    expect(SERVICES_TITLE.length).toBeLessThanOrEqual(60);
    expect(SERVICES_TITLE).toContain("Web Design");
    expect(SERVICES_TITLE).toContain("Seacoast NH");
    expect(SERVICES_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(SERVICES_DESCRIPTION).toContain("Seacoast NH small businesses");
    expect(SERVICES_DESCRIPTION).toContain("free discovery call");
  });

  it("emits the concise title and description in the public services head", () => {
    const head = renderSsrHead(SERVICES_METADATA);
    expect(head).toContain(`<title>${SERVICES_TITLE}</title>`);
    expect(head).toContain(
      `<meta name="description" content="${SERVICES_DESCRIPTION}"`,
    );
  });
});

describe("seo url helpers", () => {
  it("builds canonical urls on the primary domain", () => {
    expect(getCanonicalURL("/about")).toBe(`${PRIMARY_DOMAIN}/about`);
    expect(getCanonicalURL("/")).toBe(`${PRIMARY_DOMAIN}/`);
  });

  it("getAbsoluteURL passes through absolute urls", () => {
    expect(getAbsoluteURL("https://other.example/foo")).toBe("https://other.example/foo");
  });
});

describe("buildBlogPostingJsonLd", () => {
  it("produces a BlogPosting node with the right shape", () => {
    const ld = buildBlogPostingJsonLd(samplePost);
    expect(ld["@type"]).toBe("BlogPosting");
    expect(ld.headline).toBe(samplePost.title);
    expect(ld.url).toBe(`${PRIMARY_DOMAIN}/blog/${samplePost.id}`);
    // Author is a reference to the canonical Person @id declared on
    // the home page, not an inline Person.
    expect(ld.author["@id"]).toBe(`${PRIMARY_DOMAIN}/#person`);
    expect(ld.image).toContain("/cover.png");
  });

  it("uses the original publication as canonical for the 2024 feedback article", () => {
    const feedbackPost = blogPosts.find((post) => post.id === 6);
    expect(feedbackPost?.externalUrl).toBe(
      "https://builders.fullscript.com/posts/elevating-your-team-through-effective-feedback-insights-from-a-fullscript-technical-lead",
    );
    expect(feedbackPost?.content).toBeUndefined();

    if (!feedbackPost) throw new Error("Expected the feedback article fixture");
    const ld = buildBlogPostingJsonLd(feedbackPost);
    expect(ld.url).toBe(feedbackPost?.externalUrl);
  });
});

describe("buildCaseStudyArticleJsonLd", () => {
  it("produces an Article node with the right slug url", () => {
    const ld = buildCaseStudyArticleJsonLd(sampleStudy);
    expect(ld["@type"]).toBe("Article");
    expect(ld.url).toBe(`${PRIMARY_DOMAIN}/case-studies/team-gsd`);
    expect(ld.about).toEqual(sampleStudy.tools);
  });
});

describe("buildProfilePageJsonLd", () => {
  it("returns a ProfilePage with the correct path", () => {
    const ld = buildProfilePageJsonLd("/resume", "Resume", "desc");
    expect(ld["@type"]).toBe("ProfilePage");
    expect(ld.url).toBe(`${PRIMARY_DOMAIN}/resume`);
    expect(ld.mainEntity["@type"]).toBe("Person");
  });
});

describe("renderSsrHead html escaping", () => {
  it("escapes HTML in title and description", () => {
    const head = renderSsrHead({
      title: 'Hello <script>"x"</script>',
      description: "5 < 6 & 'safe'",
      path: "/",
    });
    expect(head).toContain("&lt;script&gt;");
    expect(head).not.toMatch(/<title>.*<script>/);
    expect(head).toContain("&amp;");
    expect(head).toContain("&#39;");
    expect(head).toContain("&quot;");
  });

  it("includes canonical, og, and twitter tags", () => {
    const head = renderSsrHead({
      title: "T",
      description: "D",
      path: "/about",
    });
    expect(head).toContain('<link rel="canonical"');
    expect(head).toMatch(/property="og:title"/);
    expect(head).toMatch(/name="twitter:card"/);
    expect(head).toContain('property="og:image:width" content="1200"');
    expect(head).toContain('property="og:image:height" content="630"');
  });

  it("preloads the home portrait in the crawler-visible head", () => {
    const head = renderSsrHead(HOME_METADATA);
    expect(head).toContain(
      'rel="preload" as="image" href="/assets/images/about-work-800.avif"',
    );
    expect(head).toContain('fetchpriority="high"');
  });

  it("gives major shared pages distinct social titles and descriptions", () => {
    const pages = [
      HOME_METADATA,
      CASE_STUDIES_METADATA,
      caseStudyDetailMetadata(
        caseStudies.find(
          (study) => study.slug === "team-gsd-ai-transformation",
        )!,
      ),
      WRITING_METADATA,
      ABOUT_METADATA,
      RESUME_METADATA,
      CONTACT_METADATA,
      NOW_METADATA,
    ];

    expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.description)).size).toBe(
      pages.length,
    );

    for (const page of pages) {
      const head = renderSsrHead(page);
      expect(head).toMatch(/property="og:title" content="[^"]+"/);
      expect(head).toMatch(/property="og:description" content="[^"]+"/);
      expect(head).toMatch(/property="og:image:alt" content="[^"]+"/);
      expect(head).toMatch(/property="og:image:width" content="1200"/);
      expect(head).toMatch(/property="og:image:height" content="630"/);
    }
  });

  it("escapes JSON-LD < and > to avoid breaking the script tag", () => {
    const head = renderSsrHead({
      title: "T",
      description: "D",
      path: "/",
      jsonLd: { "@type": "Person", name: "<script>alert(1)</script>" },
    });
    expect(head).toContain('<script type="application/ld+json"');
    expect(head).not.toMatch(/<script>alert\(1\)<\/script>/);
    expect(head).toContain("\\u003cscript\\u003e");
  });
});
