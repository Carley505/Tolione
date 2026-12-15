import type { Metadata } from "next";
import {
  CONFIRMED_CONTACT,
  getSiteUrl,
  SITE_LEGAL_NAME,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/site-config";

export interface PageMetadataOptions {
  /** Page title (without site suffix unless `absoluteTitle` is true). */
  title: string;
  description: string;
  /** Route path starting with "/", e.g. "/" or "/services". */
  path: string;
  /** Use exact title without Next.js `%s | Tolione GS` template. */
  absoluteTitle?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
}

export function getCanonicalUrl(path: string): string {
  const baseUrl = getSiteUrl();
  const normalizedPath = path === "/" ? "/" : path.startsWith("/") ? path : `/${path}`;
  return normalizedPath === "/" ? baseUrl : `${baseUrl}${normalizedPath}`;
}

export function buildPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
  type = "website",
  publishedTime,
}: PageMetadataOptions): Metadata {
  const canonicalUrl = getCanonicalUrl(path);
  const socialTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type,
      locale: "en_US",
      url: canonicalUrl,
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
    },
  };
}

/**
 * Safely serializes structured data for inline `<script type="application/ld+json">`
 * by escaping `<` to prevent script-tag breakout.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

export function buildOrganizationJsonLd(): Record<string, unknown> {
  const baseUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${baseUrl}/#organization`,
    name: SITE_NAME,
    legalName: SITE_LEGAL_NAME,
    url: baseUrl,
    logo: `${baseUrl}/brand/tolione-logo-navy.jpg`,
    slogan: SITE_TAGLINE,
    description:
      "Accurate bookkeeping, grant writing and compliance, and practical management support for small and mid-sized nonprofits and growing businesses in North America and East Africa.",
    ...(CONFIRMED_CONTACT.email ? { email: CONFIRMED_CONTACT.email } : {}),
    ...(CONFIRMED_CONTACT.phone ? { telephone: CONFIRMED_CONTACT.phone } : {}),
    areaServed: [
      { "@type": "Country", name: "United States" },
      { "@type": "Country", name: "Canada" },
      { "@type": "Country", name: "Kenya" },
    ],
    serviceType: [
      "Nonprofit Bookkeeping & Fund Accounting",
      "Grant Research, Writing & Compliance",
      "Nonprofit Management & Governance Support",
    ],
    availableLanguage: "English",
  };
}

export function buildWebSiteJsonLd(): Record<string, unknown> {
  const baseUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${baseUrl}/#website`,
    name: SITE_NAME,
    url: baseUrl,
    description:
      "Grants, bookkeeping, and management support for mission-driven organisations in North America and East Africa.",
    publisher: {
      "@id": `${baseUrl}/#organization`,
    },
  };
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export function buildFaqJsonLd(faqs: readonly FaqEntry[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbJsonLd(
  items: readonly BreadcrumbItem[]
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: getCanonicalUrl(item.path),
    })),
  };
}

export function buildArticleJsonLd(options: {
  title: string;
  description: string;
  slug: string;
  publishedAt?: string;
}): Record<string, unknown> {
  const baseUrl = getSiteUrl();
  const url = getCanonicalUrl(`/resources/${options.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: options.title,
    description: options.description,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    ...(options.publishedAt ? { datePublished: options.publishedAt } : {}),
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: baseUrl,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: baseUrl,
      logo: {
        "@type": "ImageObject",
        url: `${baseUrl}/brand/tolione-logo-navy.jpg`,
      },
    },
  };
}
