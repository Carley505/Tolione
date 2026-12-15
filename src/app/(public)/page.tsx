import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileSpreadsheet,
  Globe2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { ClientLogo } from "@/components/clients/client-logo";
import { CtaBanner } from "@/components/sections/cta-banner";
import { SectionHeading } from "@/components/sections/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CLIENTS,
  FEATURED_CASE_STUDY,
  RESULTS_HIGHLIGHTS,
} from "@/lib/clients";
import {
  buildOrganizationJsonLd,
  buildPageMetadata,
  buildWebSiteJsonLd,
} from "@/lib/seo";
import { CONFIRMED_TESTIMONIALS, SITE_TAGLINE } from "@/lib/site-config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = buildPageMetadata({
  title: "Tolione GS | Grants, Bookkeeping & Nonprofit Management Support",
  description:
    "Accurate books, strong grant applications and practical management support for small and mid-sized nonprofits in North America and East Africa.",
  path: "/",
  absoluteTitle: true,
});

const PAIN_POINTS = [
  {
    title: "Disconnected vendors",
    description:
      "When one freelancer writes proposals and another handles books, budgets and reports drift apart before a deadline.",
  },
  {
    title: "Restricted fund confusion",
    description:
      "Commingled balances make it hard to show boards and funders exactly how each restricted grant was spent.",
  },
  {
    title: "Last-minute deadline scrambles",
    description:
      "Without a shared calendar and review rhythm, reconciliations, submissions, and post-award reports collide.",
  },
  {
    title: "Thin internal capacity",
    description:
      "Growing community organisations rarely need full-time senior finance and grants directors—yet funders expect institutional rigour.",
  },
] as const;

const PILLARS = [
  {
    id: "books",
    eyebrow: "Books",
    title: "Bookkeeping & Accounting Support",
    description:
      "Clean, source-backed books so leadership and boards always know where funds stand.",
    items: [
      "Transaction recording and coding",
      "Monthly bank reconciliations",
      "Monthly financial reports",
      "Restricted fund tracking",
      "Audit preparation schedules",
    ],
    icon: FileSpreadsheet,
    href: "/services#books",
  },
  {
    id: "grants",
    eyebrow: "Grants",
    title: "Grant Support",
    description:
      "Honest, evidence-backed applications and clear post-award tracking from research to closeout.",
    items: [
      "Funder research and prospecting",
      "Eligibility checks and risk flagging",
      "Proposal and concept writing",
      "Program budgets and narratives",
      "Grant reporting calendar",
    ],
    icon: BookOpenCheck,
    href: "/services#grants",
  },
  {
    id: "management",
    eyebrow: "Management",
    title: "Management Support",
    description:
      "Practical routines, documentation, and governance habits that strengthen internal capacity.",
    items: [
      "Operational processes and workflows",
      "Governance and internal policies",
      "Board financial and status reporting",
      "Shared deadline planning",
      "Grants and finance team coordination",
    ],
    icon: ClipboardList,
    href: "/services#management",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Discover",
    description:
      "We review your current books, grant calendar, registrations, and operational priorities to identify gaps early.",
  },
  {
    step: "02",
    title: "Plan",
    description:
      "You receive a clear scope, engagement model, and shared monthly deadline calendar across grants and finance.",
  },
  {
    step: "03",
    title: "Deliver",
    description:
      "Our trained team handles reconciliations, fund tracking, proposals, and budgets with built-in peer review.",
  },
  {
    step: "04",
    title: "Report",
    description:
      "You get concise monthly updates, board-ready statements, and funder reports grounded in verified documents.",
  },
] as const;

const VALUES = [
  {
    name: "Accuracy",
    description:
      "Every figure ties back to a source document; every grant claim can be backed up.",
  },
  {
    name: "Honesty",
    description:
      "We flag eligibility risks and compliance gaps early, even when the news is unwelcome.",
  },
  {
    name: "Reliability",
    description:
      "Deadlines are met through planning and team cover, not heroics.",
  },
  {
    name: "Confidentiality",
    description:
      "Client data is protected by role-based access and clear rules.",
  },
  {
    name: "Growth",
    description:
      "Every team member is mentored, trained and given a path forward.",
  },
] as const;

export default function HomePage() {
  return (
    <>
      <JsonLd data={buildOrganizationJsonLd()} />
      <JsonLd data={buildWebSiteJsonLd()} />
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-midnight via-[#041447] to-[#082567] py-20 text-white sm:py-28">
        <MotifBackdrop
          tone="dark"
          className="absolute -right-24 -top-16 h-80 w-80 sm:h-[28rem] sm:w-[28rem]"
        />
        <MotifBackdrop
          tone="dark"
          variant="motif-5"
          className="absolute -bottom-24 -left-16 h-64 w-64 opacity-60 sm:h-72 sm:w-72"
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <Badge variant="dark" className="eyebrow-label px-3.5 py-1.5">
              {SITE_TAGLINE}
            </Badge>
            <h1 className="mt-6 font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Your nonprofit&apos;s trusted back office
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-200 sm:text-xl">
              Accurate books, strong grant applications and practical management
              support, so you can focus on your mission.
            </p>
            <div className="mt-9 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link
                href="/contact"
                className={cn(
                  buttonVariants({ variant: "primary-on-dark", size: "lg" })
                )}
              >
                Book a discovery call
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/services"
                className={cn(
                  buttonVariants({ variant: "secondary-on-dark", size: "lg" })
                )}
              >
                Explore services
              </Link>
            </div>
            <p className="mt-6 text-sm text-slate-300">
              Serving small and mid-sized nonprofits remotely across North America
              and East Africa.
            </p>
          </div>
        </div>
      </section>

      {/* Client Logo Strip */}
      <section
        aria-labelledby="client-logo-strip-heading"
        className="border-b border-border-soft bg-gradient-to-b from-mist via-mist/35 to-white py-12 sm:py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2
                id="client-logo-strip-heading"
                className="eyebrow-label text-blue-strong"
              >
                Trusted by nonprofits in the US, Canada and Kenya
              </h2>
              <p className="mt-2 font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                Organisations we stand behind
              </p>
            </div>
            <Link
              href="/clients"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-blue/25 bg-white px-4 py-2 text-sm font-semibold text-blue-strong shadow-xs transition-colors hover:border-blue-strong hover:bg-mist hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
            >
              See our clients and impact
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {CLIENTS.map((client) => (
              <Link
                key={client.slug}
                href={`/clients#${client.slug}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-border-soft bg-white shadow-[0_8px_24px_-16px_rgba(0,27,77,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue/45 hover:shadow-[0_14px_30px_-14px_rgba(0,98,196,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
              >
                <ClientLogo client={client} variant="strip" />
                <div className="flex flex-1 flex-col justify-between border-t border-border-soft/75 bg-mist/40 px-3 py-2.5 sm:px-3.5">
                  <span className="line-clamp-2 font-heading text-xs font-semibold leading-snug text-navy sm:text-sm">
                    {client.name}
                  </span>
                  <span className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-muted-ink">
                    <span>{client.countryGroup}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-blue-strong transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            ))}

            <Link
              href="/clients"
              className="group relative flex flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-midnight via-navy to-[#082567] p-4 text-white shadow-[0_10px_28px_-14px_rgba(0,27,77,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-14px_rgba(0,98,196,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2 sm:p-5"
            >
              <MotifBackdrop
                tone="dark"
                variant="motif-6"
                className="absolute -bottom-6 -right-6 h-28 w-28 opacity-90"
              />
              <div className="relative">
                <p className="eyebrow-label text-cyan">Impact</p>
                <p className="mt-2 font-heading text-base font-bold leading-snug text-white sm:text-lg">
                  Explore profiles &amp; 3 case studies
                </p>
              </div>
              <span className="relative mt-4 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-cyan sm:text-sm">
                View all impact
                <ArrowRight
                  className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Nonprofit Pain Points */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Why organisations partner with us"
            title="One accountable partner instead of juggling separate vendors"
            description="Mission-driven organisations face institutional expectations from boards and funders without needing full-time executive back-office overhead."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PAIN_POINTS.map((point) => (
              <Card key={point.title} className="h-full border-border-soft bg-mist/60">
                <CardHeader>
                  <CardTitle className="text-lg">{point.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-ink">
                    {point.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Three Service Pillars */}
      <section className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Core Services"
            title="Books, grants, and management working from one source of truth"
            description="When grant writers, bookkeepers, and operations coordinators share the same numbers and calendar, proposals match your ledger and post-award reports stay calm."
          />

          <div className="mt-12 grid gap-8 lg:grid-cols-3">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card key={pillar.id} className="flex h-full flex-col">
                  <CardHeader>
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <p className="eyebrow-label pt-3 text-blue-strong">
                      {pillar.eyebrow}
                    </p>
                    <CardTitle className="text-2xl">{pillar.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between space-y-6">
                    <div>
                      <p className="text-sm leading-relaxed text-muted-ink">
                        {pillar.description}
                      </p>
                      <ul className="mt-5 space-y-2.5">
                        {pillar.items.map((item) => (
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
                    <Link
                      href={pillar.href}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-strong hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                    >
                      View {pillar.eyebrow.toLowerCase()} details
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Results Strip */}
      <section
        aria-label="Tolione GS highlights"
        className="relative overflow-hidden border-y border-white/10 bg-navy py-14 text-white sm:py-16"
      >
        <MotifBackdrop
          tone="dark"
          variant="motif-3"
          className="absolute -right-14 top-1/2 h-64 w-64 -translate-y-1/2 opacity-70"
        />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <dl className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {RESULTS_HIGHLIGHTS.map((metric) => (
              <div
                key={metric.label}
                className="flex flex-col border-l-2 border-cyan/60 pl-5"
              >
                <dt className="order-2 mt-2 text-sm leading-snug text-slate-300">
                  {metric.label}
                </dt>
                <dd className="order-1 font-heading text-4xl font-bold tracking-tight text-white tabular-nums sm:text-5xl">
                  <AnimatedCounter value={metric.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Who We Serve */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <SectionHeading
                eyebrow="Who We Serve"
                title="Built for nonprofits in North America and East Africa"
                description="Our launch focus is squarely on community-based nonprofits, charities, emerging organisations, and NGOs operating across the United States, Canada, and Kenya."
              />
              <div className="mt-8">
                <Link
                  href="/who-we-serve"
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "default" })
                  )}
                >
                  Explore who we serve
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-6">
              <Card className="border-border-soft">
                <CardHeader>
                  <Globe2 className="h-6 w-6 text-blue-strong" aria-hidden="true" />
                  <CardTitle className="pt-2 text-lg">
                    Nonprofits &amp; Cross-Border NGOs
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-ink">
                    Community-based nonprofits, newly forming organisations, and
                    cross-border chapters navigating US, Canadian, and Kenyan
                    funder expectations.
                  </p>
                </CardContent>
              </Card>

              <Card className="border-border-soft bg-mist/70">
                <CardHeader>
                  <BriefcaseBusiness
                    className="h-6 w-6 text-blue-strong"
                    aria-hidden="true"
                  />
                  <CardTitle className="pt-2 text-lg">
                    Growing Businesses
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-ink">
                    Small and mid-sized businesses seeking disciplined monthly
                    bookkeeping, reconciliations, and clear financial reporting.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* How We Work */}
      <section className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="How We Work"
            title="A steady four-step rhythm built around your monthly cycle"
            description="Deadlines are met through clear ownership, peer review, and structured follow-through."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <Card key={item.step} className="h-full">
                <CardHeader>
                  <span className="font-heading text-2xl font-bold text-blue">
                    {item.step}
                  </span>
                  <CardTitle className="pt-1 text-xl">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-ink">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Case Study */}
      <section className="border-t border-border-soft bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-border-soft bg-mist/60 shadow-[0_12px_32px_-16px_rgba(0,27,77,0.12)]">
            <div className="grid lg:grid-cols-12">
              <div className="p-8 sm:p-10 lg:col-span-8">
                <p className="eyebrow-label text-blue-strong">Client story</p>
                <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-navy sm:text-4xl">
                  {FEATURED_CASE_STUDY.title}
                </h2>
                <p className="mt-5 text-base leading-relaxed text-muted-ink">
                  {FEATURED_CASE_STUDY.summary}
                </p>
                <div className="mt-8">
                  <Link
                    href={`/clients#case-study-${FEATURED_CASE_STUDY.slug}`}
                    className={cn(
                      buttonVariants({ variant: "primary", size: "lg" })
                    )}
                  >
                    Read the full story
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="relative flex flex-col justify-between gap-6 overflow-hidden border-t border-border-soft bg-navy p-8 text-white sm:p-10 lg:col-span-4 lg:border-l lg:border-t-0">
                <MotifBackdrop
                  tone="dark"
                  variant="motif-2"
                  className="absolute -bottom-10 -right-10 h-48 w-48 opacity-80"
                />
                <div className="relative">
                  <p className="eyebrow-label text-cyan">Featured partner</p>
                  <p className="mt-2 font-heading text-2xl font-bold text-white">
                    {FEATURED_CASE_STUDY.clientName}
                  </p>
                  <p className="mt-1 text-sm text-slate-300">
                    Capron, Virginia, USA
                  </p>
                </div>
                <dl className="relative space-y-4 border-t border-white/15 pt-6 text-sm">
                  <div>
                    <dt className="text-slate-300">Reach highlighted</dt>
                    <dd className="mt-1 font-heading text-2xl font-bold text-cyan tabular-nums">
                      <AnimatedCounter value="1,300+" /> families
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-300">Scope</dt>
                    <dd className="mt-1 font-medium text-white">
                      QuickBooks Online · CPA review prep · State grant compliance
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Our Values"
            title="Five standards that guide every ledger and proposal"
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {VALUES.map((value, idx) => (
              <div
                key={value.name}
                className="rounded-xl border border-border-soft bg-white p-6 shadow-[0_8px_24px_-12px_rgba(0,27,77,0.08)]"
              >
                <div className="flex items-center gap-2 text-blue-strong">
                  {idx % 2 === 0 ? (
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  ) : idx === 1 ? (
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  )}
                  <span className="font-heading text-lg font-semibold text-navy">
                    {value.name}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-ink">
                  {value.description}
                </p>
              </div>
            ))}
          </div>

          {CONFIRMED_TESTIMONIALS.length > 0 ? (
            <div className="mt-14 grid gap-6 md:grid-cols-2">
              {CONFIRMED_TESTIMONIALS.map((item) => (
                <Card key={item.id}>
                  <CardContent className="pt-6">
                    <blockquote className="text-sm leading-relaxed text-ink">
                      &ldquo;{item.quote}&rdquo;
                    </blockquote>
                    <p className="mt-3 text-xs font-semibold text-navy">
                      {item.attribution}
                      {item.organisation ? ` — ${item.organisation}` : ""}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="mt-12">
              <PlaceholderNotice
                label="[ADD TESTIMONIAL / APPROVED CLIENT QUOTES]"
                description="Awaiting approved executive director quotes from Family 4 Eternity, Isle of Wight Community Food Pantry, and Healthy Aligned Living. Stays hidden in production while empty."
              />
            </div>
          )}
        </div>
      </section>

      <CtaBanner
        title="Bring your grants, books, and reporting under one roof"
        description="Tell us about your organisation's current priorities and upcoming deadlines. We will review fit honestly on a discovery call."
      />
    </>
  );
}
