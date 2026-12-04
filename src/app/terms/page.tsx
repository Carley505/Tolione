import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { SITE_LEGAL_NAME } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Terms of Use (Draft)",
  description:
    "Draft website terms of use for Tolione GS pending formal legal review.",
};

export default function TermsPage() {
  return (
    <article className="bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Badge variant="draft">Draft — Pending Legal Review</Badge>
        <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          Terms of Use (Draft)
        </h1>
        <p className="mt-3 text-sm text-muted-ink">
          Last drafted: December 2026 &middot; {SITE_LEGAL_NAME}
        </p>

        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950"
        >
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <p>
            <strong>Notice:</strong> These Terms of Use are a preliminary draft
            prepared for review by legal counsel prior to production launch.
          </p>
        </div>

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
