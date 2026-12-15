import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildPageMetadata,
  getCanonicalUrl,
  serializeJsonLd,
} from "@/lib/seo";

describe("SEO helpers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("builds normalized canonical URLs and page-specific social metadata", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tolione.vercel.app/");

    expect(getCanonicalUrl("/")).toBe("https://tolione.vercel.app");
    expect(getCanonicalUrl("/services")).toBe("https://tolione.vercel.app/services");

    const meta = buildPageMetadata({
      title: "Services",
      description: "Nonprofit books, grants, and management.",
      path: "/services",
    });

    expect(meta.alternates?.canonical).toBe("https://tolione.vercel.app/services");
    expect(meta.openGraph?.url).toBe("https://tolione.vercel.app/services");
    expect(meta.openGraph?.title).toBe("Services | Tolione GS");
    expect(meta.twitter?.title).toBe("Services | Tolione GS");
  });

  it("escapes < characters when serializing JSON-LD", () => {
    const serialized = serializeJsonLd({
      headline: "</script><script>alert(1)</script>",
    });
    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script>");
  });

  it("produces valid Schema.org structures for organization, FAQ, breadcrumbs, and articles", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tolione.vercel.app");

    const org = buildOrganizationJsonLd();
    expect(org["@type"]).toBe("ProfessionalService");
    expect(org.email).toBe("oloootienoe@gmail.com");
    expect(org.telephone).toBe("+254 714 350 851");

    const faq = buildFaqJsonLd([{ question: "Q1?", answer: "A1." }]);
    expect(faq["@type"]).toBe("FAQPage");
    expect(Array.isArray(faq.mainEntity)).toBe(true);

    const crumbs = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Clients & Impact", path: "/clients" },
    ]);
    expect(crumbs["@type"]).toBe("BreadcrumbList");

    const article = buildArticleJsonLd({
      title: "Grant Budget Guide",
      description: "How to build a grant budget.",
      slug: "how-to-build-your-first-grant-budget",
      publishedAt: "2026-12-15T00:00:00.000Z",
    });
    expect(article["@type"]).toBe("Article");
    expect(article.datePublished).toBe("2026-12-15T00:00:00.000Z");
  });
});
