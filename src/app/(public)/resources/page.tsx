import type { Metadata } from "next";
import { Suspense } from "react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { ResourceBrowser } from "@/components/resources/resource-browser";
import { CtaBanner } from "@/components/sections/cta-banner";
import { Badge } from "@/components/ui/badge";
import { getPublishedResources } from "@/lib/resources";

export const metadata: Metadata = {
  title: "Resources",
  description:
    "Practical guides and articles on nonprofit grant readiness, restricted fund bookkeeping, and board reporting.",
};

async function ResourcesCatalog() {
  const resources = await getPublishedResources();
  return <ResourceBrowser items={resources} />;
}

export default function ResourcesPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <MotifBackdrop tone="dark" className="absolute -right-24 -top-20 h-72 w-72" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge variant="dark" className="eyebrow-label">
            Resources
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Plain-language guides on grants, books, and governance
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Practical checklists and articles designed for community nonprofit
            leaders and teams. Downloadable guides and additional articles will
            expand through our portal in upcoming phases.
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
              label="[ADD DOWNLOADABLE GUIDE PDFS]"
              description="Attach approved PDF checklists and templates when ready; dynamic admin publishing connects in the portal rollout."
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
