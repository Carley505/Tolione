import type { Metadata } from "next";
import { Suspense } from "react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { ResourceBrowser } from "@/components/resources/resource-browser";
import { CtaBanner } from "@/components/sections/cta-banner";
import {
  HERO_BADGE_STYLE,
  HeroBackdrop,
} from "@/components/sections/hero-backdrop";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { getPublishedResources } from "@/lib/resources";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Resources",
  description:
    "Practical guides and articles on nonprofit grant readiness, restricted fund bookkeeping, and board reporting.",
  path: "/resources",
});

async function ResourcesCatalog() {
  const resources = await getPublishedResources();
  return <ResourceBrowser items={resources} />;
}

export default function ResourcesPage() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Resources", path: "/resources" },
        ])}
      />
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <HeroBackdrop
          src="/images/hero-resources.webp"
          motifs={
            <MotifBackdrop
              tone="dark"
              variant="motif-6"
              className="absolute -right-16 -top-16 h-72 w-72"
            />
          }
        />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge
            variant="dark"
            className="eyebrow-label backdrop-blur-xs"
            style={HERO_BADGE_STYLE}
          >
            Resources
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Plain-language guides on grants, books, and governance
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Practical guides and templates for nonprofit leaders who manage
            money, grants, and boards with small teams.
          </p>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <p className="py-8 text-sm text-muted-ink">Loading guides and articles...</p>
            }
          >
            <ResourcesCatalog />
          </Suspense>

          <div className="mt-12">
            <PlaceholderNotice
              label="[ADD FREE GRANT BUDGET TEMPLATE (EXCEL) & GUIDE PDFS]"
              description="Attach the ready-to-use Excel grant budget template and approved PDF checklists when ready. Gated email delivery requires a subscriber table, email template, and unsubscribe workflow."
            />
          </div>
        </div>
      </section>

      <CtaBanner
        title="Want tailored feedback on your grant readiness or books?"
        description="Book a discovery call to walk through your current systems and upcoming reporting cycle."
      />
    </>
  );
}
