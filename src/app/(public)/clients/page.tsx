import type { Metadata } from "next";
import { ArrowUpRight, CheckCircle2, MapPin } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { ClientLogo } from "@/components/clients/client-logo";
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
import { CASE_STUDIES, CLIENTS } from "@/lib/clients";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { CONFIRMED_TESTIMONIALS, shouldShowPlaceholders } from "@/lib/site-config";
import { cn } from "@/lib/utils";

export const metadata: Metadata = buildPageMetadata({
  title: "Clients & Impact",
  description:
    "Explore the nonprofits, charities, and NGOs Tolione GS supports across the United States, Canada, and Kenya, along with selected case studies.",
  path: "/clients",
});

export default function ClientsPage() {
  const showPlaceholders = shouldShowPlaceholders();

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Clients & Impact", path: "/clients" },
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
            Clients &amp; Impact
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Behind-the-scenes support for mission-driven organisations
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            We work behind the scenes so mission-driven organisations can spend
            their time on the people they serve. Here are some of the
            organisations we support, and what we do for them.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#organisations"
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "sm" })
              )}
            >
              Client profiles ({CLIENTS.length})
            </a>
            <a
              href="#case-studies"
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "sm" })
              )}
            >
              Case studies ({CASE_STUDIES.length})
            </a>
          </div>
        </div>
      </section>

      {/* Client Portfolio */}
      <section id="organisations" className="scroll-mt-24 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Who We Support"
            title="Organisations across the US, Canada, and Kenya"
            description="Every engagement pairs accurate financial tracking, disciplined grant management, or practical governance tailored to each organisation's stage."
          />

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {CLIENTS.map((client) => (
              <Card
                key={client.slug}
                id={client.slug}
                className="flex h-full scroll-mt-28 flex-col"
              >
                <CardHeader className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <ClientLogo client={client} variant="card" />
                    <Badge variant="blue">{client.countryGroup}</Badge>
                  </div>

                  <div>
                    <CardTitle className="text-2xl">{client.name}</CardTitle>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-ink">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 shrink-0 text-blue-strong" aria-hidden="true" />
                        {client.location}
                      </span>
                      {client.websiteUrl && client.websiteLabel && (
                        <a
                          href={client.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-blue-strong hover:text-navy hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                        >
                          {client.websiteLabel}
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between space-y-6">
                  <p className="text-sm leading-relaxed text-muted-ink">
                    {client.mission}
                  </p>

                  <div className="rounded-xl bg-mist/80 p-5">
                    <p className="eyebrow-label text-blue-strong">How we help</p>
                    <ul className="mt-3 space-y-2">
                      {client.howWeHelp.map((item) => (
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

          <div className="mt-8">
            <PlaceholderNotice
              label="[CONFIRM WRITTEN CLIENT DISPLAY APPROVALS]"
              description="Confirm written approval to display all 7 client names, logos, and summaries prior to public launch. F4E Advocacy currently uses a typographic wordmark until its logo file is supplied."
            />
          </div>
        </div>
      </section>

      {/* Case Studies */}
      <section id="case-studies" className="scroll-mt-24 bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Case Studies"
            title="Real back-office challenges, solved practically"
            description="How structured bookkeeping, grant readiness, and governance work together across different stages of nonprofit growth."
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
                      Case Study 0{index + 1}
                    </p>
                    <p className="mt-4 text-sm font-medium text-slate-300">
                      {study.clientName}
                    </p>
                    <h3 className="mt-2 font-heading text-2xl font-bold leading-snug text-white">
                      {study.title}
                    </h3>
                    <div className="mt-6">
                      <a
                        href={`#${study.clientSlug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                      >
                        View client profile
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
                      <p className="eyebrow-label text-blue-strong">What we did</p>
                      <p className="mt-2.5 text-sm leading-relaxed text-ink">
                        {study.whatWeDid}
                      </p>
                    </div>
                    <div className="rounded-xl border border-blue/20 bg-mist p-4">
                      <p className="eyebrow-label text-blue-strong">Result</p>
                      <p className="mt-2.5 text-sm leading-relaxed text-navy font-medium">
                        {study.result}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-8">
            <PlaceholderNotice
              label="[CONFIRM CASE STUDY APPROVALS & NAMED AWARDS]"
              description="Obtain written client sign-off for each case study and confirm whether any specific grant awards should be named in the Family 4 Eternity result before production launch."
            />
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
                  label="[ADD APPROVED TESTIMONIALS]"
                  description="Awaiting approved quotes from Family 4 Eternity, Isle of Wight Community Food Pantry, and Healthy Aligned Living. This section stays hidden in production while empty."
                />
              </div>
            )}
          </div>
        </section>
      )}

      <CtaBanner
        title="Ready to build the same calm, audit-ready foundation?"
        description="Book a free 30-minute discovery call to talk through your books, grants, and governance priorities."
      />
    </>
  );
}
