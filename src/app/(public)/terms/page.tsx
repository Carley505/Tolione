import type { Metadata } from "next";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { buildPageMetadata } from "@/lib/seo";
import { SITE_LEGAL_NAME } from "@/lib/site-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Terms of Use",
  description: "Website terms of use for Tolione GS.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <article className="bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          Terms of Use
        </h1>
        <p className="mt-3 text-sm text-muted-ink">
          Last updated: December 2026 &middot; {SITE_LEGAL_NAME}
        </p>

        <div className="mt-10 space-y-8 text-base leading-relaxed text-ink">
          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              1. Informational purpose only
            </h2>
            <p>
              Content on this website, including guides and resource articles, is
              provided for general informational purposes and does not constitute
              legal, tax, investment, or licensed public accounting advice.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              2. No guarantee of grant awards or licensed services
            </h2>
            <p>
              Submitting a discovery-call enquiry does not create a client
              engagement. All client services are governed exclusively by a
              signed written engagement agreement. Grant funding decisions rest
              solely with third-party funders, and {SITE_LEGAL_NAME} makes no
              guarantee of funding outcomes.
            </p>
            <p>
              Unless expressly confirmed in a written agreement, Tolione GS does
              not provide licensed audit opinions, tax filing, or legal
              representation.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              3. Acceptable use &amp; intellectual property
            </h2>
            <p>
              The Tolione GS name, logo mark, and website materials remain the
              property of {SITE_LEGAL_NAME} and may not be republished, altered,
              or used for automated scraping without prior written permission.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              4. Governing law &amp; contact
            </h2>
            <PlaceholderNotice
              label="[ADD GOVERNING JURISDICTION & LEGAL CONTACT]"
              description="Confirm governing state/country and official legal notice contact details during legal review."
            />
          </section>
        </div>
      </div>
    </article>
  );
}
