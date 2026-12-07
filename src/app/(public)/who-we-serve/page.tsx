import type { Metadata } from "next";
import { BriefcaseBusiness, Building2, Globe2, Sprout } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { CtaBanner } from "@/components/sections/cta-banner";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Who We Serve",
  description:
    "Supporting small and mid-sized nonprofits across North America and East Africa, alongside a focused bookkeeping practice for growing businesses.",
};

const SEGMENTS = [
  {
    icon: Building2,
    title: "Small & mid-sized community nonprofits",
    description:
      "Community-based nonprofits, charities, and NGOs that need dependable grant writing, restricted fund tracking, and monthly reporting without hiring full-time senior staff.",
  },
  {
    icon: Sprout,
    title: "Emerging mission-driven organisations",
    description:
      "Newly established organisations building clean initial charts of accounts, governance policies, readiness checklists, and structured funding calendars from day one.",
  },
  {
    icon: Globe2,
    title: "Cross-border organisations (North America & East Africa)",
    description:
      "Organisations operating across the United States, Canada, and Kenya that benefit from shared time-zone coverage and familiarity with diverse funder expectations.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Growing small & mid-sized businesses (secondary focus)",
    description:
      "While nonprofits are our launch priority, we also support select growing businesses that value disciplined monthly bookkeeping, reconciliations, and clear financial reporting.",
  },
] as const;

export default function WhoWeServePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <MotifBackdrop tone="dark" className="absolute -right-24 -top-20 h-72 w-72" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge variant="dark" className="eyebrow-label">
            Who We Serve
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Small and mid-sized nonprofits in North America and East Africa
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Tolione GS launches with nonprofits first—helping community-led teams
            deliver accurate financial records, honest grant applications, and
            calm operational governance across US, Canadian, and East African
            contexts.
          </p>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Client Segments"
            title="Where our integrated model makes the biggest difference"
            description="Remote delivery and aligned time zones let us work as an extension of your team without the overhead of separate consultants."
          />

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {SEGMENTS.map((segment) => {
              const Icon = segment.icon;
              return (
                <Card key={segment.title} className="h-full">
                  <CardHeader>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle className="pt-3 text-xl">{segment.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-ink">
                      {segment.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-12">
            <PlaceholderNotice
              label="[ADD APPROVED CLIENT PORTFOLIO & CASE HIGHLIGHTS]"
              description="Client names, logos, and short project summaries will be published here once each partner organisation gives written approval."
            />
          </div>
        </div>
      </section>

      <section className="bg-mist py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 rounded-xl border border-border-soft bg-white p-8 shadow-sm lg:grid-cols-2 lg:items-center">
            <div>
              <p className="eyebrow-label text-blue-strong">Remote &amp; Cross-Border</p>
              <h2 className="mt-2 font-heading text-2xl font-bold text-navy sm:text-3xl">
                Consistent delivery across USD, CAD, and KES contexts
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-ink sm:text-base">
                Whether your board meets in Virginia, Edmonton, Hawai&apos;i, or
                Nairobi, we organize shared document workspaces, monthly close
                schedules, and funder calendars in your local time zone.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-mist p-5">
                <p className="font-heading font-semibold text-navy">North America</p>
                <p className="mt-1.5 text-sm text-muted-ink">
                  Remote support for nonprofits and growing businesses across the
                  United States and Canada.
                </p>
              </div>
              <div className="rounded-xl bg-mist p-5">
                <p className="font-heading font-semibold text-navy">East Africa</p>
                <p className="mt-1.5 text-sm text-muted-ink">
                  Cross-border grant and financial governance support alongside
                  regional team development in Kenya.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CtaBanner
        title="See how our back-office support fits your organisation"
        description="Share your region, reporting calendar, and current priorities on a brief discovery call."
      />
    </>
  );
}
