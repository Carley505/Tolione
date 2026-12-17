import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Globe2,
  Sprout,
} from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { CtaBanner } from "@/components/sections/cta-banner";
import {
  HERO_BADGE_STYLE,
  HeroBackdrop,
} from "@/components/sections/hero-backdrop";
import { SectionHeading } from "@/components/sections/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = buildPageMetadata({
  title: "Who We Serve",
  description:
    "Supporting small and mid-sized nonprofits across North America and East Africa, alongside a focused bookkeeping practice for growing businesses.",
  path: "/who-we-serve",
});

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

const TYPICAL_MISSIONS = [
  "Food banks and food pantries",
  "Youth, wellness, and mental health programs",
  "Water, climate, and environmental projects",
  "Newly registered US 501(c)(3)s, Canadian registered charities, and Kenyan NGOs",
  "Fiscally sponsored projects and organisations awaiting tax-exempt status",
  "US-based nonprofits with chapters or programs abroad",
] as const;

export default function WhoWeServePage() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Who We Serve", path: "/who-we-serve" },
        ])}
      />
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <HeroBackdrop
          src="/images/hero-who-we-serve.webp"
          imageClassName="object-[center_20%] sm:object-center"
          motifs={
            <MotifBackdrop
              tone="dark"
              variant="motif-3"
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
            Who We Serve
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Small and mid-sized nonprofits in North America and East Africa
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            We work with organisations that do important work with small teams.
            If you are the founder, executive director, or treasurer who ends up
            doing the books at night, we built Tolione GS for you.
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

          <div className="mt-10 rounded-xl border border-border-soft bg-mist/70 p-6 sm:p-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="eyebrow-label text-blue-strong">
                  Nonprofits, Charities &amp; NGOs
                </p>
                <h3 className="mt-2 font-heading text-2xl font-bold text-navy">
                  Organisations we often work with
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-ink">
                  Community-based organisations in the US, Canada, and Kenya,
                  typically with annual budgets under $500,000 and little or no
                  in-house finance staff.
                </p>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                {TYPICAL_MISSIONS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-ink"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-xl border border-blue/20 bg-white p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-heading text-lg font-semibold text-navy">
                See the organisations we support
              </p>
              <p className="mt-1 text-sm text-muted-ink">
                Explore client profiles and case studies across the United
                States, Canada, and Kenya.
              </p>
            </div>
            <Link
              href="/clients"
              className={cn(
                buttonVariants({ variant: "secondary", size: "default" }),
                "shrink-0"
              )}
            >
              See our clients and impact
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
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
                We deliver everything remotely, with secure access to your
                systems and regular video check-ins. Our team works across US
                and Canadian time zones, from Hawaiʻi to the East Coast, and in
                East Africa.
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
