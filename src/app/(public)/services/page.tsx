import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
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
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = buildPageMetadata({
  title: "Services",
  description:
    "Bookkeeping and accounting support, grant research and proposal support, and nonprofit management support from Tolione GS.",
  path: "/services",
});

const ENGAGEMENT_MODELS = [
  {
    name: "Monthly retainer",
    description:
      "Ongoing bookkeeping, grants, or management support with predictable monthly closes, reporting, and leadership updates.",
  },
  {
    name: "Project",
    description:
      "A defined piece of work, such as a QuickBooks Online setup, a books clean-up, or a single grant application.",
  },
  {
    name: "Advisory hours",
    description:
      "Occasional expert input on finance, grants, or governance questions when you need a trusted second look.",
  },
] as const;

const SERVICE_FAQS = [
  {
    question: "How quickly can you start?",
    answer:
      "Most clients are onboarded within two weeks of signing, once we have access to your accounts and supporting documents.",
  },
  {
    question: "Can you work in our time zone?",
    answer:
      "Yes. Our team works remotely with clients across US and Canadian time zones, from Hawaiʻi to the East Coast, and in East Africa.",
  },
  {
    question: "How do you keep our financial data safe?",
    answer:
      "We work inside your own systems with user-level access, never share logins, and keep files in secure, role-based access-controlled folders.",
  },
  {
    question: "Do you lock us into a long contract?",
    answer:
      "No. Retainers typically run month to month after an initial onboarding period, with scopes confirmed clearly in writing.",
  },
  {
    question: "Do you only work with nonprofits?",
    answer:
      "Nonprofits are our focus, and we also support growing small and mid-sized businesses with bookkeeping and management needs.",
  },
] as const;

export default function ServicesPage() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
        ])}
      />
      <JsonLd data={buildFaqJsonLd(SERVICE_FAQS)} />
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <HeroBackdrop
          src="/images/hero-services.webp"
          motifs={
            <MotifBackdrop
              tone="dark"
              variant="motif-2"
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
            Services
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Integrated grants, bookkeeping, and management support
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Books, grants, and management handled by one team that understands
            how nonprofits are funded. Choose one service or bring all three
            under one roof.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#books"
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "sm" })
              )}
            >
              Bookkeeping &amp; Accounting
            </a>
            <a
              href="#grants"
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "sm" })
              )}
            >
              Grant Support
            </a>
            <a
              href="#management"
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "sm" })
              )}
            >
              Management Support
            </a>
          </div>
        </div>
      </section>

      {/* Books */}
      <section id="books" className="scroll-mt-24 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="eyebrow-label mt-5 text-blue-strong">Pillar 01</p>
              <h2 className="mt-2 font-heading text-3xl font-bold text-navy">
                Clean, audit-ready books every month
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-ink">
                We keep your accounts accurate and up to date, so your board,
                your funders, and your auditors see the same clear picture. We
                work in QuickBooks Online and track restricted and unrestricted
                funds the way nonprofit reporting requires.
              </p>
              <p className="mt-4 text-sm font-medium text-navy">
                Who it&apos;s for:{" "}
                <span className="font-normal text-muted-ink">
                  Organisations without an in-house accountant, or with books
                  that have fallen behind.
                </span>
              </p>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle>What is included</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Transaction coding and monthly bank and credit card reconciliations",
                    "Fund and grant tracking with classes and locations in QuickBooks Online",
                    "Monthly financial reports: statement of activities, statement of financial position, and budget vs. actual",
                    "QuickBooks Online setup, chart of accounts design, and clean-up of past records",
                    "Year-end close and schedules for your CPA, audit, or financial review",
                    "Preparation schedules supporting Form 990 (US) and charity reporting (Canada)",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-sm text-ink">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="flex items-start gap-3 rounded-xl border border-border-soft bg-mist p-5 text-sm text-ink">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-blue-strong"
                  aria-hidden="true"
                />
                <p className="leading-relaxed text-muted-ink">
                  <strong className="font-semibold text-navy">Scope clarity:</strong>{" "}
                  Tolione GS provides bookkeeping, restricted fund tracking, and
                  audit preparation support. We do not perform licensed financial
                  audits, attest engagements, or tax filing services unless
                  specifically confirmed in writing.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Grants */}
      <section id="grants" className="scroll-mt-24 bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                <BookOpenCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="eyebrow-label mt-5 text-blue-strong">Pillar 02</p>
              <h2 className="mt-2 font-heading text-3xl font-bold text-navy">
                Grant support from research to final report
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-ink">
                We help you find the right funders, check that you qualify,
                write proposals that make your case, and keep you compliant once
                the money arrives. We flag eligibility risks early, so your team
                spends time only on applications you can win.
              </p>
              <p className="mt-4 text-sm font-medium text-navy">
                Who it&apos;s for:{" "}
                <span className="font-normal text-muted-ink">
                  Organisations that want more grant income without hiring a
                  full-time grants manager.
                </span>
              </p>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle>What is included</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Funder research and a prioritized grant pipeline",
                    "Eligibility checks and risk flags before you apply",
                    "Letters of inquiry, proposals, and portal-ready answers",
                    "Program budgets and budget narratives that meet each funder's rules",
                    "A reporting calendar, plus interim and final funder reports",
                    "Allowable cost review and reimbursement claims",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-sm text-ink">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="flex items-start gap-3 rounded-xl border border-border-soft bg-white p-5 text-sm text-ink">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-blue-strong"
                  aria-hidden="true"
                />
                <p className="leading-relaxed text-muted-ink">
                  <strong className="font-semibold text-navy">Our commitment on outcomes:</strong>{" "}
                  Funding decisions always rest with each grantmaker. We never
                  promise grant awards or overstate program metrics—every claim in a
                  draft ties back to evidence your organisation can stand behind.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Management */}
      <section id="management" className="scroll-mt-24 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                <ClipboardList className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="eyebrow-label mt-5 text-blue-strong">Pillar 03</p>
              <h2 className="mt-2 font-heading text-3xl font-bold text-navy">
                Systems and governance that let you grow
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-ink">
                Strong organisations run on clear policies, good board
                information, and shared deadlines. We help you put those in
                place, whether you are newly registered or scaling up.
              </p>
              <p className="mt-4 text-sm font-medium text-navy">
                Who it&apos;s for:{" "}
                <span className="font-normal text-muted-ink">
                  Founders and boards building the structure behind the mission.
                </span>
              </p>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle>What is included</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Bylaws, financial policies, and conflict of interest policies",
                    "Board reporting packs and support for board meetings",
                    "Nonprofit and charity registration support, including IRS Form 1023 financial sections",
                    "Fiscal sponsorship research and onboarding",
                    "Operating budgets and annual planning",
                    "Shared deadline planning and team coordination in tools like ClickUp",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-sm text-ink">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Engagement Models */}
      <section className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="How We Engage"
            title="Engagement options tailored to your stage"
            description="Every engagement is quoted to fit your organisation. Book a free 30-minute discovery call and we will send you a custom proposal."
          />

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {ENGAGEMENT_MODELS.map((model) => (
              <Card key={model.name} className="h-full">
                <CardHeader>
                  <CardTitle>{model.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-ink">
                    {model.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-10">
            <Link
              href="/contact"
              className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
            >
              Book a discovery call
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-24 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="FAQ"
            title="Common questions before we start"
            description="Straight answers about onboarding timelines, time zones, security, and contract flexibility."
          />

          <div className="mt-10 divide-y divide-border-soft rounded-xl border border-border-soft bg-white shadow-[0_8px_24px_-12px_rgba(0,27,77,0.08)]">
            {SERVICE_FAQS.map((faq) => (
              <details key={faq.question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-heading text-base font-semibold text-navy transition-colors hover:bg-mist/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-strong sm:text-lg [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="h-5 w-5 shrink-0 text-blue-strong transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="px-6 pb-5 pt-0 text-sm leading-relaxed text-muted-ink sm:text-base">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <CtaBanner
        title="Need help prioritizing where to start?"
        description="Book a discovery call and we will walk through your books, grant calendar, and operational bottlenecks together."
        secondaryLabel="Who we serve"
        secondaryHref="/who-we-serve"
      />
    </>
  );
}
