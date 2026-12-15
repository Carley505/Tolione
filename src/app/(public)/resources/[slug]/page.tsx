import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { CtaBanner } from "@/components/sections/cta-banner";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { getAllResources, getPublishedResourceBySlug } from "@/lib/resources";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from "@/lib/seo";

interface ResourceDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllResources().map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: ResourceDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = await getPublishedResourceBySlug(slug);
  if (!item) {
    return { title: "Resource Not Found" };
  }
  return buildPageMetadata({
    title: item.title,
    description: item.summary,
    path: `/resources/${slug}`,
    type: "article",
    publishedTime: item.publishedAtIso,
  });
}

async function ResourceDetailContent({
  params,
}: ResourceDetailPageProps) {
  const { slug } = await params;
  const item = await getPublishedResourceBySlug(slug);

  if (!item) {
    notFound();
  }

  return (
    <article className="bg-white py-14 sm:py-20">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Resources", path: "/resources" },
          { name: item.title, path: `/resources/${slug}` },
        ])}
      />
      <JsonLd
        data={buildArticleJsonLd({
          title: item.title,
          description: item.summary,
          slug,
          publishedAt: item.publishedAtIso,
        })}
      />
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Link
          href="/resources"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-strong hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to all resources
        </Link>

        <header className="mt-6 border-b border-border-soft pb-8">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="blue">{item.category}</Badge>
            <span className="text-xs font-medium text-muted-ink">
              {item.kind} &middot; {item.readingTime}
            </span>
          </div>
          <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight text-navy sm:text-4xl">
            {item.title}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-ink">
            {item.summary}
          </p>
        </header>

        <div className="mt-10 space-y-10">
          {item.sections.map((section, sIdx) => (
            <section key={`${section.heading}-${sIdx}`} className="space-y-4">
              <h2 className="font-heading text-2xl font-semibold text-navy">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph, pIdx) => (
                <p
                  key={`${sIdx}-${pIdx}`}
                  className="text-base leading-relaxed text-ink"
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2.5 rounded-xl bg-mist p-6">
                  {section.bullets.map((bullet, bIdx) => (
                    <li
                      key={`${sIdx}-b-${bIdx}`}
                      className="flex items-start gap-2.5 text-sm text-ink"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {item.downloadPlaceholderLabel && (
            <PlaceholderNotice
              label={item.downloadPlaceholderLabel}
              description="Upload the final PDF guide file here before enabling downloads in production."
            />
          )}
        </div>
      </div>
    </article>
  );
}

export default function ResourceDetailPage({
  params,
}: ResourceDetailPageProps) {
  return (
    <>
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-muted-ink sm:px-6 lg:px-8">
            Loading article...
          </div>
        }
      >
        <ResourceDetailContent params={params} />
      </Suspense>

      <CtaBanner
        title="Ready to put these practices to work?"
        description="Schedule a discovery call to discuss grant readiness, restricted fund bookkeeping, or board reporting."
      />
    </>
  );
}
