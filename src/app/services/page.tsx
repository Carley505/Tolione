import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
} from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { CtaBanner } from "@/components/sections/cta-banner";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Bookkeeping and accounting support, grant research and proposal support, and nonprofit management support from Tolione GS.",
};

const ENGAGEMENT_MODELS = [
  {
    name: "Monthly retainer",
    description:
      "Consistent monthly support covering bookkeeping, reconciliations, grant calendar management, active applications, and regular leadership updates.",
  },
  {
    name: "Project-based",
    description:
      "Defined deliverables such as a cloud accounting setup, a major grant proposal package, or preparing internal operational documentation.",
  },
  {
    name: "Hourly support",
    description:
      "Flexible hours for targeted advisory reviews, deadline peaks, or occasional back-office capacity needs.",
  },
] as const;

export default function ServicesPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <MotifBackdrop tone="dark" className="absolute -right-24 -top-20 h-72 w-72" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge variant="dark" className="eyebrow-label">
            Services
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Integrated grants, bookkeeping, and management support
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Because one accountable team manages your financial records, grant
            budgets, and reporting timelines together, proposals always match your
            books and compliance stays visible early.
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
                Bookkeeping &amp; accounting support
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-ink">
                Every figure ties back to a verified source document. We maintain
                calm, well-documented books in cloud accounting platforms so
                leadership, boards, and external reviewers have clarity year-round.
              </p>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle>What is included</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Transaction recording, coding, and chart-of-accounts structure",
                    "Monthly bank reconciliations and month-end close routines",
                    "Monthly financial reports and plain-language summaries",
                    "Restricted fund tracking and grant-level expense allocation",
                    "Audit preparation: organising reconciliations, schedules, and source files for external reviews",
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
                Grant support
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-ink">
                Disciplined prospecting, early eligibility screening, and clear
                submissions backed by accurate budgets and verifiable program
                evidence.
              </p>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle>What is included</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Funder research and structured grant pipeline management",
                    "Eligibility checks with early flagging of compliance or readiness gaps",
                    "Letters of inquiry, concept notes, and proposal writing",
                    "Program budgets, budget narratives, and direct/indirect cost alignment",
                    "Shared reporting calendar and post-award grant tracking",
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
                Management support
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-ink">
                Practical workflows, internal documentation, and board reporting
                routines designed to build lasting internal capacity rather than
                vendor dependence.
              </p>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle>What is included</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    "Operational processes, templates, and repeatable back-office workflows",
                    "Governance and internal financial policy development support",
                    "Board reporting packs combining financial status and grant updates",
                    "Cross-team deadline planning and compliance milestone tracking",
                    "Onboarding and readiness workflows for growing nonprofit teams",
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
            title="Flexible engagement models tailored to your stage"
            description="Every client engagement starts with a clear written scope. Specific scopes and fee quotes are tailored after a discovery call."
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
              Request a discovery call to discuss scope
            </Link>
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
