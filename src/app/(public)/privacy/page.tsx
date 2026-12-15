import type { Metadata } from "next";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { buildPageMetadata } from "@/lib/seo";
import { SITE_LEGAL_NAME } from "@/lib/site-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy",
  description:
    "Privacy Policy for Tolione GS covering public website enquiries, contractor applications, and cross-border operations across Kenya, the United States, and Canada.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <article className="bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-navy sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-muted-ink">
          Last updated: December 2026 &middot; {SITE_LEGAL_NAME}
        </p>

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
