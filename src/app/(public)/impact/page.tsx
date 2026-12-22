import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { SectorMark } from "@/components/clients/sector-mark";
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
import { CASE_STUDIES, ENGAGEMENTS } from "@/lib/clients";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import {
  CONFIRMED_TESTIMONIALS,
  shouldShowPlaceholders,
} from "@/lib/site-config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = buildPageMetadata({
  title: "Impact",
  description:
    "Anonymised nonprofit engagements and case notes across the United States, Canada, and Kenya, shared with full respect for client confidentiality.",
  path: "/impact",
});

export default function ImpactPage() {
  const showPlaceholders = shouldShowPlaceholders();

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Impact", path: "/impact" },
        ])}
      />
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <HeroBackdrop
          src="/images/hero-clients.webp"
          motifs={
            <MotifBackdrop
              tone="dark"
              variant="motif-5"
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
            Our Impact
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Behind-the-scenes support, confidential by design
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            We protect the privacy of every organisation we serve. Explore
            anonymised engagements and outcomes across North America and East
            Africa—with private references available on request.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#engagements"
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "sm" })
              )}
            >
              Engagement snapshot ({ENGAGEMENTS.length})
            </a>
            <a
              href="#case-studies"
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "sm" })
              )}
            >
              Case notes ({CASE_STUDIES.length})
            </a>
          </div>
        </div>
      </section>

      {/* Confidentiality Pledge */}
      <section className="border-b border-border-soft bg-mist/70 py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-5 rounded-xl border border-blue/20 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-heading text-base font-semibold text-navy">
                  Client confidentiality pledge
                </p>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-ink">
                  Because we manage books, bank reconciliations, and grant
                  filings, we never publish client names, logos, or identifying
                  details. Private references can be arranged during a discovery
                  call.
                </p>
              </div>
            </div>
            <Link
              href="/contact"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "shrink-0 whitespace-nowrap"
              )}
            >
              Request a private reference
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Anonymised Engagement Portfolio */}
      <section id="engagements" className="scroll-mt-24 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Anonymised Portfolio"
            title="Organisations across the US, Canada, and Kenya"
            description="Representative engagements pairing accurate financial tracking, disciplined grant management, or practical governance tailored to each organisation's stage."
          />

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {ENGAGEMENTS.map((engagement) => (
              <Card
                key={engagement.slug}
                id={engagement.slug}
                className="flex h-full scroll-mt-28 flex-col"
              >
                <CardHeader className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <SectorMark iconKey={engagement.iconKey} variant="card" />
                    <Badge variant="blue">{engagement.countryGroup}</Badge>
                  </div>

                  <div>
                    <CardTitle className="text-2xl">
                      {engagement.title}
                    </CardTitle>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-ink">
                      <Globe2
                        className="h-4 w-4 shrink-0 text-blue-strong"
                        aria-hidden="true"
                      />
                      <span>{engagement.orgType}</span>
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between space-y-6">
                  <p className="text-sm leading-relaxed text-muted-ink">
                    {engagement.mission}
                  </p>

                  <div className="rounded-xl bg-mist/80 p-5">
                    <p className="eyebrow-label text-blue-strong">How we help</p>
                    <ul className="mt-3 space-y-2">
                      {engagement.howWeHelp.map((item) => (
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
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Case Notes */}
      <section id="case-studies" className="scroll-mt-24 bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Confidential Case Notes"
            title="Real back-office challenges, solved practically"
            description="How structured bookkeeping, grant readiness, and governance work together across different stages of nonprofit growth—anonymised to protect every partner."
          />

          <div className="mt-12 space-y-8">
            {CASE_STUDIES.map((study, index) => (
              <Card
                key={study.slug}
                id={`case-study-${study.slug}`}
                className="scroll-mt-28 overflow-hidden p-0"
              >
                <div className="grid lg:grid-cols-12">
                  <div className="bg-navy p-6 text-white sm:p-8 lg:col-span-4">
                    <p className="eyebrow-label text-cyan">
                      Case Note 0{index + 1}
                    </p>
                    <p className="mt-4 text-sm font-medium text-slate-300">
                      {study.clientLabel} &middot; {study.regionLabel}
                    </p>
                    <h3 className="mt-2 font-heading text-2xl font-bold leading-snug text-white">
                      {study.title}
                    </h3>
                    <div className="mt-6">
                      <a
                        href={`#${study.engagementSlug}`}
                        className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
                      >
                        View engagement profile
                      </a>
                    </div>
                  </div>

                  <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-3 lg:col-span-8">
                    <div>
                      <p className="eyebrow-label text-blue-strong">Challenge</p>
                      <p className="mt-2.5 text-sm leading-relaxed text-ink">
                        {study.challenge}
                      </p>
                    </div>
                    <div>
                      <p className="eyebrow-label text-blue-strong">
                        What we did
                      </p>
                      <p className="mt-2.5 text-sm leading-relaxed text-ink">
                        {study.whatWeDid}
                      </p>
                    </div>
                    <div className="rounded-xl border border-blue/20 bg-mist p-4">
                      <p className="eyebrow-label text-blue-strong">Result</p>
                      <p className="mt-2.5 text-sm font-medium leading-relaxed text-navy">
                        {study.result}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      {(CONFIRMED_TESTIMONIALS.length > 0 || showPlaceholders) && (
        <section className="bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="Client Feedback"
              title="What our partners say"
            />
            {CONFIRMED_TESTIMONIALS.length > 0 ? (
              <div className="mt-10 grid gap-6 md:grid-cols-3">
                {CONFIRMED_TESTIMONIALS.map((item) => (
                  <Card key={item.id} className="h-full">
                    <CardContent className="pt-6">
                      <blockquote className="text-sm leading-relaxed text-ink">
                        &ldquo;{item.quote}&rdquo;
                      </blockquote>
                      <p className="mt-4 text-xs font-semibold text-navy">
                        {item.attribution}
                        {item.organisation ? ` — ${item.organisation}` : ""}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="mt-8">
                <PlaceholderNotice
                  label="[ADD ANONYMISED TESTIMONIALS]"
                  description="Add consented quotes attributed by role and sector (e.g., 'Executive Director, US Food Security Nonprofit'). Hidden in production while empty."
                />
              </div>
            )}
          </div>
        </section>
      )}

      <CtaBanner
        title="Ready to build the same calm, audit-ready foundation?"
        description="Book a free 30-minute discovery call to talk through your books, grants, and governance priorities—or request a private reference."
      />
    </>
  );
}
