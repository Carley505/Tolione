import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { SITE_LEGAL_NAME } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Privacy Policy (Draft)",
  description:
    "Draft privacy notice for Tolione GS pending formal legal review across Kenya, United States, and Canadian privacy laws.",
};

export default function PrivacyPage() {
  return (
    <article className="bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Badge variant="draft">Draft — Pending Legal Review</Badge>
        <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          Privacy Policy (Draft)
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
          <div className="space-y-1">
            <p className="font-semibold">
              Notice: This Privacy Policy is a preliminary draft for legal review.
            </p>
            <p>
              Before production launch, qualified counsel must review obligations
              under Kenya&apos;s Data Protection Act (2019), applicable United
              States federal and state privacy laws, and Canadian federal and
              provincial privacy legislation (including PIPEDA).
            </p>
          </div>
        </div>

        <div className="mt-10 space-y-8 text-base leading-relaxed text-ink">
          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              1. Information collected on this public website
            </h2>
            <p>
              When you submit a discovery-call enquiry or a contractor
              application, we collect only the contact, organisation, and
              professional background details you enter into the form (such as
              your name, work email, country, time zone, service interests, and
              written notes).
            </p>
            <p>
              Please do not submit bank account numbers, payment card details,
              or government-issued identification numbers through public website
              forms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              2. How information is used and protected
            </h2>
            <p>
              Enquiry details are used to evaluate fit and respond to your
              discovery-call request. Contractor applications are used solely to
              evaluate suitability for project work and mentoring cohorts.
            </p>
            <p>
              Submissions are persisted using server-side access controls with
              deny-by-default database Row Level Security policies and
              role-restricted internal access.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              3. Cross-border operations &amp; legal review items
            </h2>
            <p>
              Because {SITE_LEGAL_NAME} serves organisations and collaborates with
              professionals across the United States, Canada, and Kenya, personal
              data may be processed across jurisdictions using cloud
              infrastructure providers (including hosting, database, and email
              delivery vendors).
            </p>
            <p>
              Legal counsel review is required before launch to finalize lawful
              basis disclosures, cross-border transfer safeguards, retention
              schedules, and statutory response windows under Kenya&apos;s Data
              Protection Act and US/Canadian rules.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-heading text-xl font-semibold text-navy">
              4. Access, export, and deletion requests
            </h2>
            <p>
              You may request access to, correction of, export of, or deletion of
              enquiry or application records submitted through this website.
            </p>
            <PlaceholderNotice
              label="[ADD PRIVACY REQUEST EMAIL & MAILING ADDRESS]"
              description="Insert the owner's confirmed privacy contact email and registered mailing address after legal review."
            />
          </section>
        </div>
      </div>
    </article>
  );
}
